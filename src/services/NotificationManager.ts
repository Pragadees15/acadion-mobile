import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, {AndroidImportance, TimestampTrigger, TriggerType} from '@notifee/react-native';
import BackgroundFetch from 'react-native-background-fetch';
import {STORAGE_KEYS} from '../utils/storageKeys';
import {
  acquireProcessingLock,
  releaseProcessingLock,
  generateProcessId,
  shouldSendNotification,
  recordNotificationSent,
} from '../utils/notificationSync';

/**
 * Centralized Notification Manager
 * 
 * This service provides a unified interface for all notification operations,
 * preventing race conditions and duplicate notifications across the app.
 * 
 * Key Features:
 * - Centralized notification queue with priority handling
 * - Atomic operations with distributed locking
 * - Duplicate prevention with content hashing
 * - Graceful error handling and retry mechanisms
 * - Battery-optimized background processing
 */

export enum NotificationType {
  ATTENDANCE_CHANGE = 'attendance_change',
  CLASS_REMINDER = 'class_reminder',
  DAY_ORDER = 'day_order',
  HOLIDAY = 'holiday',
  SYSTEM = 'system'
}

export enum NotificationPriority {
  LOW = 1,
  NORMAL = 2,
  HIGH = 3,
  URGENT = 4
}

export interface NotificationPayload {
  id: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  body: string;
  data?: Record<string, any>;
  scheduledTime?: number;
  contentHash?: string;
  retryCount?: number;
  maxRetries?: number;
  createdAt: number;
}

export interface NotificationManagerConfig {
  maxQueueSize: number;
  batchSize: number;
  processingInterval: number;
  retryDelay: number;
  maxRetries: number;
  dedupeWindow: number;
}

class NotificationManager {
  private static instance: NotificationManager;
  private isInitialized = false;
  private isProcessing = false;
  private processingQueue: NotificationPayload[] = [];
  private scheduledNotifications = new Map<string, NotificationPayload>();
  private backgroundTaskId: string | null = null;
  
  private readonly config: NotificationManagerConfig = {
    maxQueueSize: 100,
    batchSize: 10,
    processingInterval: 5000, // 5 seconds
    retryDelay: 30000, // 30 seconds
    maxRetries: 3,
    dedupeWindow: 120000, // 2 minutes - aligned with notificationSync
  };

  private readonly ANDROID_CHANNEL_ID = 'general';
  private readonly LOCK_TIMEOUT = 5 * 60 * 1000; // 5 minutes - standardized
  private readonly QUEUE_STORAGE_KEY = 'notification_manager_queue';
  private readonly SCHEDULED_STORAGE_KEY = 'notification_manager_scheduled';

  static getInstance(): NotificationManager {
    if (!NotificationManager.instance) {
      NotificationManager.instance = new NotificationManager();
    }
    return NotificationManager.instance;
  }

  /**
   * Initialize the notification manager
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('[NotificationManager] Already initialized');
      return;
    }

    const processId = generateProcessId('notification-manager-init');
    const lockAcquired = await acquireProcessingLock(processId, this.LOCK_TIMEOUT);
    
    if (!lockAcquired) {
      console.warn('[NotificationManager] Failed to acquire initialization lock');
      return;
    }

    try {
      console.log('[NotificationManager] Initializing...');
      
      // Ensure notification channel exists
      await this.ensureChannel();
      
      // Request permissions
      await this.requestPermissions();
      
      // Restore persisted queue and scheduled notifications
      await this.restorePersistedState();
      
      // Start background processing
      await this.startBackgroundProcessing();
      
      // Clean up old notifications
      await this.cleanupOldNotifications();
      
      this.isInitialized = true;
      console.log('[NotificationManager] Initialized successfully');
      
    } catch (error) {
      console.error('[NotificationManager] Initialization failed:', error);
      throw error;
    } finally {
      await releaseProcessingLock(processId);
    }
  }

  /**
   * Queue a notification for processing
   */
  async queueNotification(payload: Omit<NotificationPayload, 'id' | 'createdAt'>): Promise<string> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const notificationId = this.generateNotificationId(payload.type);
    const fullPayload: NotificationPayload = {
      ...payload,
      id: notificationId,
      createdAt: Date.now(),
      retryCount: 0,
      maxRetries: payload.maxRetries ?? this.config.maxRetries,
    };

    // Generate content hash for deduplication
    if (!fullPayload.contentHash) {
      fullPayload.contentHash = this.generateContentHash(fullPayload);
    }

    // Check for duplicates
    const changeKey = `${payload.type}:${payload.data?.courseCode || 'general'}`;
    const shouldSend = await shouldSendNotification(
      changeKey,
      this.config.dedupeWindow,
      fullPayload.contentHash
    );

    if (!shouldSend) {
      console.log(`[NotificationManager] Skipping duplicate notification: ${notificationId}`);
      return notificationId;
    }

    // Add to queue with priority sorting
    this.processingQueue.push(fullPayload);
    this.processingQueue.sort((a, b) => b.priority - a.priority);

    // Trim queue if too large
    if (this.processingQueue.length > this.config.maxQueueSize) {
      const removed = this.processingQueue.splice(this.config.maxQueueSize);
      console.warn(`[NotificationManager] Queue overflow, removed ${removed.length} notifications`);
    }

    // Persist queue state
    await this.persistQueueState();

    // Trigger immediate processing for high priority notifications
    if (payload.priority >= NotificationPriority.HIGH) {
      this.processQueue();
    }

    console.log(`[NotificationManager] Queued notification: ${notificationId} (priority: ${payload.priority})`);
    return notificationId;
  }

  /**
   * Schedule a notification for future delivery
   */
  async scheduleNotification(
    payload: Omit<NotificationPayload, 'id' | 'createdAt'>,
    scheduledTime: number
  ): Promise<string> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const notificationId = this.generateNotificationId(payload.type);
    const fullPayload: NotificationPayload = {
      ...payload,
      id: notificationId,
      scheduledTime,
      createdAt: Date.now(),
      retryCount: 0,
      maxRetries: payload.maxRetries ?? this.config.maxRetries,
    };

    // Generate content hash
    if (!fullPayload.contentHash) {
      fullPayload.contentHash = this.generateContentHash(fullPayload);
    }

    try {
      // Create notifee trigger
      const trigger: TimestampTrigger = {
        type: TriggerType.TIMESTAMP,
        timestamp: scheduledTime,
      };

      await notifee.createTriggerNotification(
        {
          id: notificationId,
          title: payload.title,
          body: payload.body,
          data: payload.data,
          android: {
            channelId: this.ANDROID_CHANNEL_ID,
            smallIcon: 'ic_launcher',
            pressAction: {id: 'default'},
            importance: this.getAndroidImportance(payload.priority),
            timestamp: Date.now(),
            showTimestamp: true,
          },
          ios: {
            foregroundPresentationOptions: {
              badge: true,
              sound: true,
              banner: true,
              list: true,
            },
          },
        },
        trigger
      );

      // Store scheduled notification
      this.scheduledNotifications.set(notificationId, fullPayload);
      await this.persistScheduledState();

      console.log(`[NotificationManager] Scheduled notification: ${notificationId} for ${new Date(scheduledTime).toISOString()}`);
      return notificationId;
      
    } catch (error) {
      console.error(`[NotificationManager] Failed to schedule notification ${notificationId}:`, error);
      throw error;
    }
  }

  /**
   * Cancel a scheduled notification
   */
  async cancelNotification(notificationId: string): Promise<void> {
    try {
      // Cancel from notifee
      await notifee.cancelNotification(notificationId);
      
      // Remove from internal tracking
      this.scheduledNotifications.delete(notificationId);
      await this.persistScheduledState();
      
      // Remove from queue if present
      const queueIndex = this.processingQueue.findIndex(n => n.id === notificationId);
      if (queueIndex !== -1) {
        this.processingQueue.splice(queueIndex, 1);
        await this.persistQueueState();
      }
      
      console.log(`[NotificationManager] Cancelled notification: ${notificationId}`);
    } catch (error) {
      console.error(`[NotificationManager] Failed to cancel notification ${notificationId}:`, error);
    }
  }

  /**
   * Get notification statistics
   */
  async getStats(): Promise<{
    queueSize: number;
    scheduledCount: number;
    isProcessing: boolean;
    lastProcessedAt?: number;
  }> {
    const scheduledTriggers = await notifee.getTriggerNotifications();
    
    return {
      queueSize: this.processingQueue.length,
      scheduledCount: scheduledTriggers.length,
      isProcessing: this.isProcessing,
      lastProcessedAt: await this.getLastProcessedTimestamp(),
    };
  }

  /**
   * Process the notification queue
   */
  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.processingQueue.length === 0) {
      return;
    }

    const processId = generateProcessId('notification-queue-processing');
    const lockAcquired = await acquireProcessingLock(processId, 30000); // 30 second timeout
    
    if (!lockAcquired) {
      console.log('[NotificationManager] Queue processing lock not acquired, skipping');
      return;
    }

    this.isProcessing = true;

    try {
      const batch = this.processingQueue.splice(0, this.config.batchSize);
      console.log(`[NotificationManager] Processing batch of ${batch.length} notifications`);

      for (const notification of batch) {
        try {
          await this.processNotification(notification);
        } catch (error) {
          console.error(`[NotificationManager] Failed to process notification ${notification.id}:`, error);
          await this.handleNotificationError(notification, error);
        }
      }

      // Update last processed timestamp
      await AsyncStorage.setItem('notification_manager_last_processed', Date.now().toString());
      
      // Persist updated queue state
      await this.persistQueueState();
      
    } catch (error) {
      console.error('[NotificationManager] Queue processing failed:', error);
    } finally {
      this.isProcessing = false;
      await releaseProcessingLock(processId);
    }
  }

  /**
   * Process a single notification
   */
  private async processNotification(notification: NotificationPayload): Promise<void> {
    // Check if notification should still be sent (deduplication)
    const changeKey = `${notification.type}:${notification.data?.courseCode || 'general'}`;
    const shouldSend = await shouldSendNotification(
      changeKey,
      this.config.dedupeWindow,
      notification.contentHash
    );

    if (!shouldSend) {
      console.log(`[NotificationManager] Skipping duplicate notification during processing: ${notification.id}`);
      return;
    }

    // Send the notification
    await notifee.displayNotification({
      id: notification.id,
      title: notification.title,
      body: notification.body,
      data: notification.data,
      android: {
        channelId: this.ANDROID_CHANNEL_ID,
        smallIcon: 'ic_launcher',
        pressAction: {id: 'default'},
        importance: this.getAndroidImportance(notification.priority),
        timestamp: Date.now(),
        showTimestamp: true,
      },
      ios: {
        foregroundPresentationOptions: {
          badge: true,
          sound: true,
          banner: true,
          list: true,
        },
      },
    });

    // Record that notification was sent
    await recordNotificationSent(changeKey, notification.contentHash);
    
    console.log(`[NotificationManager] Sent notification: ${notification.id}`);
  }

  /**
   * Handle notification processing errors
   */
  private async handleNotificationError(notification: NotificationPayload, error: any): Promise<void> {
    notification.retryCount = (notification.retryCount || 0) + 1;

    if (notification.retryCount < (notification.maxRetries || this.config.maxRetries)) {
      // Schedule retry
      setTimeout(() => {
        this.processingQueue.unshift(notification); // Add to front of queue
        this.processQueue();
      }, this.config.retryDelay * notification.retryCount); // Exponential backoff
      
      console.log(`[NotificationManager] Scheduled retry ${notification.retryCount}/${notification.maxRetries} for notification ${notification.id}`);
    } else {
      console.error(`[NotificationManager] Max retries exceeded for notification ${notification.id}, dropping`);
    }
  }

  /**
   * Start background processing
   */
  private async startBackgroundProcessing(): Promise<void> {
    // Set up periodic queue processing
    setInterval(() => {
      this.processQueue();
    }, this.config.processingInterval);

    console.log(`[NotificationManager] Background processing started (interval: ${this.config.processingInterval}ms)`);
  }

  /**
   * Ensure notification channel exists
   */
  private async ensureChannel(): Promise<void> {
    try {
      await notifee.createChannel({
        id: this.ANDROID_CHANNEL_ID,
        name: 'General Notifications',
        importance: AndroidImportance.DEFAULT,
      });
    } catch (error) {
      console.warn('[NotificationManager] Failed to create notification channel:', error);
    }
  }

  /**
   * Request notification permissions
   */
  private async requestPermissions(): Promise<void> {
    try {
      await notifee.requestPermission();
    } catch (error) {
      console.warn('[NotificationManager] Failed to request notification permissions:', error);
    }
  }

  /**
   * Generate unique notification ID
   */
  private generateNotificationId(type: NotificationType): string {
    return `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Generate content hash for deduplication
   */
  private generateContentHash(payload: NotificationPayload): string {
    const content = `${payload.title}|${payload.body}|${JSON.stringify(payload.data || {})}`;
    // Simple hash function
    let hash = 0;
    for (let i = 0; i < content.length; i++) {
      const char = content.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return Math.abs(hash).toString(36);
  }

  /**
   * Get Android importance level from priority
   */
  private getAndroidImportance(priority: NotificationPriority): AndroidImportance {
    switch (priority) {
      case NotificationPriority.LOW:
        return AndroidImportance.LOW;
      case NotificationPriority.NORMAL:
        return AndroidImportance.DEFAULT;
      case NotificationPriority.HIGH:
        return AndroidImportance.HIGH;
      case NotificationPriority.URGENT:
        return AndroidImportance.HIGH;
      default:
        return AndroidImportance.DEFAULT;
    }
  }

  /**
   * Persist queue state to storage
   */
  private async persistQueueState(): Promise<void> {
    try {
      await AsyncStorage.setItem(
        this.QUEUE_STORAGE_KEY,
        JSON.stringify(this.processingQueue)
      );
    } catch (error) {
      console.warn('[NotificationManager] Failed to persist queue state:', error);
    }
  }

  /**
   * Persist scheduled notifications state
   */
  private async persistScheduledState(): Promise<void> {
    try {
      const scheduledArray = Array.from(this.scheduledNotifications.entries());
      await AsyncStorage.setItem(
        this.SCHEDULED_STORAGE_KEY,
        JSON.stringify(scheduledArray)
      );
    } catch (error) {
      console.warn('[NotificationManager] Failed to persist scheduled state:', error);
    }
  }

  /**
   * Restore persisted state from storage
   */
  private async restorePersistedState(): Promise<void> {
    try {
      // Restore queue
      const queueData = await AsyncStorage.getItem(this.QUEUE_STORAGE_KEY);
      if (queueData) {
        this.processingQueue = JSON.parse(queueData);
        console.log(`[NotificationManager] Restored ${this.processingQueue.length} queued notifications`);
      }

      // Restore scheduled notifications
      const scheduledData = await AsyncStorage.getItem(this.SCHEDULED_STORAGE_KEY);
      if (scheduledData) {
        const scheduledArray: [string, NotificationPayload][] = JSON.parse(scheduledData);
        this.scheduledNotifications = new Map(scheduledArray);
        console.log(`[NotificationManager] Restored ${this.scheduledNotifications.size} scheduled notifications`);
      }
    } catch (error) {
      console.warn('[NotificationManager] Failed to restore persisted state:', error);
    }
  }

  /**
   * Clean up old notifications
   */
  private async cleanupOldNotifications(): Promise<void> {
    try {
      const now = Date.now();
      const maxAge = 24 * 60 * 60 * 1000; // 24 hours

      // Clean up old queued notifications
      const originalQueueSize = this.processingQueue.length;
      this.processingQueue = this.processingQueue.filter(
        notification => (now - notification.createdAt) < maxAge
      );
      
      if (this.processingQueue.length < originalQueueSize) {
        console.log(`[NotificationManager] Cleaned up ${originalQueueSize - this.processingQueue.length} old queued notifications`);
        await this.persistQueueState();
      }

      // Clean up old scheduled notifications
      const originalScheduledSize = this.scheduledNotifications.size;
      for (const [id, notification] of this.scheduledNotifications.entries()) {
        if ((now - notification.createdAt) > maxAge) {
          this.scheduledNotifications.delete(id);
        }
      }
      
      if (this.scheduledNotifications.size < originalScheduledSize) {
        console.log(`[NotificationManager] Cleaned up ${originalScheduledSize - this.scheduledNotifications.size} old scheduled notifications`);
        await this.persistScheduledState();
      }
    } catch (error) {
      console.warn('[NotificationManager] Failed to cleanup old notifications:', error);
    }
  }

  /**
   * Get last processed timestamp
   */
  private async getLastProcessedTimestamp(): Promise<number | undefined> {
    try {
      const timestamp = await AsyncStorage.getItem('notification_manager_last_processed');
      return timestamp ? parseInt(timestamp, 10) : undefined;
    } catch (error) {
      return undefined;
    }
  }
}

export default NotificationManager;
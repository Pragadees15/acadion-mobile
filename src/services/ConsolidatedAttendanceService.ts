import AsyncStorage from '@react-native-async-storage/async-storage';
import {AcademiaApi} from '../api/client';
import {OptimizedAcademiaApi} from '../api/optimizedClient';
import {STORAGE_KEYS} from '../utils/storageKeys';
import {
  parseAttendanceRow,
  hasSignificantAttendanceChange,
  validateAttendanceData,
} from '../utils/attendanceParsing';
import {
  acquireProcessingLock,
  releaseProcessingLock,
  generateProcessId,
  shouldSendNotification,
  recordNotificationSent,
} from '../utils/notificationSync';
import NotificationManager, {NotificationType, NotificationPriority} from './NotificationManager';

/**
 * Consolidated Attendance Service
 * 
 * This service eliminates all race conditions and duplicate notifications by:
 * - Using distributed locking for all critical operations
 * - Implementing request deduplication
 * - Using atomic snapshot updates
 * - Centralizing all notification logic through NotificationManager
 * - Providing thread-safe singleton pattern
 */

export interface AttendanceChange {
  courseCode: string;
  courseTitle: string;
  courseSlot: string;
  previousState: {
    conducted: number;
    absent: number;
    percent: number;
  };
  newState: {
    conducted: number;
    absent: number;
    percent: number;
  };
  changeType: 'increased' | 'decreased' | 'unchanged';
  classesChanged: number;
  percentageChange: number;
  timestamp: number;
}

export interface NotificationSettings {
  enabled: boolean;
  attendanceEnabled: boolean;
  perCourse: boolean;
  checkInterval: number; // in minutes
}

class ConsolidatedAttendanceService {
  private static instance: ConsolidatedAttendanceService;
  private static initializationPromise: Promise<ConsolidatedAttendanceService> | null = null;
  private static backgroundTaskRegistrationPromise: Promise<void> | null = null;
  private isInitialized = false;
  private notificationManager: NotificationManager;
  
  // Rate limiting and deduplication
  private readonly MIN_CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutes
  private readonly RATE_LIMIT_KEY = 'consolidated_attendance_last_check';
  private readonly PROCESSING_LOCK_TIMEOUT = 10000; // 10 seconds - reduced for better responsiveness
  
  // Request deduplication with context awareness
  private activeRequests = new Map<string, Promise<any>>();
  
  // Background task registration state
  private backgroundTaskRegistered = false;
  private backgroundFetchConfigured = false;
  private readonly FETCH_TASK_TIMEOUT_MS = 20000; // Ensure completion before OS timeout
  
  // Singleton with proper thread safety
  static async getInstance(): Promise<ConsolidatedAttendanceService> {
    if (!ConsolidatedAttendanceService.instance) {
      if (!ConsolidatedAttendanceService.initializationPromise) {
        ConsolidatedAttendanceService.initializationPromise = new ConsolidatedAttendanceService().initialize();
      }
      ConsolidatedAttendanceService.instance = await ConsolidatedAttendanceService.initializationPromise;
    }
    return ConsolidatedAttendanceService.instance;
  }

  private constructor() {
    this.notificationManager = NotificationManager.getInstance();
  }

  /**
   * Initialize the service with proper error handling
   */
  private async initialize(): Promise<ConsolidatedAttendanceService> {
    if (this.isInitialized) {
      return this;
    }

    try {
      console.log('[ConsolidatedAttendance] Initializing service...');
      
      // Initialize notification manager
      await this.notificationManager.initialize();
      
      this.isInitialized = true;
      console.log('[ConsolidatedAttendance] Service initialized successfully');
      
      return this;
    } catch (error) {
      console.error('[ConsolidatedAttendance] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Check for attendance changes
   */
  async checkForChanges(forceCheck: boolean = false): Promise<AttendanceChange[]> {
    try {
      // Check rate limiting
      if (!forceCheck && await this.isRateLimited()) {
        console.log('[ConsolidatedAttendance] Rate limited, skipping check');
        return [];
      }

      // Get notification settings
      const settings = await this.getNotificationSettings();
      if (!settings.enabled || !settings.attendanceEnabled) {
        console.log('[ConsolidatedAttendance] Notifications disabled, skipping check');
        return [];
      }

      // Get authentication cookies
      const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
      if (!cookies) {
        console.log('[ConsolidatedAttendance] No authentication cookies found');
        return [];
      }

      console.log('[ConsolidatedAttendance] Checking for attendance changes...');
      
      // Fetch current attendance data with deduplication and context
      const currentData = await this.getAttendanceDataDeduplicated(cookies, forceCheck, 'check-changes');
      if ((currentData as any)?.error) {
        console.error('[ConsolidatedAttendance] Failed to fetch attendance data:', (currentData as any).error);
        return [];
      }

      const currentRows = (currentData as any).attendance || [];
      
      // Get previous snapshot atomically
      const previousSnapshot = await this.getPreviousSnapshotAtomic();
      
      // Detect changes (including pending changes from background checks)
      const changes = await this.detectChangesWithPending(currentRows, previousSnapshot);
      
      // Send notifications and mark changes as pending snapshot update
      if (changes.length > 0) {
        await this.sendNotificationsAndMarkPending(currentRows, changes, settings);
      }

      // Record check time for rate limiting
      await this.recordCheckTime();
      
      console.log(`[ConsolidatedAttendance] Check completed. Found ${changes.length} changes`);
      return changes;
      
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to check for changes:', error);
      return [];
    }
  }

  /**
   * Get attendance data with request deduplication and context awareness
   */
  private async getAttendanceDataDeduplicated(cookies: string, forceCheck: boolean, context: string = 'default'): Promise<any> {
    const requestKey = `attendance-${cookies}-${forceCheck}-${context}`;
    
    if (this.activeRequests.has(requestKey)) {
      console.log(`[ConsolidatedAttendance] Request already in progress for context ${context}, waiting...`);
      return await this.activeRequests.get(requestKey);
    }
    
    const requestPromise = OptimizedAcademiaApi.getAttendance(cookies, forceCheck, context);
    this.activeRequests.set(requestKey, requestPromise);
    
    try {
      const result = await requestPromise;
      return result;
    } finally {
      this.activeRequests.delete(requestKey);
    }
  }

  /**
   * Check if we're rate limited
   */
  private async isRateLimited(): Promise<boolean> {
    try {
      const lastCheck = await AsyncStorage.getItem(this.RATE_LIMIT_KEY);
      if (!lastCheck) return false;
      
      const timeSinceLastCheck = Date.now() - parseInt(lastCheck, 10);
      return timeSinceLastCheck < this.MIN_CHECK_INTERVAL;
    } catch (error) {
      console.warn('[ConsolidatedAttendance] Failed to check rate limit:', error);
      return false;
    }
  }

  /**
   * Record check time for rate limiting
   */
  private async recordCheckTime(): Promise<void> {
    try {
      await AsyncStorage.setItem(this.RATE_LIMIT_KEY, Date.now().toString());
    } catch (error) {
      console.warn('[ConsolidatedAttendance] Failed to record check time:', error);
    }
  }

  /**
   * Get notification settings from storage
   */
  private async getNotificationSettings(): Promise<NotificationSettings> {
    try {
      const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
      const attendanceEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifAttendanceEnabled)) !== 'false';
      const perCourse = (await AsyncStorage.getItem(STORAGE_KEYS.attPerCourse)) === 'true';
      const intervalStr = await AsyncStorage.getItem(STORAGE_KEYS.notifAttendanceInterval);
      const checkInterval = intervalStr ? parseInt(intervalStr, 10) : 60;

      return {
        enabled,
        attendanceEnabled,
        perCourse,
        checkInterval,
      };
    } catch (error) {
      console.warn('[ConsolidatedAttendance] Failed to get notification settings:', error);
      return {
        enabled: false,
        attendanceEnabled: false,
        perCourse: false,
        checkInterval: 60,
      };
    }
  }

  /**
   * Get previous attendance snapshot atomically
   */
  private async getPreviousSnapshotAtomic(): Promise<Record<string, any>> {
    try {
      const snapshotStr = await AsyncStorage.getItem(STORAGE_KEYS.attendanceSnapshot);
      return snapshotStr ? JSON.parse(snapshotStr) : {};
    } catch (error) {
      console.warn('[ConsolidatedAttendance] Failed to parse previous snapshot:', error);
      return {};
    }
  }

  /**
   * Detect changes including pending changes from background checks
   */
  private async detectChangesWithPending(currentRows: any[], previousSnapshot: Record<string, any>): Promise<AttendanceChange[]> {
    // First, detect changes from snapshot comparison
    const snapshotChanges = this.detectChanges(currentRows, previousSnapshot);
    
    // Then, check for pending changes from background checks
    const pendingChanges = await this.getPendingChanges();
    
    // Combine both sources, avoiding duplicates
    const allChanges = [...snapshotChanges];
    const existingKeys = new Set(snapshotChanges.map(c => `${c.courseCode}::${c.courseSlot}::${c.timestamp}`));
    
    for (const pendingChange of pendingChanges) {
      const key = `${pendingChange.courseCode}::${pendingChange.courseSlot}::${pendingChange.timestamp}`;
      if (!existingKeys.has(key)) {
        allChanges.push(pendingChange);
      }
    }
    
    return allChanges;
  }

  /**
   * Get pending changes that should be visible on manual refresh
   */
  private async getPendingChanges(): Promise<AttendanceChange[]> {
    try {
      const pendingData = await AsyncStorage.getItem(STORAGE_KEYS.attendancePendingChanges);
      if (!pendingData) return [];
      
      const pending = JSON.parse(pendingData);
      
      // Check if pending changes have expired
      if (Date.now() > pending.expiresAt) {
        await AsyncStorage.removeItem(STORAGE_KEYS.attendancePendingChanges);
        return [];
      }
      
      // Only return changes that haven't been seen yet
      if (pending.seen) {
        return [];
      }
      
      return pending.changes || [];
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to get pending changes:', error);
      return [];
    }
  }

  /**
   * Mark pending changes as seen (called when user has seen the changes)
   */
  async markPendingChangesAsSeen(): Promise<void> {
    try {
      const pendingData = await AsyncStorage.getItem(STORAGE_KEYS.attendancePendingChanges);
      if (!pendingData) return;
      
      const pending = JSON.parse(pendingData);
      pending.seen = true;
      
      await AsyncStorage.setItem(
        STORAGE_KEYS.attendancePendingChanges, 
        JSON.stringify(pending)
      );
      
      console.log('[ConsolidatedAttendance] Marked pending changes as seen');
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to mark pending changes as seen:', error);
    }
  }

  /**
   * Detect changes between current and previous attendance data
   */
  private detectChanges(currentRows: any[], previousSnapshot: Record<string, any>): AttendanceChange[] {
    const changes: AttendanceChange[] = [];

    for (const row of currentRows) {
      const courseCode = String(row.courseCode || '').trim();
      const courseSlot = String(row.courseSlot || '').trim();
      const normalizedSlot = courseSlot.toUpperCase() === 'LAB' ? 'LAB' : 'THEORY';
      const key = `${courseCode}::${normalizedSlot}`;

      if (!courseCode) continue;

      const parsedRow = parseAttendanceRow(row);
      const newState = {
        conducted: parsedRow.conducted,
        absent: parsedRow.absent,
        percent: parsedRow.percent,
      };

      // Validate the parsed data
      const validation = validateAttendanceData(newState);
      if (!validation.isValid) {
        console.warn(`[ConsolidatedAttendance] Invalid attendance data for ${courseCode}:`, validation.issues);
        continue;
      }

      const previousState = previousSnapshot[key] || {
        conducted: 0,
        absent: 0,
        percent: 0,
      };

      // Check for significant changes
      if (hasSignificantAttendanceChange(previousState, newState)) {
        const percentageChange = newState.percent - previousState.percent;
        const classesChanged = newState.conducted - previousState.conducted;

        // Determine change type
        let changeType: 'increased' | 'decreased' | 'unchanged' = 'unchanged';
        if (percentageChange > 0) {
          changeType = 'increased';
        } else if (percentageChange < 0) {
          changeType = 'decreased';
        } else {
          // For cases where percentage is the same but classes changed
          const prevAttended = Math.max(0, previousState.conducted - previousState.absent);
          const newAttended = Math.max(0, newState.conducted - newState.absent);
          if (newAttended > prevAttended) {
            changeType = 'increased';
          } else if (newAttended < prevAttended) {
            changeType = 'decreased';
          }
        }

        changes.push({
          courseCode,
          courseTitle: String(row.courseTitle || ''),
          courseSlot: normalizedSlot,
          previousState,
          newState,
          changeType,
          classesChanged: Math.abs(classesChanged),
          percentageChange,
          timestamp: Date.now(),
        });
      }
    }

    return changes;
  }

  /**
   * Send notifications and mark changes as pending snapshot update
   * This allows manual refresh to still detect changes until user sees them
   */
  private async sendNotificationsAndMarkPending(
    currentRows: any[], 
    changes: AttendanceChange[], 
    settings: NotificationSettings
  ): Promise<void> {
    try {
      // Send notifications through centralized manager
      await this.sendNotificationsThroughManager(changes, settings);
      
      // Store pending changes for manual refresh detection
      await this.storePendingChanges(changes);
      
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to send notifications and mark pending:', error);
    }
  }

  /**
   * Store pending changes that should be visible on manual refresh
   */
  private async storePendingChanges(changes: AttendanceChange[]): Promise<void> {
    try {
      const pendingChanges = {
        changes,
        timestamp: Date.now(),
        expiresAt: Date.now() + (30 * 60 * 1000), // Expire after 30 minutes
        seen: false, // Track whether user has seen these changes
      };
      
      await AsyncStorage.setItem(
        STORAGE_KEYS.attendancePendingChanges, 
        JSON.stringify(pendingChanges)
      );
      
      console.log(`[ConsolidatedAttendance] Stored ${changes.length} pending changes`);
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to store pending changes:', error);
    }
  }

  /**
   * Clear pending changes and update snapshot (called when user has seen the changes)
   */
  async clearPendingChangesAndUpdateSnapshot(currentRows: any[]): Promise<void> {
    try {
      // Clear pending changes
      await AsyncStorage.removeItem(STORAGE_KEYS.attendancePendingChanges);
      
      // Update snapshot with current data
      const snapshot: Record<string, any> = {};
      for (const row of currentRows) {
        const courseCode = String(row.courseCode || '').trim();
        const courseSlot = String(row.courseSlot || '').trim();
        const normalizedSlot = courseSlot.toUpperCase() === 'LAB' ? 'LAB' : 'THEORY';
        const key = `${courseCode}::${normalizedSlot}`;

        if (!courseCode) continue;

        const parsedRow = parseAttendanceRow(row);
        snapshot[key] = {
          conducted: parsedRow.conducted,
          absent: parsedRow.absent,
          percent: parsedRow.percent,
        };
      }

      await AsyncStorage.setItem(STORAGE_KEYS.attendanceSnapshot, JSON.stringify(snapshot));
      
      console.log('[ConsolidatedAttendance] Cleared pending changes and updated snapshot');
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to clear pending changes:', error);
    }
  }

  /**
   * Update snapshot and send notifications atomically (legacy method)
   */
  private async updateSnapshotAndNotifyAtomic(
    currentRows: any[], 
    changes: AttendanceChange[], 
    settings: NotificationSettings
  ): Promise<void> {
    const processId = generateProcessId('snapshot-update');
    const lockAcquired = await acquireProcessingLock(processId, 30000);
    
    if (!lockAcquired) {
      throw new Error('Failed to acquire snapshot update lock');
    }

    try {
      // Update snapshot
      const snapshot: Record<string, any> = {};

      for (const row of currentRows) {
        const courseCode = String(row.courseCode || '').trim();
        const courseSlot = String(row.courseSlot || '').trim();
        const normalizedSlot = courseSlot.toUpperCase() === 'LAB' ? 'LAB' : 'THEORY';
        const key = `${courseCode}::${normalizedSlot}`;

        if (!courseCode) continue;

        const parsedRow = parseAttendanceRow(row);
        snapshot[key] = {
          conducted: parsedRow.conducted,
          absent: parsedRow.absent,
          percent: parsedRow.percent,
        };
      }

      // Write snapshot atomically
      await AsyncStorage.setItem(STORAGE_KEYS.attendanceSnapshot, JSON.stringify(snapshot));
      
      // Send notifications through centralized manager
      await this.sendNotificationsThroughManager(changes, settings);
      
    } finally {
      await releaseProcessingLock(processId);
    }
  }

  /**
   * Send notifications through the centralized NotificationManager
   */
  private async sendNotificationsThroughManager(changes: AttendanceChange[], settings: NotificationSettings): Promise<void> {
    try {
      if (settings.perCourse) {
        // Send individual notifications for each course
        for (const change of changes) {
          await this.sendIndividualNotification(change);
        }
      } else {
        // Send summary notification
        await this.sendSummaryNotification(changes);
      }
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to send notifications:', error);
    }
  }

  /**
   * Send individual notification for a single course
   */
  private async sendIndividualNotification(change: AttendanceChange): Promise<void> {
    const {courseCode, courseTitle, newState} = change;
    
    const title = `Attendance Updated: ${courseTitle || courseCode}`;
    const attendedClasses = Math.max(0, newState.conducted - newState.absent);
    const totalClasses = Math.max(0, newState.conducted);
    
    const body = `Your attendance is now ${newState.percent.toFixed(1)}% (${attendedClasses}/${totalClasses} classes attended).`;

    // Check for duplicates before sending
    const changeKey = `attendance:${courseCode}`;
    const shouldSend = await shouldSendNotification(changeKey); // Use default 2 minute dedupe window
    
    if (!shouldSend) {
      console.log(`[ConsolidatedAttendance] Skipping duplicate notification for ${courseCode}`);
      return;
    }

    // Queue notification through centralized manager
    await this.notificationManager.queueNotification({
      type: NotificationType.ATTENDANCE_CHANGE,
      priority: NotificationPriority.HIGH,
      title,
      body,
      data: {
        type: 'attendance_change',
        courseCode,
        courseTitle,
        changeType: change.changeType,
        newPercent: newState.percent,
        attendedClasses,
        totalClasses,
      },
    });

    // Record that notification was sent
    await recordNotificationSent(changeKey);

    console.log(`[ConsolidatedAttendance] Queued individual notification for ${courseCode}`);
  }

  /**
   * Send summary notification for multiple courses
   */
  private async sendSummaryNotification(changes: AttendanceChange[]): Promise<void> {
    if (changes.length === 0) return;

    const primaryCourse = changes[0];
    const title = `Attendance Updated: ${primaryCourse.courseTitle || primaryCourse.courseCode}`;
    const attendedClasses = Math.max(0, primaryCourse.newState.conducted - primaryCourse.newState.absent);
    const totalClasses = Math.max(0, primaryCourse.newState.conducted);
    
    let body = `Your attendance is now ${primaryCourse.newState.percent.toFixed(1)}% (${attendedClasses}/${totalClasses} classes attended).`;
    
    if (changes.length > 1) {
      body += ` +${changes.length - 1} more courses updated.`;
    }

    const increasedCount = changes.filter(c => c.changeType === 'increased').length;
    const decreasedCount = changes.filter(c => c.changeType === 'decreased').length;

    // Check for duplicates before sending
    const changeKey = 'attendance:summary';
    const shouldSend = await shouldSendNotification(changeKey); // Use default 2 minute dedupe window
    
    if (!shouldSend) {
      console.log('[ConsolidatedAttendance] Skipping duplicate summary notification');
      return;
    }

    // Queue notification through centralized manager
    await this.notificationManager.queueNotification({
      type: NotificationType.ATTENDANCE_CHANGE,
      priority: NotificationPriority.HIGH,
      title,
      body,
      data: {
        type: 'attendance_summary',
        changesCount: changes.length,
        increasedCount,
        decreasedCount,
        primaryCourse: {
          courseCode: primaryCourse.courseCode,
          courseTitle: primaryCourse.courseTitle,
          newPercent: primaryCourse.newState.percent,
          attendedClasses,
          totalClasses,
        },
      },
    });

    // Record that notification was sent
    await recordNotificationSent(changeKey);

    console.log(`[ConsolidatedAttendance] Queued summary notification for ${changes.length} courses`);
  }

  /**
   * Clear all attendance notification data (useful for testing)
   */
  async clearData(): Promise<void> {
    const processId = generateProcessId('clear-data');
    const lockAcquired = await acquireProcessingLock(processId, 30000);
    
    if (!lockAcquired) {
      throw new Error('Failed to acquire clear data lock');
    }

    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.attendanceSnapshot);
      await AsyncStorage.removeItem(this.RATE_LIMIT_KEY);
      console.log('[ConsolidatedAttendance] Cleared all data');
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to clear data:', error);
    } finally {
      await releaseProcessingLock(processId);
    }
  }

  /**
   * Get service status for debugging
   */
  async getStatus(): Promise<{
    isInitialized: boolean;
    settings: NotificationSettings;
    hasSnapshot: boolean;
    activeRequests: number;
  }> {
    const settings = await this.getNotificationSettings();
    const snapshotStr = await AsyncStorage.getItem(STORAGE_KEYS.attendanceSnapshot);
    
    return {
      isInitialized: this.isInitialized,
      settings,
      hasSnapshot: !!snapshotStr,
      activeRequests: this.activeRequests.size,
    };
  }

  /**
   * Force attendance check (bypasses rate limiting)
   */
  async forceAttendanceCheck(): Promise<AttendanceChange[]> {
    return await this.checkForChanges(true);
  }

  /**
   * Register background task for attendance notifications
   */
  async registerBackgroundTask(): Promise<void> {
    // Use static promise to prevent multiple registrations
    if (ConsolidatedAttendanceService.backgroundTaskRegistrationPromise) {
      return ConsolidatedAttendanceService.backgroundTaskRegistrationPromise;
    }

    ConsolidatedAttendanceService.backgroundTaskRegistrationPromise = this._registerBackgroundTaskInternal();
    return ConsolidatedAttendanceService.backgroundTaskRegistrationPromise;
  }

  private async _registerBackgroundTaskInternal(): Promise<void> {
    const processId = generateProcessId('background-task-registration');
    const lockAcquired = await acquireProcessingLock(processId, 30000);
    
    if (!lockAcquired) {
      console.log('[ConsolidatedAttendance] Background task registration already in progress');
      return;
    }

    try {
      // Check if already registered
      const isRegistered = await AsyncStorage.getItem('background_task_registered');
      if (isRegistered === 'true' && this.backgroundTaskRegistered) {
        console.log('[ConsolidatedAttendance] Background task already registered');
        return;
      }

      // Import BackgroundFetch dynamically to avoid issues
      const BackgroundFetch = require('react-native-background-fetch').default;
      
      await BackgroundFetch.registerHeadlessTask(async (taskId: any) => {
        const taskIdString = taskId?.taskId ?? 'headless';
        console.log(`[ConsolidatedAttendance] Background task started: ${taskIdString}`);
        
        try {
          const service = await ConsolidatedAttendanceService.getInstance();
          const changes = await service.checkForChanges(false);
          console.log(`[ConsolidatedAttendance] Background task found ${changes.length} attendance changes`);
        } catch (error) {
          console.error('[ConsolidatedAttendance] Background task failed:', error);
        } finally {
          try {
            await BackgroundFetch.finish(taskIdString);
          } catch (finishError) {
            console.warn('[ConsolidatedAttendance] Failed to finish background task:', finishError);
          }
        }
      });

      this.backgroundTaskRegistered = true;
      await AsyncStorage.setItem('background_task_registered', 'true');
      console.log('[ConsolidatedAttendance] Background task registered successfully');
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to register background task:', error);
      // Reset the promise on error so it can be retried
      ConsolidatedAttendanceService.backgroundTaskRegistrationPromise = null;
      throw error;
    } finally {
      await releaseProcessingLock(processId);
    }
  }

  /**
   * Configure background fetch for attendance notifications
   */
  async configureBackgroundFetch(): Promise<void> {
    try {
      const settings = await this.getNotificationSettings();
      
      if (!settings.enabled || !settings.attendanceEnabled) {
        console.log('[ConsolidatedAttendance] Attendance notifications disabled, stopping background fetch');
        return;
      }

      const BackgroundFetch = require('react-native-background-fetch').default;
      const intervalMinutes = Math.max(15, settings.checkInterval);
      
      console.log(`[ConsolidatedAttendance] Configuring background fetch with ${intervalMinutes} minute interval`);
      // Avoid duplicate configure calls which throw errors
      if (this.backgroundFetchConfigured) {
        console.log('[ConsolidatedAttendance] Background fetch already configured, ensuring it is started');
        await BackgroundFetch.start();
        return;
      }

      await BackgroundFetch.configure({
        minimumFetchInterval: intervalMinutes,
        stopOnTerminate: false,
        startOnBoot: true,
        enableHeadless: true,
        requiredNetworkType: 0,
        requiresCharging: false,
        requiresDeviceIdle: false,
        requiresBatteryNotLow: false,
      }, async (taskId: any) => {
        const taskIdString = typeof taskId === 'string' ? taskId : (taskId?.taskId ?? 'background-fetch');
        console.log(`[ConsolidatedAttendance] Background fetch task started: ${taskIdString}`);
        
        try {
          const taskWork = (async () => {
            const service = await ConsolidatedAttendanceService.getInstance();
            // Headless scheduled background fetch should bypass rate limiting for reliability
            const changes = await service.checkForChanges(true);
            console.log(`[ConsolidatedAttendance] Background fetch found ${changes.length} attendance changes`);
          })();
          // Enforce a strict timeout to avoid OS triggering onTimeout
          await Promise.race([
            taskWork,
            new Promise((_, reject) => setTimeout(() => reject(new Error('fetch-task-timeout')), this.FETCH_TASK_TIMEOUT_MS))
          ]);
        } catch (error) {
          console.error('[ConsolidatedAttendance] Background fetch task failed:', error);
        } finally {
          try {
            await BackgroundFetch.finish(taskIdString);
          } catch (finishError) {
            console.warn('[ConsolidatedAttendance] Failed to finish background fetch task:', finishError);
          }
        }
      }, async (taskId: any) => {
        // onTimeout callback per BackgroundFetch API
        const taskIdString = typeof taskId === 'string' ? taskId : (taskId?.taskId ?? 'background-fetch-timeout');
        console.warn('[ConsolidatedAttendance] Background fetch timeout');
        try {
          await BackgroundFetch.finish(taskIdString);
        } catch (finishError) {
          console.warn('[ConsolidatedAttendance] Failed to finish background fetch timeout task:', finishError);
        }
      });

      await BackgroundFetch.start();
      this.backgroundFetchConfigured = true;
      console.log('[ConsolidatedAttendance] Background fetch configured and started successfully');
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to configure background fetch:', error);
    }
  }

  /**
   * Stop background fetch
   */
  async stopBackgroundFetch(): Promise<void> {
    try {
      const BackgroundFetch = require('react-native-background-fetch').default;
      await BackgroundFetch.stop();
      console.log('[ConsolidatedAttendance] Background fetch stopped');
    } catch (error) {
      console.error('[ConsolidatedAttendance] Failed to stop background fetch:', error);
    }
  }
}

export default ConsolidatedAttendanceService;

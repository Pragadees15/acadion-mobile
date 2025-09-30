import AsyncStorage from '@react-native-async-storage/async-storage';
import {AcademiaApi} from '../api/client';
import {OptimizedAcademiaApi} from '../api/optimizedClient';
import {STORAGE_KEYS} from '../utils/storageKeys';
import {
  parseAttendanceRow,
  hasSignificantAttendanceChange,
  validateAttendanceData,
} from '../utils/attendanceParsing';
import NotificationManager, {NotificationType, NotificationPriority} from './NotificationManager';

/**
 * @deprecated This service is deprecated. Use ConsolidatedAttendanceService instead.
 * 
 * This service will be removed in the next major version.
 * Please migrate to ConsolidatedAttendanceService for better reliability and features.
 * 
 * Migration guide:
 * 1. Replace AttendanceNotificationService.getInstance() with ConsolidatedAttendanceService.getInstance()
 * 2. Update method calls to match ConsolidatedAttendanceService API
 * 3. Remove this import and update your code
 * 
 * Clean, focused attendance notification service
 * 
 * This service handles only attendance change notifications with a simple,
 * maintainable architecture that's easy to understand and debug.
 * 
 * MIGRATION: Replace with ConsolidatedAttendanceService for better race condition
 * protection and unified notification handling.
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

class AttendanceNotificationService {
  private static instance: AttendanceNotificationService;
  private static initializationPromise: Promise<AttendanceNotificationService> | null = null;
  private isInitialized = false;
  private lastCheckTime = 0;
  private readonly MIN_CHECK_INTERVAL = 5 * 60 * 1000; // 5 minutes minimum between checks
  private notificationManager: NotificationManager;

  // Singleton with proper thread safety
  static async getInstance(): Promise<AttendanceNotificationService> {
    console.warn('[DEPRECATED] AttendanceNotificationService is deprecated. Use ConsolidatedAttendanceService instead.');
    
    if (!AttendanceNotificationService.instance) {
      if (!AttendanceNotificationService.initializationPromise) {
        AttendanceNotificationService.initializationPromise = new AttendanceNotificationService().initialize();
      }
      AttendanceNotificationService.instance = await AttendanceNotificationService.initializationPromise;
    }
    return AttendanceNotificationService.instance;
  }

  private constructor() {
    this.notificationManager = NotificationManager.getInstance();
  }

  /**
   * Initialize the service
   */
  async initialize(): Promise<AttendanceNotificationService> {
    if (this.isInitialized) {
      return this;
    }

    try {
      console.log('[AttendanceNotifications] Initializing service...');
      
      // Initialize notification manager
      await this.notificationManager.initialize();
      
      this.isInitialized = true;
      console.log('[AttendanceNotifications] Service initialized successfully');
      return this;
    } catch (error) {
      console.error('[AttendanceNotifications] Failed to initialize:', error);
      throw error;
    }
  }

  /**
   * Check for attendance changes and send notifications if needed
   */
  async checkForChanges(forceCheck: boolean = false): Promise<AttendanceChange[]> {
    try {
      // Check if we should skip this check (rate limiting)
      const now = Date.now();
      if (!forceCheck && (now - this.lastCheckTime) < this.MIN_CHECK_INTERVAL) {
        console.log('[AttendanceNotifications] Skipping check - too soon since last check');
        return [];
      }

      // Get notification settings
      const settings = await this.getNotificationSettings();
      if (!settings.enabled || !settings.attendanceEnabled) {
        console.log('[AttendanceNotifications] Notifications disabled, skipping check');
        return [];
      }

      // Get authentication cookies
      const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
      if (!cookies) {
        console.log('[AttendanceNotifications] No authentication cookies found');
        return [];
      }

      console.log('[AttendanceNotifications] Checking for attendance changes...');
      
      // Fetch current attendance data using optimized API
      const currentData = await OptimizedAcademiaApi.getAttendance(cookies, forceCheck, 'attendance-notification-check');
      if ((currentData as any)?.error) {
        console.error('[AttendanceNotifications] Failed to fetch attendance data:', (currentData as any).error);
        return [];
      }

      const currentRows = (currentData as any).attendance || [];
      
      // Get previous snapshot
      const previousSnapshot = await this.getPreviousSnapshot();
      
      // Detect changes
      const changes = this.detectChanges(currentRows, previousSnapshot);
      
      // Update snapshot with current data
      if (changes.length > 0) {
        await this.updateSnapshot(currentRows);
        await this.sendNotifications(changes, settings);
      }

      this.lastCheckTime = now;
      console.log(`[AttendanceNotifications] Check completed. Found ${changes.length} changes`);
      
      return changes;
    } catch (error) {
      console.error('[AttendanceNotifications] Failed to check for changes:', error);
      return [];
    }
  }

  /**
   * Get notification settings from storage
   */
  private async getNotificationSettings(): Promise<NotificationSettings> {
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
  }

  /**
   * Get previous attendance snapshot from storage
   */
  private async getPreviousSnapshot(): Promise<Record<string, any>> {
    try {
      const snapshotStr = await AsyncStorage.getItem(STORAGE_KEYS.attendanceSnapshot);
      return snapshotStr ? JSON.parse(snapshotStr) : {};
    } catch (error) {
      console.warn('[AttendanceNotifications] Failed to parse previous snapshot:', error);
      return {};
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
        console.warn(`[AttendanceNotifications] Invalid attendance data for ${courseCode}:`, validation.issues);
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
   * Update the attendance snapshot with current data
   */
  private async updateSnapshot(currentRows: any[]): Promise<void> {
    try {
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
    } catch (error) {
      console.error('[AttendanceNotifications] Failed to update snapshot:', error);
    }
  }

  /**
   * Send notifications for attendance changes
   */
  private async sendNotifications(changes: AttendanceChange[], settings: NotificationSettings): Promise<void> {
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
      console.error('[AttendanceNotifications] Failed to send notifications:', error);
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

    // Route through NotificationManager for consistent handling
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

    console.log(`[AttendanceNotifications] Queued individual notification for ${courseCode}`);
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

    // Route through NotificationManager for consistent handling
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

    console.log(`[AttendanceNotifications] Queued summary notification for ${changes.length} courses`);
  }

  /**
   * Ensure notification channel exists
   * @deprecated Channel creation is now handled by NotificationManager
   */
  private async ensureNotificationChannel(): Promise<void> {
    // Channel creation is now handled by NotificationManager
    // This method is kept for backward compatibility but does nothing
    console.log('[AttendanceNotifications] Channel creation delegated to NotificationManager');
  }

  /**
   * Clear all attendance notification data (useful for testing)
   */
  async clearData(): Promise<void> {
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.attendanceSnapshot);
      this.lastCheckTime = 0;
      console.log('[AttendanceNotifications] Cleared all data');
    } catch (error) {
      console.error('[AttendanceNotifications] Failed to clear data:', error);
    }
  }

  /**
   * Get service status for debugging
   */
  async getStatus(): Promise<{
    isInitialized: boolean;
    lastCheckTime: number;
    settings: NotificationSettings;
    hasSnapshot: boolean;
  }> {
    const settings = await this.getNotificationSettings();
    const snapshotStr = await AsyncStorage.getItem(STORAGE_KEYS.attendanceSnapshot);
    
    return {
      isInitialized: this.isInitialized,
      lastCheckTime: this.lastCheckTime,
      settings,
      hasSnapshot: !!snapshotStr,
    };
  }
}

export default AttendanceNotificationService;

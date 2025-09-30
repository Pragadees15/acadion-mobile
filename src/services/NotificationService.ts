import AsyncStorage from '@react-native-async-storage/async-storage';
import NotificationManager, {
  NotificationType,
  NotificationPriority,
  NotificationPayload,
} from './NotificationManager';
import {STORAGE_KEYS} from '../utils/storageKeys';
// Notification sync utilities removed - will be reimplemented
import {AcademiaApi} from '../api/client';
import {isOptional, loadOptionalMap} from '../utils/optionalHours';
import {
  parseAttendanceRow,
  hasSignificantAttendanceChange,
  validateAttendanceData,
} from '../utils/attendanceParsing';

/**
 * Notification Service Adapter
 * 
 * This service acts as an adapter between the existing notification system
 * and the new centralized NotificationManager, ensuring backward compatibility
 * while preventing race conditions and duplicate notifications.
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

export interface CalendarDay {
  date?: string | number;
  day?: string;
  event?: string;
  dayOrder?: string | number;
}

export interface CalendarMonth {
  month?: string;
  days?: CalendarDay[];
}

export interface TimetableClass {
  slot?: string;
  isClass?: boolean;
  courseTitle?: string;
  courseRoomNo?: string;
  time?: string;
}

export interface DaySchedule {
  dayOrder?: string;
  class?: TimetableClass[];
}

class NotificationService {
  private static instance: NotificationService;
  private notificationManager: NotificationManager;
  private isInitialized = false;
  private initializationLock = false;

  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  constructor() {
    this.notificationManager = NotificationManager.getInstance();
  }

  /**
   * Initialize the notification service
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('[NotificationService] Already initialized');
      return;
    }

    if (this.initializationLock) {
      console.log('[NotificationService] Initialization in progress, waiting...');
      // Wait for initialization to complete
      let attempts = 0;
      while (this.initializationLock && attempts < 100) {
        await new Promise(resolve => setTimeout(resolve, 100));
        attempts++;
      }
      return;
    }

    this.initializationLock = true;

    try {
      console.log('[NotificationService] Initializing...');
      
      // Initialize the centralized notification manager
      await this.notificationManager.initialize();
      
      // Mark as initialized
      this.isInitialized = true;
      await AsyncStorage.setItem('notificationServiceInitialized', 'true');
      
      console.log('[NotificationService] Initialized successfully');
    } catch (error) {
      console.error('[NotificationService] Initialization failed:', error);
      throw error;
    } finally {
      this.initializationLock = false;
    }
  }

  // Attendance notification methods removed - will be reimplemented

  // Individual and summary attendance notification methods removed - will be reimplemented

  /**
   * Send holiday notification
   */
  async sendHolidayNotification(holidayName?: string): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
    if (!enabled) return;

    const title = 'Holiday today';
    const body = holidayName || 'No classes scheduled today.';

    await this.notificationManager.queueNotification({
      type: NotificationType.HOLIDAY,
      priority: NotificationPriority.NORMAL,
      title,
      body,
      data: {
        holidayName,
      },
    });
  }

  /**
   * Send day order notification
   */
  async sendDayOrderNotification(dayOrder: string, event?: string): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
    const dayOrderEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifDayOrderEnabled)) !== 'false';
    
    if (!enabled || !dayOrderEnabled) return;

    const orderDigits = dayOrder.replace(/\D/g, '');
    const title = `Day Order ${orderDigits || ''}`.trim();
    const body = event || 'Have a great day!';

    await this.notificationManager.queueNotification({
      type: NotificationType.DAY_ORDER,
      priority: NotificationPriority.NORMAL,
      title,
      body,
      data: {
        dayOrder,
        event,
      },
    });
  }

  /**
   * Send class reminder notification
   */
  async sendClassReminderNotification(
    courseTitle: string,
    time: string,
    roomNo?: string,
    slot?: string
  ): Promise<void> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
    const classEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifClassEnabled)) !== 'false';
    
    if (!enabled || !classEnabled) return;

    const title = `Upcoming: ${courseTitle}`;
    const body = `${time}${roomNo ? ` • Room ${roomNo}` : ''}`;

    await this.notificationManager.queueNotification({
      type: NotificationType.CLASS_REMINDER,
      priority: NotificationPriority.NORMAL,
      title,
      body,
      data: {
        courseTitle,
        time,
        roomNo,
        slot,
      },
    });
  }

  /**
   * Schedule class reminder notification
   */
  async scheduleClassReminderNotification(
    courseTitle: string,
    time: string,
    scheduledTime: number,
    roomNo?: string,
    slot?: string
  ): Promise<string> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
    const classEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifClassEnabled)) !== 'false';
    
    if (!enabled || !classEnabled) {
      throw new Error('Class notifications are disabled');
    }

    const title = `Upcoming: ${courseTitle}`;
    const body = `${time}${roomNo ? ` • Room ${roomNo}` : ''}`;

    return await this.notificationManager.scheduleNotification(
      {
        type: NotificationType.CLASS_REMINDER,
        priority: NotificationPriority.NORMAL,
        title,
        body,
        data: {
          courseTitle,
          time,
          roomNo,
          slot,
        },
      },
      scheduledTime
    );
  }

  /**
   * Cancel a scheduled notification
   */
  async cancelNotification(notificationId: string): Promise<void> {
    await this.notificationManager.cancelNotification(notificationId);
  }

  /**
   * Get notification statistics
   */
  async getStats() {
    return await this.notificationManager.getStats();
  }

  // Attendance change checking method removed - will be reimplemented

}

export default NotificationService;
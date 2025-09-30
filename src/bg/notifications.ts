import AsyncStorage from '@react-native-async-storage/async-storage';
import notifee, {AndroidImportance, TimestampTrigger, TriggerType, RepeatFrequency} from '@notifee/react-native';
import BackgroundFetch from 'react-native-background-fetch';
import NetInfo from '@react-native-community/netinfo';
import {AcademiaApi} from '../api/client';
import { isOptional, loadOptionalMap } from '../utils/optionalHours';
import {
  STORAGE_KEYS as UNIFIED_STORAGE_KEYS,
  LEGACY_STORAGE_KEYS,
} from '../utils/storageKeys';
// Notification sync utilities removed - will be reimplemented
import {
  parseAttendanceRow,
  hasSignificantAttendanceChange,
  validateAttendanceData,
} from '../utils/attendanceParsing';
import NotificationService from '../services/NotificationService';

type CalendarDay = {
  date?: string | number;
  day?: string;
  event?: string;
  dayOrder?: string | number;
};

type CalendarMonth = {
  month?: string;
  days?: CalendarDay[];
};

// Use unified storage keys for consistency
const STORAGE_KEYS = UNIFIED_STORAGE_KEYS;

const ANDROID_CHANNEL_ID = 'general';

// Centralized notification service instance
let notificationService: NotificationService | null = null;

// Get or create notification service instance
function getNotificationService(): NotificationService {
  if (!notificationService) {
    notificationService = NotificationService.getInstance();
  }
  return notificationService;
}

// Teardown helpers state - use the same flag as the main module-level state
// Note: the main state is defined later; we only mirror global flag here when needed
let isNotificationSystemInitialized = false;

/**
 * Stop background notifications and cancel scheduled triggers.
 * Intended to be called on logout or when unauthenticated at startup.
 */
export async function teardownBackgroundNotifications(): Promise<void> {
  try {
    // Cancel scheduled triggers
    try { await cancelTriggersByType('dayorder'); } catch {}
    try { await cancelTriggersByType('class'); } catch {}

    // Stop background fetch directly without initializing services
    try {
      await BackgroundFetch.stop();
      console.log('[Notifications] Background fetch stopped (teardown)');
    } catch {}

    // Clear initialization flags so future configure will re-run
    try {
      await AsyncStorage.multiRemove([
        'notificationSystemInitialized',
        'partialInitializationErrors',
        'initializationFailed',
      ]);
    } catch {}
    isNotificationSystemInitialized = false;
    (global as any).__notifInitialized = false;
    console.log('[Notifications] Teardown complete');
  } catch (error) {
    console.warn('[Notifications] Teardown failed:', error);
  }
}

// Attendance notification types removed - will be reimplemented

/**
 * Formats a timestamp for display in notifications
 * @param timestamp Optional timestamp, defaults to current time
 * @returns Formatted time string (e.g., "2:30 PM")
 */



/**
 * Validates if an attendance change is genuine and should trigger a notification
 * This helps prevent false notifications from API inconsistencies or data corrections
 */
// Removed complex isGenuineAttendanceChange function - using simple structural change detection instead

function formatMonthLabel(d: Date): string {
  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const yy = String(d.getFullYear()).slice(-2);
  return `${monthsShort[d.getMonth()]} '${yy}`;
}

function isDigits(value: unknown): boolean {
  const m = String(value ?? '').match(/\d+/);
  return Boolean(m && m[0].length > 0);
}

function isHolidayDay(day?: CalendarDay): boolean {
  if (!day) return false;
  const order = String(day.dayOrder ?? '').trim();
  const hasDigits = isDigits(order);
  const event = String(day.event ?? '').toLowerCase();
  // Treat as holiday if no numeric day order (e.g., '-') or explicit holiday keyword
  return !hasDigits || event.includes('holiday');
}

async function getCalendar(cookies: string): Promise<CalendarMonth[]> {
  const res = await AcademiaApi.getCalendar(cookies);
  if ((res as any)?.error) throw new Error(String((res as any).errorReason ?? 'Failed to load calendar'));
  const list = ((res as any)?.calendar ?? []) as any[];
  return Array.isArray(list)
    ? list.map(m => ({
        month: String(m?.month ?? ''),
        days: Array.isArray(m?.days)
          ? (m.days as any[]).map(d => ({
              date: d?.date,
              day: d?.day,
              event: d?.event,
              dayOrder: d?.dayOrder,
            }))
          : [],
      }))
    : [];
}

function findTodayDay(months: CalendarMonth[], refDate = new Date()): CalendarDay | undefined {
  const label = formatMonthLabel(refDate);
  const target = months.find(m => String(m.month ?? '').trim() === label);
  if (!target) return undefined;
  const todayNum = refDate.getDate();
  const day = (target.days ?? []).find(d => {
    const raw = d?.date as any;
    if (typeof raw === 'number') return Number(raw) === todayNum;
    if (typeof raw === 'string') {
      const lead = raw.match(/^\s*(\d{1,2})\b/);
      if (lead && lead[1]) return Number(lead[1]) === todayNum;
      return String(raw) === String(todayNum);
    }
    return false;
  });
  return day;
}

function ymd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function maybeNotifyHoliday(): Promise<void> {
  try {
    const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
    if (!cookies) return;

    // Check network connectivity before making API calls
    const netState = await NetInfo.fetch();
    if (!netState.isConnected || netState.isInternetReachable === false) {
      console.log('[Notifications] Skipping holiday check - offline');
      return;
    }

    const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
    const dayEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifDayOrderEnabled)) !== 'false';
    // If day-order notifications are enabled, we rely on the scheduled trigger instead of immediate holiday push
    if (!enabled || dayEnabled) return;
    const months = await getCalendar(cookies);
    if (!months || months.length === 0) return;
    const today = new Date();
    const todayDay = findTodayDay(months, today);
    if (!isHolidayDay(todayDay)) return;

    const stamp = ymd(today);
    const last = await AsyncStorage.getItem(STORAGE_KEYS.lastHolidayNotified);
    if (last === stamp) return; // already notified today

    // Use centralized notification service
    const service = getNotificationService();
    await service.sendHolidayNotification(todayDay?.event ? String(todayDay.event) : undefined);

    await AsyncStorage.setItem(STORAGE_KEYS.lastHolidayNotified, stamp);
  } catch (error) {
    console.warn('[Notifications] Failed to send holiday notification:', error);
  }
}

type TimetableClass = {
  slot?: string;
  isClass?: boolean;
  courseTitle?: string;
  courseRoomNo?: string;
  time?: string; // "HH:MM AM - HH:MM PM"
};

type DaySchedule = {
  dayOrder?: string;
  class?: TimetableClass[];
};

function onlyDigits(v: unknown): string {
  return String(v ?? '').replace(/[^0-9]/g, '');
}

function parseTimeTokenToMinutes(token: string): number | null {
  const m = token.trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm|AM|PM)?$/);
  if (!m) return null;
  let hh = Number(m[1]);
  const mm = Number(m[2]);
  if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
  const mer = m[3]?.toLowerCase();
  if (mer === 'am' || mer === 'pm') {
    if (hh === 12) hh = 0;
    let minutes = hh * 60 + mm;
    if (mer === 'pm') minutes += 12 * 60;
    return minutes;
  }
  return hh * 60 + mm;
}

function parseTimeRangeToMinutes(range: string): {start: number | null; end: number | null} {
  const cleaned = String(range).replace(/[–—]/g, '-').replace(/to/gi, '-');
  const tokens = Array.from(cleaned.matchAll(/(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?)/g)).map(m => m[1]);
  if (tokens.length < 2) return {start: null, end: null};
  const start = parseTimeTokenToMinutes(tokens[0]);
  const end = parseTimeTokenToMinutes(tokens[1]);
  return {start, end};
}

async function maybeNotifyDayOrderAtTime(): Promise<void> {
  try {
    const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
    if (!cookies) return;

    // Check network connectivity before making API calls
    const netState = await NetInfo.fetch();
    if (!netState.isConnected || netState.isInternetReachable === false) {
      console.log('[Notifications] Skipping day order check - offline');
      return;
    }

    const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
    const dayEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifDayOrderEnabled)) !== 'false';
    if (!enabled || !dayEnabled) return;
    const timePref = (await AsyncStorage.getItem(STORAGE_KEYS.notifDayorderTime)) || '06:00';
    const m = timePref.match(/^(\d{1,2}):(\d{2})$/);
    const now = new Date();
    if (!m) return;
    const H = Number(m[1]);
    const M = Number(m[2]);
    const schedule = new Date(now.getFullYear(), now.getMonth(), now.getDate(), H, M, 0, 0);
    const stamp = ymd(now);
    const last = await AsyncStorage.getItem(STORAGE_KEYS.lastDayOrderNotified);
    if (now.getTime() >= schedule.getTime() && last !== stamp) {
      const months = await getCalendar(cookies);
      if (!months || months.length === 0) return;
      const todayDay = findTodayDay(months, now);
      const isHoliday = isHolidayDay(todayDay);
      // Use centralized notification service
      const service = getNotificationService();
      if (isHoliday) {
        await service.sendHolidayNotification(todayDay?.event ? String(todayDay.event) : undefined);
      } else {
        const orderDigits = onlyDigits(todayDay?.dayOrder);
        await service.sendDayOrderNotification(orderDigits, todayDay?.event ? String(todayDay.event) : undefined);
      }
      await AsyncStorage.setItem(STORAGE_KEYS.lastDayOrderNotified, stamp);
    }
  } catch (error) {
    console.error('[Notifications] Failed to check attendance changes:', error);
  }
}

async function maybeNotifyUpcomingClasses(): Promise<void> {
  try {
    const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
    if (!cookies) return;

    // Check network connectivity before making API calls
    const netState = await NetInfo.fetch();
    if (!netState.isConnected || netState.isInternetReachable === false) {
      console.log('[Notifications] Skipping class notifications - offline');
      return;
    }

    const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
    const classEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifClassEnabled)) !== 'false';
    if (!enabled) return;
    // If class notifications are enabled, we rely on scheduled trigger notifications to avoid duplicates
    if (classEnabled) return;
    const offsetMinStr = (await AsyncStorage.getItem(STORAGE_KEYS.notifOffsetMin)) ?? '5';
    const offsetMin = Math.max(0, Math.min(180, Number(offsetMinStr) || 5));

    // Determine today's day order
    const months = await getCalendar(cookies);
    const today = new Date();
    const calDay = findTodayDay(months, today);
    if (isHolidayDay(calDay)) return;
    const targetOrderDigits = onlyDigits(calDay?.dayOrder);
    if (!targetOrderDigits) return;

    // Get timetable and find matching day
    const ttRes = await AcademiaApi.getTimetable(cookies);
    const list = ((ttRes as any)?.timetable ?? (ttRes as any)) as any[];
    const days: DaySchedule[] = Array.isArray(list) ? list : [];
    const day = days.find(d => onlyDigits(d?.dayOrder) === targetOrderDigits);
    const classes = day?.class ?? [];
    const optionalMap = await loadOptionalMap();
    if (!classes || classes.length === 0) return;

    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    for (const cls of classes) {
      if (!cls?.isClass) continue;
      if (isOptional(optionalMap, day?.dayOrder, {slot: cls.slot, time: cls.time, courseTitle: cls.courseTitle})) continue;
      const {start} = parseTimeRangeToMinutes(String(cls.time ?? ''));
      if (start == null) continue;
      const notifyMinute = start - offsetMin;
      if (notifyMinute < 0) continue;
      const notifyH = Math.floor(notifyMinute / 60);
      const notifyM = notifyMinute % 60;
      const key = `${STORAGE_KEYS.classSentPrefix}${ymd(now)}:${String(notifyH).padStart(2,'0')}${String(notifyM).padStart(2,'0')}`;
      const already = await AsyncStorage.getItem(key);
      // Send if within the 15-minute window after notify time and not sent
      if (!already && nowMin >= notifyMinute && nowMin < notifyMinute + 15) {
        // Use centralized notification service
        const service = getNotificationService();
        await service.sendClassReminderNotification(
          String(cls.courseTitle ?? 'Class'),
          String(cls.time ?? ''),
          cls.courseRoomNo ? String(cls.courseRoomNo) : undefined
        );
        await AsyncStorage.setItem(key, '1');
      }
    }
  } catch {}
}

// Attendance change notification function removed - will be reimplemented



async function ensureChannel(): Promise<void> {
  try {
    await notifee.createChannel({
      id: ANDROID_CHANNEL_ID,
      name: 'General',
      importance: AndroidImportance.HIGH,
    });
  } catch (error) {
    console.error('[Notifications] Failed to create notification channel:', error);
  }
}

// Primary module-level state
isNotificationSystemInitialized = false;
let initializationInProgress = false;
let lastForceRescheduleTime = 0;
const FORCE_RESCHEDULE_COOLDOWN = 5000; // 5 seconds cooldown

// Clean up old notification timestamps to prevent storage bloat
async function cleanupOldNotificationTimestamps(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const notificationKeys = keys.filter(key =>
      key.startsWith('lastNotificationTimestamp:') ||
      key.startsWith('lastNotificationTimestamp_') || // Legacy format
      key.startsWith('classSent_')
    );

    const now = Date.now();
    const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds
    const keysToRemove: string[] = [];

    for (const key of notificationKeys) {
      try {
        const value = await AsyncStorage.getItem(key);
        if (value) {
          const timestamp = parseInt(value, 10);
          if (!isNaN(timestamp) && (now - timestamp) > maxAge) {
            keysToRemove.push(key);
          }
        }
      } catch (error) {
        // If we can't parse the value, it might be corrupted, so remove it
        keysToRemove.push(key);
      }
    }

    if (keysToRemove.length > 0) {
      await AsyncStorage.multiRemove(keysToRemove);
      console.log(`[Notifications] Cleaned up ${keysToRemove.length} old notification timestamps`);
    }
  } catch (error) {
    console.warn('[Notifications] Failed to cleanup old notification timestamps:', error);
  }
}

export async function configureBackgroundNotifications(): Promise<void> {
  const lockKey = 'configure-background';

  // Enhanced duplicate prevention with caller tracking
  if (initializationInProgress) {
    console.log('[Notifications] Initialization already in progress, waiting for completion');
    // Wait for current initialization to complete instead of skipping
    let attempts = 0;
    while (initializationInProgress && attempts < 50) { // Max 5 seconds wait
      await new Promise(resolve => setTimeout(resolve, 100));
      attempts++;
    }
    if (initializationInProgress) {
      console.warn('[Notifications] Initialization timeout, proceeding anyway');
    }
    return;
  }

  if (isNotificationSystemInitialized) {
    console.log('[Notifications] System already initialized, reconfiguring only');
    // Record configuration change timestamp
    try {
      await AsyncStorage.setItem('lastNotificationConfigChange', Date.now().toString());
    } catch (error) {
      console.warn('[Notifications] Failed to record config change timestamp:', error);
    }
    // Only reconfigure attendance notifications if already initialized
    // Attendance background notifications removed - will be reimplemented
    return;
  }

  // Try to acquire configuration lock
  const lockAcquired = await acquireSchedulingLock(lockKey);
  if (!lockAcquired) {
    console.log('[Notifications] Configuration lock not acquired, skipping initialization');
    return;
  }

  initializationInProgress = true;

  try {
    console.log('[Notifications] Configuring background notifications...');
    await ensureChannel();

    try {
      await notifee.requestPermission();
    } catch (error) {
      console.warn('[Notifications] Failed to request permission:', error);
    }

    // Clear any previous failure states
    await Promise.all([
      AsyncStorage.removeItem('classTriggerFailed'),
      AsyncStorage.removeItem('dayOrderTriggerFailed'),
      AsyncStorage.removeItem('classTriggerNeedsRetry'),
      AsyncStorage.removeItem('dayOrderTriggerNeedsRetry'),
    ]);

    // Clean up any existing triggers before setting up new ones
    try {
      await cancelTriggersByType('dayorder');
    } catch (error) {
      console.warn('[Notifications] Failed to cancel dayorder triggers:', error);
    }

    try {
      await cancelTriggersByType('class');
    } catch (error) {
      console.warn('[Notifications] Failed to cancel class triggers:', error);
    }

    // Schedule new triggers with enhanced error handling
    let schedulingErrors = [];

    try {
      await scheduleDayOrderTrigger();
    } catch (error) {
      console.warn('[Notifications] Failed to schedule day order trigger:', error);
      schedulingErrors.push('dayorder');
    }

    try {
      await scheduleClassTriggers();
    } catch (error) {
      console.warn('[Notifications] Failed to schedule class triggers:', error);
      schedulingErrors.push('class');
    }

    // Configure attendance background notifications
    try {
      await configureAttendanceBackgroundNotifications();
    } catch (error) {
      console.warn('[Notifications] Failed to configure attendance background notifications:', error);
      schedulingErrors.push('attendance');
    }

    // Clean up old notification timestamps to prevent storage bloat
    try {
      await cleanupOldNotificationTimestamps();
    } catch (error) {
      console.warn('[Notifications] Failed to cleanup old notification timestamps:', error);
    }

    isNotificationSystemInitialized = true;
    // Set flag for other services to know the main system is initialized
    await AsyncStorage.setItem('notificationSystemInitialized', 'true');

    if (schedulingErrors.length > 0) {
      console.warn(`[Notifications] Background notification system initialized with errors in: ${schedulingErrors.join(', ')}`);
      // Store partial initialization state for retry
      await AsyncStorage.setItem('partialInitializationErrors', JSON.stringify(schedulingErrors));
    } else {
      console.log('[Notifications] Background notification system initialized successfully');
      await AsyncStorage.removeItem('partialInitializationErrors');
    }

  } catch (error) {
    console.error('[Notifications] Failed to configure background notifications:', error);
    // Store initialization failure for retry
    await AsyncStorage.setItem('initializationFailed', Date.now().toString());
  } finally {
    initializationInProgress = false;
    releaseSchedulingLock(lockKey);
  }
}

// Reset the initialization state - useful for testing or manual reinitialization
export async function resetNotificationSystemState(): Promise<void> {
  isNotificationSystemInitialized = false;
  initializationInProgress = false;
  try {
    await AsyncStorage.removeItem('notificationSystemInitialized');
  } catch (error) {
    console.warn('[Notifications] Failed to clear initialization flag:', error);
  }
  console.log('[Notifications] Notification system state reset');
}

// Debug function to get current notification system status
export async function getNotificationSystemStatus(): Promise<{
  isInitialized: boolean;
  initializationInProgress: boolean;
  backgroundFetchStatus: string;
  scheduledTriggers: any[];
  recentNotifications: string[];
}> {
  try {
    const notifee = require('@notifee/react-native');
    const BackgroundFetch = require('react-native-background-fetch');

    // Get background fetch status
    let backgroundFetchStatus = 'unknown';
    try {
      const status = await BackgroundFetch.status();
      const statusMap: { [key: number]: string } = {
        0: 'restricted',
        1: 'denied',
        2: 'available',
      };
      backgroundFetchStatus = statusMap[status] || `unknown(${status})`;
    } catch (error) {
      backgroundFetchStatus = 'error';
    }

    // Get scheduled triggers
    let scheduledTriggers: any[] = [];
    try {
      scheduledTriggers = await notifee.getTriggerNotifications();
    } catch (error) {
      console.warn('[Notifications] Failed to get scheduled triggers:', error);
    }

    // Get recent notification timestamps
    const recentNotifications: string[] = [];
    try {
      const keys = await AsyncStorage.getAllKeys();
      const notificationKeys = keys.filter(key =>
        key.startsWith('lastNotificationTimestamp:') ||
        key.startsWith('classSent_')
      );

      const now = Date.now();
      const recentThreshold = 24 * 60 * 60 * 1000; // 24 hours

      for (const key of notificationKeys.slice(0, 10)) { // Limit to 10 most recent
        try {
          const value = await AsyncStorage.getItem(key);
          if (value) {
            const timestamp = parseInt(value, 10);
            if (!isNaN(timestamp) && (now - timestamp) < recentThreshold) {
              const timeAgo = Math.round((now - timestamp) / 1000 / 60); // minutes ago
              recentNotifications.push(`${key}: ${timeAgo}m ago`);
            }
          }
        } catch (error) {
          // Skip corrupted entries
        }
      }
    } catch (error) {
      console.warn('[Notifications] Failed to get recent notifications:', error);
    }

    return {
      isInitialized: isNotificationSystemInitialized,
      initializationInProgress,
      backgroundFetchStatus,
      scheduledTriggers,
      recentNotifications,
    };
  } catch (error) {
    console.error('[Notifications] Failed to get system status:', error);
    return {
      isInitialized: isNotificationSystemInitialized,
      initializationInProgress,
      backgroundFetchStatus: 'error',
      scheduledTriggers: [],
      recentNotifications: [],
    };
  }
}

export async function registerHeadlessTask(): Promise<void> {
  try {
    BackgroundFetch.registerHeadlessTask(async event => {
      const taskId = (event as any)?.taskId ?? 'headless';
      try {
        // Delegate to consolidated attendance service so updates notify when app is terminated
        const ConsolidatedAttendanceService = require('../services/ConsolidatedAttendanceService').default;
        const service = await ConsolidatedAttendanceService.getInstance();
        const changes = await service.checkForChanges(true); // force to bypass rate limiting in headless
        console.log(`[Notifications] Headless attendance check found ${changes.length} changes`);
      } catch (error) {
        console.warn('[Notifications] Headless attendance check failed:', error);
      } finally {
        try {
          await BackgroundFetch.finish(taskId);
        } catch (finishError) {
          console.warn('[Notifications] Failed to finish background task:', finishError);
        }
      }
    });
  } catch (error) {
    console.error('[Notifications] Failed to register headless task:', error);
  }
}

// Useful for manual triggering during development
export async function debugTriggerHolidayCheck(): Promise<void> {
  await ensureChannel();
  await maybeNotifyHoliday();
}


// Quick test helper to send a one-off attendance notification without requiring server changes
export async function sendTestAttendanceNotification(): Promise<void> {
  try {
    const NotificationManager = require('../services/NotificationManager').default;
    const { NotificationType, NotificationPriority } = require('../services/NotificationManager');
    const manager = NotificationManager.getInstance();
    await manager.initialize();

    await manager.queueNotification({
      type: NotificationType.ATTENDANCE_CHANGE,
      priority: NotificationPriority.HIGH,
      title: 'Attendance Updated: Test Course',
      body: 'Your attendance is now 85.0% (17/20 classes attended).',
      data: {
        type: 'attendance_change',
        courseCode: 'TEST101',
        courseTitle: 'Test Course',
        changeType: 'increased',
        newPercent: 85.0,
        attendedClasses: 17,
        totalClasses: 20,
      },
    });

    console.log('[Notifications] Sent test attendance notification');
  } catch (error) {
    console.error('[Notifications] Failed to send test attendance notification:', error);
  }
}


/**
 * Debug function to analyze attendance data and explain why notifications are or aren't being sent
 * This helps troubleshoot false notification issues
 */
export async function debugAttendanceNotifications(): Promise<{analysis: string[], currentData: any, previousData: any}> {
  const analysis: string[] = [];
  analysis.push('🔍 Attendance Notification Debug Analysis');
  analysis.push('==========================================');
  
  try {
    // Check notification settings
    const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
    const attEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifAttendanceEnabled)) !== 'false';
    const perCourse = (await AsyncStorage.getItem(STORAGE_KEYS.attPerCourse)) === 'true';
    const intervalStr = await AsyncStorage.getItem(STORAGE_KEYS.notifAttendanceInterval);
    const interval = intervalStr ? parseInt(intervalStr, 10) : 60;
    
    analysis.push(`📱 General notifications: ${enabled ? '✅ Enabled' : '❌ Disabled'}`);
    analysis.push(`📊 Attendance notifications: ${attEnabled ? '✅ Enabled' : '❌ Disabled'}`);
    analysis.push(`🎯 Per-course notifications: ${perCourse ? '✅ Enabled' : '❌ Disabled (Summary mode)'}`);
    analysis.push(`⏱️ Check interval: ${interval} minutes`);
    
    // Get current and previous data
    const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
    let currentData = null;
    let previousData = null;
    
    if (cookies) {
      try {
        const response = await AcademiaApi.getAttendance(cookies);
        currentData = response.data;
        analysis.push(`📡 Current data fetch: ✅ Success (${currentData?.length || 0} courses)`);
      } catch (error) {
        analysis.push(`📡 Current data fetch: ❌ Failed - ${error}`);
      }
      
      const snapshotStr = await AsyncStorage.getItem(STORAGE_KEYS.attendanceSnapshot);
      if (snapshotStr) {
        previousData = JSON.parse(snapshotStr);
        analysis.push(`💾 Previous snapshot: ✅ Found (${Object.keys(previousData).length} courses)`);
      } else {
        analysis.push(`💾 Previous snapshot: ❌ Not found`);
      }
    } else {
      analysis.push(`🔐 Authentication: ❌ No cookies found`);
    }
    
    // Check processing lock
    const lockStr = await AsyncStorage.getItem(STORAGE_KEYS.attendanceProcessingLock);
    if (lockStr) {
      const lock = JSON.parse(lockStr);
      const age = Date.now() - lock.timestamp;
      analysis.push(`🔒 Processing lock: ⚠️ Active (${Math.round(age/1000)}s old, Process: ${lock.processId})`);
    } else {
      analysis.push(`🔒 Processing lock: ✅ Available`);
    }
    
    return {analysis, currentData, previousData};
  } catch (error) {
    analysis.push(`❌ Debug analysis failed: ${error}`);
    return {analysis, currentData: null, previousData: null};
  }
}

/**
 * Resets attendance notification state to fix false notification issues
 * This clears the attendance snapshot and notification timestamps
 */
export async function resetAttendanceNotificationState(): Promise<void> {
  try {
    console.log('[Notifications] Resetting attendance notification state...');
    
    // Clear attendance snapshot
    await AsyncStorage.removeItem(STORAGE_KEYS.attendanceSnapshot);
    console.log('[Notifications] Cleared attendance snapshot');
    
    // Clear processing lock
    await AsyncStorage.removeItem(STORAGE_KEYS.attendanceProcessingLock);
    console.log('[Notifications] Cleared processing lock');
    
    // Clear notification timestamps for attendance
    const keys = await AsyncStorage.getAllKeys();
    const attendanceTimestampKeys = keys.filter(key => 
      key.startsWith(`${STORAGE_KEYS.lastNotificationTimestamp}:attendance`)
    );
    
    if (attendanceTimestampKeys.length > 0) {
      await AsyncStorage.multiRemove(attendanceTimestampKeys);
      console.log(`[Notifications] Cleared ${attendanceTimestampKeys.length} attendance notification timestamps`);
    }
    
    console.log('[Notifications] Attendance notification state reset complete');
  } catch (error) {
    console.error('[Notifications] Failed to reset attendance notification state:', error);
    throw error;
  }
}

/**
 * Quick diagnostic function for attendance notifications
 * Returns a simple status and actionable fixes
 */
export async function checkAttendanceNotificationHealth(): Promise<{
  isHealthy: boolean;
  issues: string[];
  fixes: string[];
}> {
  const issues: string[] = [];
  const fixes: string[] = [];
  
  try {
    // Check if notifications are enabled
    const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
    const attEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifAttendanceEnabled)) !== 'false';
    
    if (!enabled) {
      issues.push('General notifications are disabled');
      fixes.push('Enable notifications in Settings > Notifications');
    }
    
    if (!attEnabled) {
      issues.push('Attendance notifications are disabled');
      fixes.push('Enable attendance notifications in Settings > Notifications');
    }
    
    // Check authentication
    const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
    if (!cookies) {
      issues.push('User is not authenticated');
      fixes.push('Please log in to enable attendance notifications');
    }
    
    // Check for stuck processing lock
    const lockStr = await AsyncStorage.getItem(STORAGE_KEYS.attendanceProcessingLock);
    if (lockStr) {
      const lock = JSON.parse(lockStr);
      const age = Date.now() - lock.timestamp;
      const LOCK_TIMEOUT = 60 * 1000; // 1 minute
      
      if (age > LOCK_TIMEOUT) {
        issues.push(`Processing lock is stuck (${Math.round(age/1000)}s old)`);
        fixes.push('Reset attendance notification state to clear the stuck lock');
      }
    }
    
    // Check background fetch status
    try {
      const status = await BackgroundFetch.status();
      if (status !== BackgroundFetch.STATUS_AVAILABLE) {
        issues.push('Background fetch is not available or restricted');
        fixes.push('Enable background app refresh in device settings');
      }
    } catch (error) {
      issues.push('Cannot check background fetch status');
      fixes.push('Ensure the app has background permissions');
    }
    
    const isHealthy = issues.length === 0;
    
    return {
      isHealthy,
      issues,
      fixes
    };
  } catch (error) {
    return {
      isHealthy: false,
      issues: [`Health check failed: ${error}`],
      fixes: ['Try restarting the app or clearing app data']
    };
  }
}

async function shouldClearNotificationTimestamps(): Promise<boolean> {
  // Only clear timestamps if settings have actually changed
  // This prevents immediate re-notifications for the same content
  try {
    const lastConfigChange = await AsyncStorage.getItem('lastNotificationConfigChange');
    const lastClear = await AsyncStorage.getItem('lastTimestampClear');

    if (!lastConfigChange) return true; // First time, clear timestamps
    if (!lastClear) return true; // Never cleared before

    const configTime = parseInt(lastConfigChange, 10);
    const clearTime = parseInt(lastClear, 10);

    return configTime > clearTime; // Clear if config changed after last clear
  } catch {
    return true; // Default to clearing on error
  }
}

export async function forceRescheduleToday(): Promise<void> {
  const lockKey = 'force-reschedule';
  const lockAcquired = await acquireSchedulingLock(lockKey);

  if (!lockAcquired) {
    console.log('[Notifications] Force reschedule skipped - lock not acquired');
    return;
  }

  try {
    // Implement cooldown to prevent rapid successive calls
    const now = Date.now();
    if (now - lastForceRescheduleTime < FORCE_RESCHEDULE_COOLDOWN) {
      console.log('[Notifications] Force reschedule skipped due to cooldown');
      return;
    }
    lastForceRescheduleTime = now;

    console.log('[Notifications] Force rescheduling notifications for today');
    const today = new Date();
    const stamp = ymd(today);

    // Only clear notification timestamps if we're actually rescheduling
    // This prevents immediate re-notifications for the same content
    const shouldClear = await shouldClearNotificationTimestamps();

    if (shouldClear) {
      try {
        await AsyncStorage.removeItem(STORAGE_KEYS.lastHolidayNotified);
      } catch (error) {
        console.warn('[Notifications] Failed to remove last holiday notified:', error);
      }
      try {
        await AsyncStorage.removeItem(STORAGE_KEYS.lastDayOrderNotified);
      } catch (error) {
        console.warn('[Notifications] Failed to remove last day order notified:', error);
      }
      // Clear class sent stamps for today
      const prefix = `${STORAGE_KEYS.classSentPrefix}${stamp}`;
      try {
        const allKeys = await AsyncStorage.getAllKeys();
        const todays = allKeys.filter(k => k.startsWith(prefix));
        if (todays.length) await AsyncStorage.multiRemove(todays);
      } catch (error) {
        console.warn('[Notifications] Failed to clear class sent stamps:', error);
      }

      // Record that we cleared timestamps
      await AsyncStorage.setItem('lastTimestampClear', now.toString());
    }

    await ensureChannel();

    // Clear any previous failure states before rescheduling
    await Promise.all([
      AsyncStorage.removeItem('classTriggerFailed'),
      AsyncStorage.removeItem('dayOrderTriggerFailed'),
      AsyncStorage.removeItem('classTriggerNeedsRetry'),
      AsyncStorage.removeItem('dayOrderTriggerNeedsRetry'),
    ]);

    // Local mode: cancel and re-schedule triggers for today
    // These functions now have their own locking mechanisms
    await cancelTriggersByType('dayorder');
    await cancelTriggersByType('class');
    await scheduleDayOrderTrigger();
    await scheduleClassTriggers();

    // Attendance background notifications removed - will be reimplemented

    console.log('[Notifications] Force reschedule completed successfully');
  } catch (error) {
    console.error('[Notifications] Failed to force reschedule today:', error);
  } finally {
    releaseSchedulingLock(lockKey);
  }
}

/**
 * Get user-friendly description of attendance check interval
 */
export function getAttendanceIntervalDescription(minutes: number): string {
  if (minutes < 60) {
    return `${minutes} minutes`;
  } else if (minutes === 60) {
    return '1 hour';
  } else if (minutes % 60 === 0) {
    return `${minutes / 60} hours`;
  } else {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  }
}

/**
 * Get recommended attendance check intervals for battery efficiency
 */
export function getRecommendedAttendanceIntervals(): Array<{value: number; label: string; description: string}> {
  return [
    { value: 30, label: '30 minutes', description: 'Most frequent, higher battery usage' },
    { value: 60, label: '1 hour', description: 'Balanced frequency and battery usage' },
    { value: 120, label: '2 hours', description: 'Recommended - Good balance' },
    { value: 180, label: '3 hours', description: 'Less frequent, better battery life' },
    { value: 240, label: '4 hours', description: 'Infrequent, best battery life' },
    { value: 480, label: '8 hours', description: 'Minimal checks, maximum battery savings' },
  ];
}

// ---------- Timestamp triggers (day order at time, class reminders) ----------

// Enhanced locking mechanism for scheduling operations
let schedulingLocks = new Map<string, boolean>();
let retryAttempts = new Map<string, number>(); // Track retry attempts per lock key
const SCHEDULING_LOCK_TIMEOUT = 30000; // 30 seconds - reduced for better responsiveness
const MAX_RETRY_ATTEMPTS = 3; // Maximum retry attempts per lock key

async function acquireSchedulingLock(lockKey: string): Promise<boolean> {
  if (schedulingLocks.get(lockKey)) {
    console.log(`[Notifications] Scheduling lock already held for ${lockKey}`);
    return false;
  }

  schedulingLocks.set(lockKey, true);

  // Auto-release lock after timeout to prevent deadlocks
  setTimeout(() => {
    if (schedulingLocks.get(lockKey)) {
      console.warn(`[Notifications] Auto-releasing scheduling lock for ${lockKey} due to timeout`);
      schedulingLocks.delete(lockKey);
    }
  }, SCHEDULING_LOCK_TIMEOUT);

  return true;
}

function releaseSchedulingLock(lockKey: string): void {
  schedulingLocks.delete(lockKey);
  retryAttempts.delete(lockKey); // Clear retry attempts when lock is released
}

async function cancelTriggersByType(type: 'dayorder' | 'class'): Promise<void> {
  const lockKey = `cancel-${type}`;
  const lockAcquired = await acquireSchedulingLock(lockKey);

  if (!lockAcquired) {
    console.log(`[Notifications] Skipping cancel ${type} triggers - lock not acquired`);
    return;
  }

  try {
    const existing = await notifee.getTriggerNotifications();
    const ids = existing
      .filter(t => (t.notification?.data as any)?.type === type)
      .map(t => (t as any)?.id ?? (t as any)?.notification?.id)
      .filter((v: any) => typeof v === 'string') as string[];
    if (ids.length) {
      await notifee.cancelTriggerNotifications(ids);
      console.log(`[Notifications] Cancelled ${ids.length} ${type} triggers`);
    }
  } catch (error) {
    console.warn(`[Notifications] Failed to cancel ${type} triggers:`, error);
    throw error; // Re-throw to allow retry logic
  } finally {
    releaseSchedulingLock(lockKey);
  }
}

// Keep local baseline in sync after server-push attendance notifications
export async function syncAttendanceSnapshot(): Promise<void> {
  console.log('[Notifications] Attendance snapshot sync has been temporarily disabled for rework');
  console.log('[Notifications] This feature will be reimplemented with improved functionality');
}

function nextTimestampFor(hh: number, mm: number, now = new Date()): number {
  const when = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0);
  if (when.getTime() <= now.getTime()) when.setDate(when.getDate() + 1);
  return when.getTime();
}

async function scheduleDayOrderTrigger(): Promise<void> {
  const lockKey = 'schedule-dayorder';
  const lockAcquired = await acquireSchedulingLock(lockKey);

  if (!lockAcquired) {
    console.log('[Notifications] Skipping day order trigger scheduling - lock not acquired');
    return;
  }

  let retryCount = 0;
  const maxRetries = 3;

  while (retryCount < maxRetries) {
    try {
      const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
      const dayEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifDayOrderEnabled)) !== 'false';
      if (!enabled || !dayEnabled) {
        await cancelTriggersByType('dayorder');
        return;
      }

      // Always cancel existing day order triggers first to prevent duplicates
      await cancelTriggersByType('dayorder');

      const timePref = (await AsyncStorage.getItem(STORAGE_KEYS.notifDayorderTime)) || '06:00';
      const m = timePref.match(/^(\d{1,2}):(\d{2})$/);
      if (!m) return;
      const H = Math.min(23, Math.max(0, Number(m[1]) || 6));
      const M = Math.min(59, Math.max(0, Number(m[2]) || 0));
      // Resolve next occurrence date and compute content for that specific day
      const now = new Date();
      const nextTs = nextTimestampFor(H, M, now);
      const fireDate = new Date(nextTs);
      const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
      let title = 'Day order / Holiday';
      let body = 'Daily schedule update';

      if (cookies) {
        try {
          // Check network connectivity before making API calls
          const netState = await NetInfo.fetch();
          if (netState.isConnected && netState.isInternetReachable !== false) {
            const months = await getCalendar(cookies);
            const d = findTodayDay(months, fireDate);
            const isHol = isHolidayDay(d);
            const orderDigits = onlyDigits(d?.dayOrder);
            title = isHol ? 'Holiday' : (orderDigits ? `Day Order ${orderDigits}` : 'Day order');
            body = d?.event ? String(d.event) : (isHol ? 'No classes scheduled.' : 'Have a great day!');
          } else {
            console.log('[Notifications] Skipping API call for day order trigger - offline');
            // Store offline state for retry logic
            await AsyncStorage.setItem('dayOrderTriggerNeedsRetry', 'true');
          }
        } catch (error) {
          console.log('[Notifications] Error fetching calendar for day order trigger:', error);
          if (retryCount < maxRetries - 1) {
            retryCount++;
            console.log(`[Notifications] Retrying day order trigger scheduling (${retryCount}/${maxRetries})`);
            await new Promise(resolve => setTimeout(resolve, 1000 * retryCount)); // Exponential backoff
            continue;
          }
        }
      }

      // Enhanced ID generation with timestamp to prevent conflicts
      const uniqueId = `dayorder-${ymd(fireDate)}-${Date.now()}`;
      const trigger: TimestampTrigger = {
        type: TriggerType.TIMESTAMP,
        timestamp: nextTs,
        alarmManager: {allowWhileIdle: true},
        repeatFrequency: RepeatFrequency.DAILY,
      };

      await notifee.createTriggerNotification({
        id: uniqueId,
        title,
        body,
        android: {channelId: ANDROID_CHANNEL_ID, smallIcon: 'ic_launcher', pressAction: {id: 'default'}, timestamp: nextTs, showTimestamp: true},
        ios: {},
        data: {type: 'dayorder', scheduledAt: Date.now()},
      }, trigger);

      console.log(`[Notifications] Successfully scheduled day order trigger with ID: ${uniqueId}`);
      break; // Success, exit retry loop

    } catch (error) {
      console.error('[Notifications] Failed to schedule day order trigger:', error);
      if (retryCount < maxRetries - 1) {
        retryCount++;
        console.log(`[Notifications] Retrying day order trigger scheduling (${retryCount}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, 1000 * retryCount)); // Exponential backoff
      } else {
        console.error('[Notifications] Max retries reached for day order trigger scheduling');
        // Store failure state for later retry
        await AsyncStorage.setItem('dayOrderTriggerFailed', Date.now().toString());
      }
    }
  }

  releaseSchedulingLock(lockKey);
}

async function scheduleClassTriggers(): Promise<void> {
  const lockKey = 'schedule-class';
  const lockAcquired = await acquireSchedulingLock(lockKey);

  if (!lockAcquired) {
    const currentRetries = retryAttempts.get(lockKey) || 0;
    
    if (currentRetries < MAX_RETRY_ATTEMPTS) {
      retryAttempts.set(lockKey, currentRetries + 1);
      console.log(`[Notifications] Skipping class trigger scheduling - lock not acquired (retry ${currentRetries + 1}/${MAX_RETRY_ATTEMPTS})`);
      
      // Schedule a retry after a short delay with exponential backoff
      const retryDelay = Math.min(2000 * Math.pow(1.5, currentRetries), 10000); // Max 10 seconds
      setTimeout(() => {
        console.log(`[Notifications] Retrying class trigger scheduling after ${retryDelay}ms delay`);
        scheduleClassTriggers().catch(error => {
          console.warn('[Notifications] Retry scheduling failed:', error);
        });
      }, retryDelay);
    } else {
      console.log('[Notifications] Max retry attempts reached for class trigger scheduling - giving up');
      retryAttempts.delete(lockKey); // Reset retry counter
    }
    return;
  }

  let retryCount = 0;
  const maxRetries = 3;

  while (retryCount < maxRetries) {
    try {
      const enabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled)) !== 'false';
      const classEnabled = (await AsyncStorage.getItem(STORAGE_KEYS.notifClassEnabled)) !== 'false';
      if (!enabled || !classEnabled) {
        await cancelTriggersByType('class');
        return;
      }

      // Always cancel existing class triggers first to prevent duplicates
      await cancelTriggersByType('class');

      const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
      if (!cookies) return;

      // Check network connectivity before making API calls
      const netState = await NetInfo.fetch();
      if (!netState.isConnected || netState.isInternetReachable === false) {
        console.log('[Notifications] Skipping class trigger scheduling - offline');
        // Store offline state for retry logic
        await AsyncStorage.setItem('classTriggerNeedsRetry', 'true');
        return;
      }

      const offsetMinStr = (await AsyncStorage.getItem(STORAGE_KEYS.notifOffsetMin)) ?? '5';
      const offsetMin = Math.max(0, Math.min(180, Number(offsetMinStr) || 5));

      // Find today's classes
      const months = await getCalendar(cookies);
      const today = new Date();
      const calDay = findTodayDay(months, today);
      if (isHolidayDay(calDay)) return;
      const targetOrderDigits = onlyDigits(calDay?.dayOrder);
      if (!targetOrderDigits) return;
      const ttRes = await AcademiaApi.getTimetable(cookies);
      const list = ((ttRes as any)?.timetable ?? (ttRes as any)) as any[];
      const days: DaySchedule[] = Array.isArray(list) ? list : [];
      const day = days.find(d => onlyDigits(d?.dayOrder) === targetOrderDigits);
      const classes = day?.class ?? [];
      const optionalMap = await loadOptionalMap();
      const now = new Date();

      let scheduledCount = 0;
      const scheduledIds = new Set<string>(); // Track IDs to prevent duplicates

      for (const cls of classes) {
        if (!cls?.isClass) continue;
        if (isOptional(optionalMap, day?.dayOrder, {slot: cls.slot, time: cls.time, courseTitle: cls.courseTitle})) continue;
        const {start} = parseTimeRangeToMinutes(String(cls.time ?? ''));
        if (start == null) continue;
        const notifyMinute = start - offsetMin;
        if (notifyMinute < 0) continue;
        const hh = Math.floor(notifyMinute / 60);
        const mm = notifyMinute % 60;
        const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0, 0).getTime();
        if (ts <= now.getTime()) continue; // skip past

        // Enhanced ID generation to prevent conflicts
        // Include course title hash and timestamp for uniqueness
        const courseHash = String(cls.courseTitle ?? '').replace(/[^a-zA-Z0-9]/g, '').substring(0, 8);
        const baseId = `class-${ymd(now)}-${String(hh).padStart(2, '0')}${String(mm).padStart(2, '0')}-${onlyDigits(cls?.slot)}`;
        let uniqueId = `${baseId}-${courseHash}`;

        // Handle potential ID conflicts by adding timestamp
        let counter = 0;
        while (scheduledIds.has(uniqueId)) {
          counter++;
          uniqueId = `${baseId}-${courseHash}-${counter}`;
          if (counter > 10) {
            // Fallback to timestamp-based ID
            uniqueId = `${baseId}-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
            break;
          }
        }

        scheduledIds.add(uniqueId);

        const trigger: TimestampTrigger = {type: TriggerType.TIMESTAMP, timestamp: ts, alarmManager: {allowWhileIdle: true}};
        await notifee.createTriggerNotification({
          id: uniqueId,
          title: `Upcoming: ${String(cls.courseTitle ?? 'Class')}`,
          body: `${String(cls.time ?? '')}${cls.courseRoomNo ? ` • Room ${String(cls.courseRoomNo)}` : ''}`,
          android: {channelId: ANDROID_CHANNEL_ID, smallIcon: 'ic_launcher', pressAction: {id: 'default'}, timestamp: ts, showTimestamp: true},
          ios: {},
          data: {
            type: 'class',
            slot: cls.slot ?? '',
            courseTitle: cls.courseTitle ?? '',
            scheduledAt: Date.now(),
          },
        }, trigger);
        scheduledCount++;
      }

      console.log(`[Notifications] Scheduled ${scheduledCount} class notifications for today`);
      break; // Success, exit retry loop

    } catch (error) {
      console.error('[Notifications] Failed to schedule class triggers:', error);
      if (retryCount < maxRetries - 1) {
        retryCount++;
        console.log(`[Notifications] Retrying class trigger scheduling (${retryCount}/${maxRetries})`);
        await new Promise(resolve => setTimeout(resolve, 1000 * retryCount)); // Exponential backoff
      } else {
        console.error('[Notifications] Max retries reached for class trigger scheduling');
        // Store failure state for later retry
        await AsyncStorage.setItem('classTriggerFailed', Date.now().toString());
        // Schedule a retry after 5 minutes
        setTimeout(() => {
          console.log('[Notifications] Scheduling delayed retry for class triggers');
          scheduleClassTriggers().catch(error => {
            console.warn('[Notifications] Delayed retry failed:', error);
          });
        }, 5 * 60 * 1000); // 5 minutes
      }
    }
  }

  releaseSchedulingLock(lockKey);
}

let isBackgroundFetchConfigured = false;
let configurationInProgress = false;

// Check for failed class trigger scheduling and retry
export async function retryFailedClassTriggers(): Promise<void> {
  try {
    const failedTimestamp = await AsyncStorage.getItem('classTriggerFailed');
    if (failedTimestamp) {
      const failedTime = parseInt(failedTimestamp, 10);
      const timeSinceFailure = Date.now() - failedTime;
      
      // Only retry if it's been at least 2 minutes since the failure
      if (timeSinceFailure > 2 * 60 * 1000) {
        console.log('[Notifications] Retrying previously failed class trigger scheduling');
        // Reset retry attempts before retrying
        retryAttempts.delete('schedule-class');
        await scheduleClassTriggers();
        // Clear the failure flag
        await AsyncStorage.removeItem('classTriggerFailed');
      }
    }
  } catch (error) {
    console.warn('[Notifications] Failed to retry class triggers:', error);
  }
}

// Cleanup function to reset retry attempts periodically
export function cleanupRetryAttempts(): void {
  const now = Date.now();
  const cleanupInterval = 5 * 60 * 1000; // 5 minutes
  
  // Reset retry attempts every 5 minutes to prevent accumulation
  setInterval(() => {
    console.log('[Notifications] Cleaning up retry attempts');
    retryAttempts.clear();
  }, cleanupInterval);
}

/**
 * Configure attendance background notifications using ConsolidatedAttendanceService
 */
async function configureAttendanceBackgroundNotifications(): Promise<void> {
  try {
    console.log('[Notifications] Configuring attendance background notifications...');
    
    // Import ConsolidatedAttendanceService to avoid circular dependencies
    const ConsolidatedAttendanceService = require('../services/ConsolidatedAttendanceService').default;
    
    // Get the service instance and configure background fetch
    const service = await ConsolidatedAttendanceService.getInstance();
    await service.configureBackgroundFetch();
    
    console.log('[Notifications] Attendance background notifications configured successfully');
  } catch (error) {
    console.error('[Notifications] Failed to configure attendance background notifications:', error);
    throw error;
  }
}

// Handle offline retry logic
async function handleOfflineRetries(): Promise<void> {
  try {
    const [classNeedsRetry, dayOrderNeedsRetry] = await Promise.all([
      AsyncStorage.getItem('classTriggerNeedsRetry'),
      AsyncStorage.getItem('dayOrderTriggerNeedsRetry'),
    ]);

    if (classNeedsRetry === 'true' || dayOrderNeedsRetry === 'true') {
      console.log('[Notifications] Offline mode: Scheduling retry for when network is available');
      // Store timestamp for next retry attempt
      await AsyncStorage.setItem('nextRetryAttempt', (Date.now() + 300000).toString()); // 5 minutes
    }
  } catch (error) {
    console.warn('[Notifications] Failed to handle offline retries:', error);
  }
}

// Retry failed scheduling operations when network is available
async function retryFailedScheduling(classEnabled: boolean): Promise<void> {
  try {
    const [classFailed, dayOrderFailed, classNeedsRetry, dayOrderNeedsRetry] = await Promise.all([
      AsyncStorage.getItem('classTriggerFailed'),
      AsyncStorage.getItem('dayOrderTriggerFailed'),
      AsyncStorage.getItem('classTriggerNeedsRetry'),
      AsyncStorage.getItem('dayOrderTriggerNeedsRetry'),
    ]);

    const now = Date.now();
    const retryThreshold = 3600000; // 1 hour

    // Retry class triggers if they failed recently or need retry due to offline
    if (classEnabled && (classNeedsRetry === 'true' ||
        (classFailed && (now - parseInt(classFailed)) < retryThreshold))) {
      console.log('[Notifications] Retrying failed class trigger scheduling');
      try {
        await scheduleClassTriggers();
        // Clear retry flags on success
        await Promise.all([
          AsyncStorage.removeItem('classTriggerFailed'),
          AsyncStorage.removeItem('classTriggerNeedsRetry'),
        ]);
      } catch (error) {
        console.warn('[Notifications] Retry of class trigger scheduling failed:', error);
      }
    }

    // Retry day order triggers if they failed recently or need retry due to offline
    if (dayOrderNeedsRetry === 'true' ||
        (dayOrderFailed && (now - parseInt(dayOrderFailed)) < retryThreshold)) {
      console.log('[Notifications] Retrying failed day order trigger scheduling');
      try {
        await scheduleDayOrderTrigger();
        // Clear retry flags on success
        await Promise.all([
          AsyncStorage.removeItem('dayOrderTriggerFailed'),
          AsyncStorage.removeItem('dayOrderTriggerNeedsRetry'),
        ]);
      } catch (error) {
        console.warn('[Notifications] Retry of day order trigger scheduling failed:', error);
      }
    }
  } catch (error) {
    console.warn('[Notifications] Failed to retry failed scheduling operations:', error);
  }
}

// Legacy function removed - will be reimplemented


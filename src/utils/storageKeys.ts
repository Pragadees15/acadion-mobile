/**
 * Centralized storage keys configuration to ensure consistency across the app
 * This prevents synchronization issues between different systems
 */

export const STORAGE_KEYS = {
  // Authentication
  cookies: 'academia.cookies',
  lastLoginAt: 'notif:lastLoginAt',
  queryCache: 'rq-cache',
  
  // Notifications
  lastHolidayNotified: 'notif:lastHolidayNotified',
  lastDayOrderNotified: 'notif:lastDayOrderNotified',
  classSentPrefix: 'notif:class:sent:', // + ymd-YYYY-MM-DD-:HHMM
  
  // Attendance - Unified keys for both InstantAttendanceService and notifications
  attendanceSnapshot: 'attendance.snapshot.unified.v3', // Main snapshot for both systems
  attendanceScreenSnapshot: 'attendance.snapshot.screen.v2', // Screen-specific snapshot
  attendancePendingChanges: 'attendance.pendingChanges.v1', // Pending changes for manual refresh detection
  lastAttendanceSync: 'attendance.lastSync',
  notificationQueue: 'attendance.notificationQueue',
  
  // Synchronization and duplicate prevention
  attendanceProcessingLock: 'attendance.processing.lock', // Prevents concurrent processing
  lastNotificationTimestamp: 'attendance.lastNotification.timestamp', // Timestamp-based deduplication
  notificationDedupeWindow: 'attendance.notification.dedupeWindow', // Configurable dedupe window (default: 30 seconds)
  
  // Notification Settings
  notifEnabled: 'notif.enabled',
  notifClassEnabled: 'notif.class.enabled',
  notifDayOrderEnabled: 'notif.dayorder.enabled',
  notifAttendanceEnabled: 'notif.attendance.enabled',
  notifOffsetMin: 'notif.offsetMin',
  notifDayorderTime: 'notif.dayorderTime',
  notifAttendanceInterval: 'notif.attendance.interval', // Attendance check interval in minutes
  
  // Attendance Settings
  attPerCourse: 'notif.attendance.perCourse',
  attShowDeltas: 'attendance.deltas.enabled',
} as const;

/**
 * Legacy storage keys for migration purposes
 */
export const LEGACY_STORAGE_KEYS = {
  attendanceSnapshotLegacy: 'notif:attendance:lastSnapshot',
  attendanceSnapshotV2Legacy: 'notif:attendance:lastSnapshot:v2',
  attendanceSnapshotInstant: 'attendance.snapshot.instant.v2',
  attendanceScreenV1: 'attendance.snapshot.v1',
} as const;

/**
 * Error types for better error handling
 */
export enum AttendanceErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  API_ERROR = 'API_ERROR',
  STORAGE_ERROR = 'STORAGE_ERROR',
  PARSE_ERROR = 'PARSE_ERROR',
  SYNC_ERROR = 'SYNC_ERROR',
}

/**
 * Attendance error interface for consistent error handling
 */
export interface AttendanceError {
  type: AttendanceErrorType;
  message: string;
  originalError?: Error;
  timestamp: number;
  context?: string;
}

/**
 * Create a standardized attendance error
 */
export function createAttendanceError(
  type: AttendanceErrorType,
  message: string,
  originalError?: Error,
  context?: string
): AttendanceError {
  return {
    type,
    message,
    originalError,
    timestamp: Date.now(),
    context,
  };
}
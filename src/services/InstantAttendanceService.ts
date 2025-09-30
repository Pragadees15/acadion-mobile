import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform} from 'react-native';
import {queryClient} from '../state/query/QueryProvider';
import {AcademiaApi} from '../api/client';
import {
  STORAGE_KEYS,
  LEGACY_STORAGE_KEYS,
  AttendanceErrorType,
  createAttendanceError,
  type AttendanceError,
} from '../utils/storageKeys';
import {
  parseAttendanceRow,
  hasSignificantAttendanceChange,
  validateAttendanceData,
} from '../utils/attendanceParsing';
import AttendanceNotificationService from './AttendanceNotificationService';


/**
 * @deprecated This service is deprecated. Use ConsolidatedAttendanceService instead.
 * 
 * This service will be removed in the next major version.
 * Please migrate to ConsolidatedAttendanceService for better reliability and features.
 * 
 * Migration guide:
 * 1. Replace InstantAttendanceService.getInstance() with ConsolidatedAttendanceService.getInstance()
 * 2. Update method calls to match ConsolidatedAttendanceService API
 * 3. Remove this import and update your code
 * 
 * Enhanced attendance snapshot with detailed change tracking
 * 
 * MIGRATION: Replace with ConsolidatedAttendanceService for better race condition
 * protection and unified notification handling.
 */
export type AttendanceChange = {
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
};

// AttendanceNotificationPayload removed - handled by background system

// Storage keys are now imported from utils/storageKeys.ts for consistency

class InstantAttendanceService {
  private static instance: InstantAttendanceService;
  private static initializationPromise: Promise<InstantAttendanceService> | null = null;
  private isInitialized = false;
  
  // Periodic sync configuration removed - using background notifications only

  // Singleton with proper thread safety
  static async getInstance(): Promise<InstantAttendanceService> {
    if (!InstantAttendanceService.instance) {
      if (!InstantAttendanceService.initializationPromise) {
        InstantAttendanceService.initializationPromise = new InstantAttendanceService().initialize();
      }
      InstantAttendanceService.instance = await InstantAttendanceService.initializationPromise;
    }
    return InstantAttendanceService.instance;
  }

  async initialize(): Promise<InstantAttendanceService> {
    if (this.isInitialized) {
      return this;
    }

    try {
      console.log('[InstantAttendance] Initializing service...');
      
      // Initialize the new attendance notification service
      const notificationService = await AttendanceNotificationService.getInstance();

      this.isInitialized = true;
      console.log('[InstantAttendance] Service initialized successfully with new notification system');
      return this;
    } catch (error) {
      console.error('[InstantAttendance] Failed to initialize:', error);
      // Still mark as initialized to prevent retry loops
      this.isInitialized = true;
      return this;
    }
  }

  // Notification setup removed - will be reimplemented

  // FCM registration removed - using background notifications only

  // FCM notification handling removed - using background notifications only

  async updateLocalAttendanceData(): Promise<void> {
    try {
      const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
      if (!cookies) return;

      // Fetch fresh attendance data
      const data = await AcademiaApi.getAttendance(cookies);
      if (!(data as any)?.error) {
        // Update React Query cache directly
        queryClient.setQueryData(['attendance', cookies], (data as any).attendance);

        await AsyncStorage.setItem(STORAGE_KEYS.lastAttendanceSync, Date.now().toString());
        console.log('[InstantAttendance] Local attendance data updated');
      }
    } catch (error) {
      console.error('[InstantAttendance] Failed to update local data:', error);
    }
  }

  async detectAttendanceChanges(forceRefresh: boolean = false): Promise<AttendanceChange[]> {
    try {
        const cookies = await AsyncStorage.getItem(STORAGE_KEYS.cookies);
        if (!cookies) {
          throw createAttendanceError(
            AttendanceErrorType.STORAGE_ERROR,
            'No authentication cookies found',
            undefined,
            'detectAttendanceChanges'
          );
        }

      // Get current attendance data with forceRefresh support
      const currentData = await AcademiaApi.getAttendance(cookies, forceRefresh);
      if ((currentData as any)?.error) {
        throw createAttendanceError(
          AttendanceErrorType.API_ERROR,
          'Failed to fetch attendance data from API',
          undefined,
          'detectAttendanceChanges'
        );
      }

      const currentRows = (currentData as any).attendance || [];

      // Get previous snapshot with migration support
      const previousSnapshot = await this.getMigratedSnapshot();

      const changes: AttendanceChange[] = [];

      for (const row of currentRows) {
        const courseCode = String(row.courseCode || '').trim();
        const courseSlot = String(row.courseSlot || '').trim();
        // Normalize the slot to match AttendanceScreen logic
        const normalizedSlot = courseSlot.toUpperCase() === 'LAB' ? 'LAB' : 'THEORY';
        const key = `${courseCode}::${normalizedSlot}`;

        const parsedRow = parseAttendanceRow(row);
        const newState = {
          conducted: parsedRow.conducted,
          absent: parsedRow.absent,
          percent: parsedRow.percent,
        };
        
        // Validate the parsed data
        const validation = validateAttendanceData(newState);
        if (!validation.isValid) {
          console.warn(`[InstantAttendance] Invalid attendance data for ${parsedRow.courseCode}:`, validation.issues);
        }

        const previousState = previousSnapshot[key] || {
          conducted: 0,
          absent: 0,
          percent: 0,
        };

        // Check if there's a meaningful change
        if (hasSignificantAttendanceChange(previousState, newState)) {
          const percentageChange = newState.percent - previousState.percent;
          const classesChanged = newState.conducted - previousState.conducted;

          // Determine direction when percentage is unchanged, e.g., 12/12 -> 13/13
          const prevAttended = Math.max((previousState.conducted || 0) - (previousState.absent || 0), 0);
          const newAttended = Math.max((newState.conducted || 0) - (newState.absent || 0), 0);
          const attendedDelta = newAttended - prevAttended;
          const absentDelta = (newState.absent || 0) - (previousState.absent || 0);

          let changeType: 'increased' | 'decreased' | 'unchanged';
          if (percentageChange > 0) {
            changeType = 'increased';
          } else if (percentageChange < 0) {
            changeType = 'decreased';
          } else if (attendedDelta > absentDelta) {
            // More attended added than absences (e.g., +1 attended, +0 absent)
            changeType = 'increased';
          } else if (absentDelta > attendedDelta) {
            // More absences added than attended (e.g., +0 attended, +1 absent)
            changeType = 'decreased';
          } else {
            changeType = 'unchanged';
          }

          changes.push({
            courseCode,
            courseTitle: String(row.courseTitle || ''),
            courseSlot: normalizedSlot, // Use normalized slot
            previousState,
            newState,
            changeType,
            classesChanged,
            percentageChange,
            timestamp: Date.now(),
          });
        }

        // Update snapshot
        previousSnapshot[key] = newState;
      }

        // Save updated snapshot
        try {
          await AsyncStorage.setItem(STORAGE_KEYS.attendanceSnapshot, JSON.stringify(previousSnapshot));
        } catch (error) {
          throw createAttendanceError(
            AttendanceErrorType.STORAGE_ERROR,
            'Failed to save attendance snapshot',
            error as Error,
            'detectAttendanceChanges'
          );
        }

        return changes;
    } catch (error) {
      console.error('[InstantAttendance] Failed to detect attendance changes:', error);
      
      if (error instanceof Error && 'type' in error) {
        // Re-throw AttendanceError as-is
        throw error;
      }
      // Wrap unknown errors
      throw createAttendanceError(
        AttendanceErrorType.SYNC_ERROR,
        'Unexpected error during attendance change detection',
        error as Error,
        'detectAttendanceChanges'
      );
    }
  }

  /**
   * Migrate from legacy storage keys to unified storage
   */
  private async getMigratedSnapshot(): Promise<Record<string, any>> {
    try {
      // Try unified snapshot first
      const unifiedRaw = await AsyncStorage.getItem(STORAGE_KEYS.attendanceSnapshot);
      if (unifiedRaw) {
        return JSON.parse(unifiedRaw);
      }

      // Try legacy keys in order of preference
      const legacyKeys = [
        LEGACY_STORAGE_KEYS.attendanceSnapshotInstant,
        LEGACY_STORAGE_KEYS.attendanceSnapshotV2Legacy,
        LEGACY_STORAGE_KEYS.attendanceScreenV1,
        LEGACY_STORAGE_KEYS.attendanceSnapshotLegacy,
      ];

      for (const key of legacyKeys) {
        const legacyRaw = await AsyncStorage.getItem(key);
        if (legacyRaw) {
          try {
            const legacyData = JSON.parse(legacyRaw);
            // Migrate to unified format
            await AsyncStorage.setItem(STORAGE_KEYS.attendanceSnapshot, legacyRaw);
            // Clean up legacy key
            await AsyncStorage.removeItem(key);
            console.log(`[InstantAttendance] Migrated from legacy key: ${key}`);
            return legacyData;
          } catch (parseError) {
            console.warn(`[InstantAttendance] Failed to parse legacy snapshot from ${key}:`, parseError);
            continue;
          }
        }
      }

      return {};
    } catch (error) {
      throw createAttendanceError(
        AttendanceErrorType.STORAGE_ERROR,
        'Failed to retrieve attendance snapshot',
        error as Error,
        'getMigratedSnapshot'
      );
    }
  }


  async updateAttendanceSnapshot(changes: AttendanceChange[]): Promise<void> {
    try {
      const snapshotRaw = await AsyncStorage.getItem(STORAGE_KEYS.attendanceSnapshot);
      const snapshot = snapshotRaw ? JSON.parse(snapshotRaw) : {};

      for (const change of changes) {
        const key = `${change.courseCode}::${change.courseSlot}`;
        snapshot[key] = change.newState;
      }

      await AsyncStorage.setItem(STORAGE_KEYS.attendanceSnapshot, JSON.stringify(snapshot));
    } catch (error) {
      console.error('[InstantAttendance] Failed to update snapshot:', error);
    }
  }

  // Notification display methods removed - handled by background system only

  // Periodic sync methods removed - using background notifications only

  async cleanup(): Promise<void> {
    this.isInitialized = false;
  }

  // Method to manually trigger attendance check (useful for pull-to-refresh)
  async forceAttendanceCheck(forceRefresh: boolean = true, invalidateCache: boolean = true): Promise<{changes: AttendanceChange[]; error?: AttendanceError}> {
    try {
      const changes = await this.detectAttendanceChanges(forceRefresh);
      if (changes.length > 0) {
        // Only invalidate cache when explicitly requested (manual refresh)
        if (invalidateCache) {
          queryClient.invalidateQueries({queryKey: ['attendance']});
        }
      }
      return {changes};
    } catch (error) {
      const attendanceError = createAttendanceError(
        AttendanceErrorType.SYNC_ERROR,
        'Failed to check attendance changes',
        error as Error,
        'forceAttendanceCheck'
      );
      
      console.error('[InstantAttendance] Force check failed:', attendanceError);
      return {changes: [], error: attendanceError};
    }
  }

  // Method to check for attendance changes and send notifications
  async checkForNotifications(forceCheck: boolean = false): Promise<AttendanceChange[]> {
    try {
      const notificationService = await AttendanceNotificationService.getInstance();
      return await notificationService.checkForChanges(forceCheck);
    } catch (error) {
      console.error('[InstantAttendance] Failed to check for notifications:', error);
      return [];
    }
  }


}

export default InstantAttendanceService;

import {useEffect, useState, useCallback, useRef} from 'react';
import {useQueryClient} from '@tanstack/react-query';
import notifee, {EventType} from '@notifee/react-native';
import ConsolidatedAttendanceService, {AttendanceChange} from '../services/ConsolidatedAttendanceService';
import {useAuth} from '../state/auth/AuthContext';
import {type AttendanceError} from '../utils/storageKeys';

export type AttendanceNotification = {
  id: string;
  title: string;
  body: string;
  changes: AttendanceChange[];
  timestamp: number;
  read: boolean;
};

/**
 * @deprecated This hook is deprecated. Use useUnifiedAttendance instead.
 * 
 * This hook will be removed in the next major version.
 * Please migrate to useUnifiedAttendance for better functionality.
 * 
 * Migration guide:
 * 1. Replace useInstantAttendance() with useUnifiedAttendance()
 * 2. Update method calls to match useUnifiedAttendance API
 * 3. Remove this import and update your code
 */
export function useInstantAttendance() {
  console.warn('[DEPRECATED] useInstantAttendance is deprecated. Use useUnifiedAttendance instead.');
  
  const {cookies} = useAuth();
  const queryClient = useQueryClient();
  const [recentChanges, setRecentChanges] = useState<AttendanceChange[]>([]);
  const [notifications, setNotifications] = useState<AttendanceNotification[]>([]);
  const [isServiceReady, setIsServiceReady] = useState(false);
  const [attendanceService, setAttendanceService] = useState<ConsolidatedAttendanceService | null>(null);
  
  // Use refs to prevent race conditions
  const initializationRef = useRef<Promise<void> | null>(null);
  const isMountedRef = useRef(true);

  // Initialize service with race condition protection
  useEffect(() => {
    const initializeService = async () => {
      if (initializationRef.current) {
        return initializationRef.current;
      }

      initializationRef.current = (async () => {
        if (cookies && !isServiceReady && isMountedRef.current) {
          try {
            const service = await ConsolidatedAttendanceService.getInstance();
            if (isMountedRef.current) {
              setAttendanceService(service);
              setIsServiceReady(true);
              console.log('[useInstantAttendance] Service initialized');
            }
          } catch (error) {
            if (isMountedRef.current) {
              console.error('[useInstantAttendance] Failed to initialize service:', error);
            }
          }
        }
      })();

      return initializationRef.current;
    };

    initializeService();

    return () => {
      isMountedRef.current = false;
    };
  }, [cookies, isServiceReady]);

  // Handle notification interactions
  useEffect(() => {
    const unsubscribe = notifee.onForegroundEvent(({type, detail}) => {
      if (type === EventType.PRESS && detail.notification?.data?.type === 'attendance_update') {
        console.log('[useInstantAttendance] Notification pressed:', detail.notification.data);

        // Navigate to attendance screen or show details
        handleNotificationPress(detail.notification.data);
      }
    });

    return unsubscribe;
  }, []);

  const handleNotificationPress = useCallback((data: any) => {
    try {
      if (data.changes) {
        const changes = JSON.parse(data.changes) as AttendanceChange[];
        setRecentChanges(prev => {
          // Use a more robust deduplication strategy
          const existingKeys = new Set(prev.map(c => `${c.courseCode}::${c.courseSlot}::${c.timestamp}`));
          const newChanges = changes.filter(change => {
            const key = `${change.courseCode}::${change.courseSlot}::${change.timestamp}`;
            return !existingKeys.has(key);
          });
          return [...prev, ...newChanges].slice(-10); // Keep last 10 changes
        });
      }

      // Mark notification as read
      markNotificationAsRead(data.courseCode);
    } catch (error) {
      console.error('[useInstantAttendance] Error handling notification press:', error);
    }
  }, []);

  const markNotificationAsRead = useCallback((courseCode: string) => {
    setNotifications(prev =>
      prev.map(notif =>
        notif.changes.some(change => change.courseCode === courseCode)
          ? {...notif, read: true}
          : notif
      )
    );
  }, []);

  // Force check for attendance changes (useful for pull-to-refresh)
  const forceAttendanceCheck = useCallback(async (forceRefresh: boolean = true): Promise<{changes: AttendanceChange[]; error?: any}> => {
    try {
      if (!isServiceReady || !attendanceService) return {changes: []};

      const changes = await attendanceService.forceAttendanceCheck();
      if (changes.length > 0) {
        setRecentChanges(prev => {
          // Use robust deduplication
          const existingKeys = new Set(prev.map(c => `${c.courseCode}::${c.courseSlot}::${c.timestamp}`));
          const newChanges = changes.filter(change => {
            const key = `${change.courseCode}::${change.courseSlot}::${change.timestamp}`;
            return !existingKeys.has(key);
          });
          return [...prev, ...newChanges].slice(-10);
        });
      }

      return {changes};
    } catch (error) {
      console.error('[useInstantAttendance] Failed to force check:', error);
      return {changes: [], error};
    }
  }, [isServiceReady, attendanceService]);

  // Get recent attendance changes for a specific course
  const getChangesForCourse = useCallback((courseCode: string, courseSlot?: string): AttendanceChange[] => {
    return recentChanges.filter(change => {
      const codeMatch = change.courseCode === courseCode;
      if (!codeMatch) return false;
      
      // If courseSlot is provided, also match the slot
      if (courseSlot !== undefined) {
        // Normalize the slot comparison (LAB vs THEORY)
        const changeSlot = String(change.courseSlot || '').trim().toUpperCase();
        const targetSlot = String(courseSlot || '').trim().toUpperCase();
        
        // Handle LAB vs THEORY normalization
        const normalizedChangeSlot = changeSlot === 'LAB' ? 'LAB' : 'THEORY';
        const normalizedTargetSlot = targetSlot === 'LAB' ? 'LAB' : 'THEORY';
        
        return normalizedChangeSlot === normalizedTargetSlot;
      }
      
      return true;
    });
  }, [recentChanges]);

  // Get attendance trend for a course (improvement/decline)
  const getCourseTrend = useCallback((courseCode: string): 'improving' | 'declining' | 'stable' => {
    const courseChanges = getChangesForCourse(courseCode);
    if (courseChanges.length === 0) return 'stable';

    const recentChange = courseChanges[courseChanges.length - 1];
    if (recentChange.percentageChange > 0.5) return 'improving';
    if (recentChange.percentageChange < -0.5) return 'declining';
    return 'stable';
  }, [getChangesForCourse]);

  // Clear old notifications and changes
  const clearOldData = useCallback(() => {
    const cutoffTime = Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 days
    setRecentChanges(prev => prev.filter(change => change.timestamp > cutoffTime));
    setNotifications(prev => prev.filter(notif => notif.timestamp > cutoffTime));
  }, []);

  // Cleanup on unmount and periodic cleanup
  useEffect(() => {
    // Periodic cleanup of old changes to prevent memory buildup
    const cleanupInterval = setInterval(() => {
      const cutoffTime = Date.now() - (24 * 60 * 60 * 1000); // 24 hours
      setRecentChanges(prev => prev.filter(change => change.timestamp > cutoffTime));
      setNotifications(prev => prev.filter(notif => notif.timestamp > cutoffTime));
    }, 60 * 60 * 1000); // Run cleanup every hour

    return () => {
      clearInterval(cleanupInterval);
      isMountedRef.current = false;
    };
  }, []);

  return {
    // State
    recentChanges,
    notifications,
    isServiceReady,

    // Actions
    forceAttendanceCheck,
    markNotificationAsRead,
    clearOldData,

    // Utilities
    getChangesForCourse,
    getCourseTrend,
  };
}

// Hook specifically for attendance screen to show real-time updates
export function useAttendanceScreenUpdates() {
  const [lastUpdateTime, setLastUpdateTime] = useState<number | null>(null);
  const [recentChanges, setRecentChanges] = useState<AttendanceChange[]>([]);
  const [hasRecentUpdates, setHasRecentUpdates] = useState(false);

  // Safe fallback functions that won't crash
  const getChangesForCourse = useCallback((courseCode: string, courseSlot?: string): AttendanceChange[] => {
    try {
      return recentChanges.filter(change => {
        const codeMatch = change.courseCode === courseCode;
        if (!codeMatch) return false;
        
        // If courseSlot is provided, also match the slot
        if (courseSlot !== undefined) {
          // Normalize the slot comparison (LAB vs THEORY)
          const changeSlot = String(change.courseSlot || '').trim().toUpperCase();
          const targetSlot = String(courseSlot || '').trim().toUpperCase();
          
          // Handle LAB vs THEORY normalization
          const normalizedChangeSlot = changeSlot === 'LAB' ? 'LAB' : 'THEORY';
          const normalizedTargetSlot = targetSlot === 'LAB' ? 'LAB' : 'THEORY';
          
          return normalizedChangeSlot === normalizedTargetSlot;
        }
        
        return true;
      });
    } catch (error) {
      console.error('[useAttendanceScreenUpdates] getChangesForCourse failed:', error);
      return [];
    }
  }, [recentChanges]);

  const forceAttendanceCheck = useCallback(async (forceRefresh: boolean = true): Promise<{changes: AttendanceChange[]; error?: AttendanceError}> => {
    try {
      // Try to get the service, but don't crash if it fails
      const service = await ConsolidatedAttendanceService.getInstance();
      if (service) {
        const changes = await service.forceAttendanceCheck();
        if (changes.length > 0) {
          setRecentChanges(prev => [...prev, ...changes].slice(-10));
          setLastUpdateTime(Date.now());
          setHasRecentUpdates(true);
        }
        return {changes};
      }
      return {changes: []};
    } catch (error) {
      console.error('[useAttendanceScreenUpdates] forceAttendanceCheck failed:', error);
      return {
        changes: [],
        error: {
          type: 'SYNC_ERROR' as any,
          message: 'Failed to initialize attendance service',
          timestamp: Date.now(),
        }
      };
    }
  }, []);

  // Update hasRecentUpdates based on recent changes
  useEffect(() => {
    const cutoffTime = Date.now() - 5 * 60 * 1000; // Last 5 minutes
    const hasRecent = recentChanges.some(change => change.timestamp > cutoffTime);
    setHasRecentUpdates(hasRecent);
  }, [recentChanges]);

  return {
    hasRecentUpdates,
    lastUpdateTime,
    recentChanges,
    getChangesForCourse,
    forceAttendanceCheck,
  };
}

// Hook for dashboard to show attendance highlights
export function useAttendanceDashboard() {
  const {recentChanges, getCourseTrend} = useInstantAttendance();

  const significantChanges = recentChanges.filter(
    change => Math.abs(change.percentageChange) > 1.0 // Changes > 1%
  );

  const coursesImproving = recentChanges
    .filter(change => change.percentageChange > 0.5)
    .map(change => ({
      courseCode: change.courseCode,
      courseSlot: change.courseSlot,
      displayName: change.courseSlot === 'LAB' ? `${change.courseCode} (Lab)` : `${change.courseCode} (Theory)`
    }));

  const coursesDeclining = recentChanges
    .filter(change => change.percentageChange < -0.5)
    .map(change => ({
      courseCode: change.courseCode,
      courseSlot: change.courseSlot,
      displayName: change.courseSlot === 'LAB' ? `${change.courseCode} (Lab)` : `${change.courseCode} (Theory)`
    }));

  return {
    significantChanges: significantChanges.slice(-5), // Last 5 significant changes
    coursesImproving: [...new Set(coursesImproving.map(c => c.displayName))], // Unique courses with component info
    coursesDeclining: [...new Set(coursesDeclining.map(c => c.displayName))], // Unique courses with component info
    getCourseTrend,
  };
}

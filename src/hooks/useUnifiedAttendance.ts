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

export interface NotificationStatus {
  isInitialized: boolean;
  settings: {
    enabled: boolean;
    attendanceEnabled: boolean;
    perCourse: boolean;
    checkInterval: number;
  };
  hasSnapshot: boolean;
  activeRequests: number;
}

/**
 * Unified hook for attendance notifications and instant updates
 * 
 * This hook consolidates all attendance-related functionality into a single,
 * race-condition-free interface that replaces multiple separate hooks.
 */
export function useUnifiedAttendance() {
  const {cookies} = useAuth();
  const queryClient = useQueryClient();
  const [recentChanges, setRecentChanges] = useState<AttendanceChange[]>([]);
  const [notifications, setNotifications] = useState<AttendanceNotification[]>([]);
  const [isServiceReady, setIsServiceReady] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [status, setStatus] = useState<NotificationStatus | null>(null);
  const [attendanceService, setAttendanceService] = useState<ConsolidatedAttendanceService | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  
  // Manual check functionality (consolidated from useManualAttendanceCheck)
  const [isManualChecking, setIsManualChecking] = useState(false);
  const [lastManualCheckTime, setLastManualCheckTime] = useState<number | null>(null);
  const [lastManualError, setLastManualError] = useState<string | null>(null);
  
  // Notification-triggered changes for UI display
  const [notificationTriggeredChanges, setNotificationTriggeredChanges] = useState<AttendanceChange[]>([]);
  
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
              console.log('[useUnifiedAttendance] Service initialized');
            }
          } catch (error) {
            if (isMountedRef.current) {
              console.error('[useUnifiedAttendance] Failed to initialize service:', error);
              setLastError(error instanceof Error ? error.message : 'Unknown error');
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
        console.log('[useUnifiedAttendance] Notification pressed:', detail.notification.data);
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
        
        // Set notification-triggered changes for UI display
        setNotificationTriggeredChanges(changes);
      }

      // Mark notification as read
      markNotificationAsRead(data.courseCode);
    } catch (error) {
      console.error('[useUnifiedAttendance] Error handling notification press:', error);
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

  // Check for attendance changes
  const checkForChanges = useCallback(async (forceCheck: boolean = false): Promise<AttendanceChange[]> => {
    if (!isServiceReady || !attendanceService) {
      console.warn('[useUnifiedAttendance] Service not initialized');
      return [];
    }

    setIsChecking(true);
    setLastError(null);
    
    try {
      const changes = await attendanceService.checkForChanges(forceCheck);
      if (changes.length > 0) {
        setRecentChanges(prev => {
          // Use robust deduplication
          const existingKeys = new Set(prev.map(c => `${c.courseCode}::${c.courseSlot}::${c.timestamp}`));
          const newChanges = changes.filter(change => {
            const key = `${change.courseCode}::${change.courseSlot}::${change.timestamp}`;
            return !existingKeys.has(key);
          });
          return [...prev, ...newChanges].slice(-20); // Keep last 20 changes
        });
      }
      return changes;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setLastError(errorMessage);
      console.error('[useUnifiedAttendance] Failed to check for changes:', error);
      return [];
    } finally {
      setIsChecking(false);
    }
  }, [isServiceReady, attendanceService]);

  // Force check for attendance changes (useful for pull-to-refresh)
  const forceAttendanceCheck = useCallback(async (forceRefresh: boolean = true): Promise<{changes: AttendanceChange[]; error?: any}> => {
    try {
      if (!isServiceReady || !attendanceService) return {changes: []};

      const changes = await attendanceService.forceAttendanceCheck();
      if (changes.length > 0) {
        setRecentChanges(prev => {
          const existingKeys = new Set(prev.map(c => `${c.courseCode}::${c.courseSlot}::${c.timestamp}`));
          const newChanges = changes.filter(change => {
            const key = `${change.courseCode}::${change.courseSlot}::${change.timestamp}`;
            return !existingKeys.has(key);
          });
          return [...prev, ...newChanges].slice(-20);
        });
      }

      return {changes};
    } catch (error) {
      console.error('[useUnifiedAttendance] Failed to force check:', error);
      return {changes: [], error};
    }
  }, [isServiceReady, attendanceService]);

  // Manual check functionality (consolidated from useManualAttendanceCheck)
  const manualCheckForChanges = useCallback(async (forceCheck: boolean = true): Promise<AttendanceChange[]> => {
    if (!isServiceReady || !attendanceService) {
      setLastManualError('Service not initialized');
      return [];
    }

    setIsManualChecking(true);
    setLastManualError(null);
    
    try {
      const changes = await attendanceService.checkForChanges(forceCheck);
      setLastManualCheckTime(Date.now());
      
      if (changes.length > 0) {
        setRecentChanges(prev => {
          // Use robust deduplication
          const existingKeys = new Set(prev.map(c => `${c.courseCode}::${c.courseSlot}::${c.timestamp}`));
          const newChanges = changes.filter(change => {
            const key = `${change.courseCode}::${change.courseSlot}::${change.timestamp}`;
            return !existingKeys.has(key);
          });
          return [...prev, ...newChanges].slice(-20); // Keep last 20 changes
        });
      }
      
      return changes;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setLastManualError(errorMessage);
      console.error('[useUnifiedAttendance] Manual check failed:', error);
      return [];
    } finally {
      setIsManualChecking(false);
    }
  }, [isServiceReady, attendanceService]);

  // Get service status
  const getStatus = useCallback(async (): Promise<NotificationStatus | null> => {
    if (!isServiceReady || !attendanceService) {
      return null;
    }

    try {
      const serviceStatus = await attendanceService.getStatus();
      setStatus(serviceStatus);
      return serviceStatus;
    } catch (error) {
      console.error('[useUnifiedAttendance] Failed to get status:', error);
      return null;
    }
  }, [isServiceReady, attendanceService]);

  // Get changes for a specific course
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

  // Clear all data
  const clearData = useCallback(async (): Promise<void> => {
    if (!isServiceReady || !attendanceService) {
      return;
    }

    try {
      await attendanceService.clearData();
      setRecentChanges([]);
      setNotifications([]);
      console.log('[useUnifiedAttendance] Data cleared');
    } catch (error) {
      console.error('[useUnifiedAttendance] Failed to clear data:', error);
    }
  }, [isServiceReady, attendanceService]);

  // Register background task
  const registerBackgroundTask = useCallback(async (): Promise<void> => {
    if (!isServiceReady || !attendanceService) {
      return;
    }

    try {
      await attendanceService.registerBackgroundTask();
      console.log('[useUnifiedAttendance] Background task registered');
    } catch (error) {
      console.error('[useUnifiedAttendance] Failed to register background task:', error);
    }
  }, [isServiceReady, attendanceService]);

  // Configure background fetch
  const configureBackgroundFetch = useCallback(async (): Promise<void> => {
    if (!isServiceReady || !attendanceService) {
      return;
    }

    try {
      await attendanceService.configureBackgroundFetch();
      console.log('[useUnifiedAttendance] Background fetch configured');
    } catch (error) {
      console.error('[useUnifiedAttendance] Failed to configure background fetch:', error);
    }
  }, [isServiceReady, attendanceService]);

  return {
    // State
    recentChanges,
    notifications,
    isServiceReady,
    isChecking,
    status,
    lastError,

    // Manual check state (consolidated from useManualAttendanceCheck)
    isManualChecking,
    lastManualCheckTime,
    lastManualError,

    // Actions
    checkForChanges,
    forceAttendanceCheck,
    manualCheckForChanges, // New manual check functionality
    getStatus,
    markNotificationAsRead,
    clearOldData,
    clearData,
    registerBackgroundTask,
    configureBackgroundFetch,

    // Utilities
    getChangesForCourse,
    getCourseTrend,
    
    // Notification-triggered UI
    notificationTriggeredChanges,
    clearNotificationTriggeredChanges: () => setNotificationTriggeredChanges([]),
    
    // Pending changes management
    clearPendingChangesAndUpdateSnapshot: async (currentRows: any[]) => {
      if (attendanceService) {
        await attendanceService.clearPendingChangesAndUpdateSnapshot(currentRows);
      }
    },
    markPendingChangesAsSeen: async () => {
      if (attendanceService) {
        await attendanceService.markPendingChangesAsSeen();
      }
    },
  };
}

/**
 * Hook specifically for attendance screen to show real-time updates
 */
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
          setRecentChanges(prev => {
            const existingKeys = new Set(prev.map(c => `${c.courseCode}::${c.courseSlot}::${c.timestamp}`));
            const newChanges = changes.filter(change => {
              const key = `${change.courseCode}::${change.courseSlot}::${change.timestamp}`;
              return !existingKeys.has(key);
            });
            return [...prev, ...newChanges].slice(-10);
          });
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

/**
 * Hook for dashboard to show attendance highlights
 */
export function useAttendanceDashboard() {
  const {recentChanges, getCourseTrend} = useUnifiedAttendance();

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

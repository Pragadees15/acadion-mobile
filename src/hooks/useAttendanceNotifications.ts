import {useEffect, useState, useCallback} from 'react';
import ConsolidatedAttendanceService, {AttendanceChange} from '../services/ConsolidatedAttendanceService';

/**
 * Hook for managing attendance notifications
 * 
 * This hook provides a simple interface to the consolidated attendance service
 * and handles initialization and state management with race condition protection.
 */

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
 * @deprecated This hook is deprecated. Use useUnifiedAttendance instead.
 * 
 * This hook will be removed in the next major version.
 * Please migrate to useUnifiedAttendance for better functionality.
 * 
 * Migration guide:
 * 1. Replace useAttendanceNotifications() with useUnifiedAttendance()
 * 2. Update method calls to match useUnifiedAttendance API
 * 3. Remove this import and update your code
 */
export function useAttendanceNotifications() {
  console.warn('[DEPRECATED] useAttendanceNotifications is deprecated. Use useUnifiedAttendance instead.');
  
  const [isInitialized, setIsInitialized] = useState(false);
  const [recentChanges, setRecentChanges] = useState<AttendanceChange[]>([]);
  const [status, setStatus] = useState<NotificationStatus | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [service, setService] = useState<ConsolidatedAttendanceService | null>(null);

  // Initialize the service with race condition protection
  useEffect(() => {
    let isMounted = true;
    
    const initializeService = async () => {
      if (!isInitialized && isMounted) {
        try {
          const consolidatedService = await ConsolidatedAttendanceService.getInstance();
          if (isMounted) {
            setService(consolidatedService);
            setIsInitialized(true);
            console.log('[useAttendanceNotifications] Service initialized');
          }
        } catch (error) {
          if (isMounted) {
            console.error('[useAttendanceNotifications] Failed to initialize service:', error);
          }
        }
      }
    };

    initializeService();

    return () => {
      isMounted = false;
    };
  }, [isInitialized]);

  // Check for attendance changes
  const checkForChanges = useCallback(async (forceCheck: boolean = false): Promise<AttendanceChange[]> => {
    if (!isInitialized || !service) {
      console.warn('[useAttendanceNotifications] Service not initialized');
      return [];
    }

    setIsChecking(true);
    try {
      const changes = await service.checkForChanges(forceCheck);
      if (changes.length > 0) {
        setRecentChanges(prev => [...prev, ...changes].slice(-20)); // Keep last 20 changes
      }
      return changes;
    } catch (error) {
      console.error('[useAttendanceNotifications] Failed to check for changes:', error);
      return [];
    } finally {
      setIsChecking(false);
    }
  }, [isInitialized, service]);

  // Get service status
  const getStatus = useCallback(async (): Promise<NotificationStatus | null> => {
    if (!isInitialized || !service) {
      return null;
    }

    try {
      const serviceStatus = await service.getStatus();
      setStatus(serviceStatus);
      return serviceStatus;
    } catch (error) {
      console.error('[useAttendanceNotifications] Failed to get status:', error);
      return null;
    }
  }, [isInitialized, service]);

  // Clear all data
  const clearData = useCallback(async (): Promise<void> => {
    if (!isInitialized || !service) {
      return;
    }

    try {
      await service.clearData();
      setRecentChanges([]);
      console.log('[useAttendanceNotifications] Data cleared');
    } catch (error) {
      console.error('[useAttendanceNotifications] Failed to clear data:', error);
    }
  }, [isInitialized, service]);

  // Get changes for a specific course
  const getChangesForCourse = useCallback((courseCode: string, courseSlot?: string): AttendanceChange[] => {
    return recentChanges.filter(change => {
      const codeMatch = change.courseCode === courseCode;
      if (!codeMatch) return false;
      
      if (courseSlot !== undefined) {
        const changeSlot = String(change.courseSlot || '').trim().toUpperCase();
        const targetSlot = String(courseSlot || '').trim().toUpperCase();
        
        const normalizedChangeSlot = changeSlot === 'LAB' ? 'LAB' : 'THEORY';
        const normalizedTargetSlot = targetSlot === 'LAB' ? 'LAB' : 'THEORY';
        
        return normalizedChangeSlot === normalizedTargetSlot;
      }
      
      return true;
    });
  }, [recentChanges]);

  // Get course trend
  const getCourseTrend = useCallback((courseCode: string): 'improving' | 'declining' | 'stable' => {
    const courseChanges = getChangesForCourse(courseCode);
    if (courseChanges.length === 0) return 'stable';

    const recentChange = courseChanges[courseChanges.length - 1];
    if (recentChange.percentageChange > 0.5) return 'improving';
    if (recentChange.percentageChange < -0.5) return 'declining';
    return 'stable';
  }, [getChangesForCourse]);

  // Clear old changes (older than 7 days)
  const clearOldChanges = useCallback(() => {
    const cutoffTime = Date.now() - (7 * 24 * 60 * 60 * 1000);
    setRecentChanges(prev => prev.filter(change => change.timestamp > cutoffTime));
  }, []);

  return {
    // State
    isInitialized,
    recentChanges,
    status,
    isChecking,

    // Actions
    checkForChanges,
    getStatus,
    clearData,
    clearOldChanges,

    // Utilities
    getChangesForCourse,
    getCourseTrend,
  };
}

/**
 * @deprecated This hook is deprecated. Use useUnifiedAttendance instead.
 * 
 * This hook will be removed in the next major version.
 * The manual check functionality has been integrated into useUnifiedAttendance.
 * 
 * Migration guide:
 * 1. Replace useManualAttendanceCheck() with useUnifiedAttendance()
 * 2. Use the manualCheckForChanges method from useUnifiedAttendance
 * 3. Remove this import and update your code
 * 
 * Hook for manual attendance checking (useful for pull-to-refresh)
 */
export function useManualAttendanceCheck() {
  console.warn('[DEPRECATED] useManualAttendanceCheck is deprecated. Use useUnifiedAttendance.manualCheckForChanges instead.');
  
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckTime, setLastCheckTime] = useState<number | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [service, setService] = useState<ConsolidatedAttendanceService | null>(null);

  // Initialize service with race condition protection
  useEffect(() => {
    let isMounted = true;
    
    const initializeService = async () => {
      try {
        const consolidatedService = await ConsolidatedAttendanceService.getInstance();
        if (isMounted) {
          setService(consolidatedService);
        }
      } catch (error) {
        if (isMounted) {
          console.error('[useManualAttendanceCheck] Failed to initialize service:', error);
        }
      }
    };
    
    initializeService();

    return () => {
      isMounted = false;
    };
  }, []);

  const checkForChanges = useCallback(async (forceCheck: boolean = true): Promise<AttendanceChange[]> => {
    if (!service) {
      setLastError('Service not initialized');
      return [];
    }

    setIsChecking(true);
    setLastError(null);
    
    try {
      const changes = await service.checkForChanges(forceCheck);
      setLastCheckTime(Date.now());
      return changes;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setLastError(errorMessage);
      console.error('[useManualAttendanceCheck] Failed to check for changes:', error);
      return [];
    } finally {
      setIsChecking(false);
    }
  }, [service]);

  return {
    isChecking,
    lastCheckTime,
    lastError,
    checkForChanges,
  };
}

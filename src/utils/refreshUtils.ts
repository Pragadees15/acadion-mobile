/**
 * Standardized Refresh Patterns
 * Provides consistent refresh functionality across all screens
 */

import React, { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNetworkState } from './networkUtils';
import { createAppError, ErrorType, logError } from './errorHandling';

export interface RefreshState {
  isRefreshing: boolean;
  lastRefresh: number | null;
  error: string | null;
}

export interface RefreshOptions {
  queryKeys?: string[];
  forceRefresh?: boolean;
  showError?: boolean;
  onSuccess?: () => void;
  onError?: (error: string) => void;
  minRefreshInterval?: number; // Minimum time between refreshes in ms
}

export interface UseRefreshResult {
  refreshState: RefreshState;
  refresh: () => Promise<void>;
  canRefresh: boolean;
}

// Main refresh hook
export function useRefresh(options: RefreshOptions = {}): UseRefreshResult {
  const {
    queryKeys = [],
    forceRefresh = false,
    showError = true,
    onSuccess,
    onError,
    minRefreshInterval = 1000, // 1 second minimum between refreshes
  } = options;

  const queryClient = useQueryClient();
  const networkState = useNetworkState();
  
  const [refreshState, setRefreshState] = useState<RefreshState>({
    isRefreshing: false,
    lastRefresh: null,
    error: null,
  });

  // Track active refresh operations to prevent duplicates
  const [activeRefreshPromise, setActiveRefreshPromise] = useState<Promise<void> | null>(null);

  const canRefresh = !refreshState.isRefreshing && 
    (!refreshState.lastRefresh || 
     Date.now() - refreshState.lastRefresh > minRefreshInterval);

  const refresh = useCallback(async () => {
    if (!canRefresh) {
      return;
    }

    // If there's already an active refresh operation, wait for it to complete
    if (activeRefreshPromise) {
      console.log('[useRefresh] Refresh already in progress, waiting for completion...');
      try {
        await activeRefreshPromise;
        return;
      } catch (error) {
        // If the previous refresh failed, we can proceed with a new one
        console.log('[useRefresh] Previous refresh failed, proceeding with new refresh');
      }
    }

    // Check network connectivity
    if (networkState.isOffline) {
      const error = 'Cannot refresh while offline';
      setRefreshState(prev => ({ ...prev, error }));
      if (showError && onError) {
        onError(error);
      }
      return;
    }

    setRefreshState(prev => ({
      ...prev,
      isRefreshing: true,
      error: null,
    }));

    // Create the refresh promise and track it
    const refreshPromise = (async () => {
      try {
        // Invalidate and refetch specified queries with timeout
        if (queryKeys.length > 0) {
          const refreshPromises = queryKeys.map(async (queryKey) => {
            // Create a timeout promise for each query
            const timeoutPromise = new Promise((_, reject) => {
              setTimeout(() => reject(new Error(`Query ${queryKey} timed out after 30 seconds`)), 30000);
            });

            const queryPromise = (async () => {
              if (forceRefresh) {
                // Force refetch by invalidating the query
                await queryClient.invalidateQueries({ queryKey: [queryKey] });
              } else {
                // Refetch if stale
                await queryClient.refetchQueries({ queryKey: [queryKey] });
              }
            })();

            // Race between the query and timeout
            return Promise.race([queryPromise, timeoutPromise]);
          });

          await Promise.all(refreshPromises);
        } else {
          // If no specific keys provided, don't refresh anything to avoid global refresh
          // This prevents refreshing all screens when only one screen should refresh
          console.warn('useRefresh called without queryKeys - no refresh performed to avoid global refresh');
          return;
        }

        setRefreshState({
          isRefreshing: false,
          lastRefresh: Date.now(),
          error: null,
        });

        if (onSuccess) {
          onSuccess();
        }
      } catch (error) {
        const appError = createAppError(
          ErrorType.SYNC_ERROR,
          'Failed to refresh data',
          error instanceof Error ? error : undefined,
          'useRefresh'
        );
        
        logError(appError, { queryKeys, forceRefresh });
        
        const errorMessage = appError.message;
        setRefreshState({
          isRefreshing: false,
          lastRefresh: null,
          error: errorMessage,
        });

        if (showError && onError) {
          onError(errorMessage);
        }
        throw error; // Re-throw to be caught by the outer try-catch
      } finally {
        // Clear the active refresh promise
        setActiveRefreshPromise(null);
      }
    })();

    // Track the active refresh promise
    setActiveRefreshPromise(refreshPromise);

    try {
      await refreshPromise;
    } catch (error) {
      // Error handling is done inside the refreshPromise
      // This catch block is just to prevent unhandled promise rejections
    }
  }, [canRefresh, networkState.isOffline, queryKeys, forceRefresh, queryClient, showError, onSuccess, onError, activeRefreshPromise]);

  return {
    refreshState,
    refresh,
    canRefresh,
  };
}

// Specialized hooks for common refresh patterns

// Pull-to-refresh hook for ScrollView/FlatList
export function usePullToRefresh(options: RefreshOptions = {}) {
  const { refreshState, refresh, canRefresh } = useRefresh(options);
  
  return {
    refreshing: refreshState.isRefreshing,
    onRefresh: refresh,
    canRefresh,
    error: refreshState.error,
  };
}

// Manual refresh hook with loading state
export function useManualRefresh(options: RefreshOptions = {}) {
  const { refreshState, refresh, canRefresh } = useRefresh(options);
  
  return {
    isRefreshing: refreshState.isRefreshing,
    refresh,
    canRefresh,
    error: refreshState.error,
    lastRefresh: refreshState.lastRefresh,
  };
}

// Auto-refresh hook with interval
export function useAutoRefresh(
  intervalMs: number,
  options: RefreshOptions = {}
) {
  const { refresh, canRefresh } = useRefresh(options);
  const networkState = useNetworkState();

  React.useEffect(() => {
    if (!canRefresh || networkState.isOffline) {
      return;
    }

    const interval = setInterval(() => {
      if (canRefresh && !networkState.isOffline) {
        refresh();
      }
    }, intervalMs);

    return () => clearInterval(interval);
  }, [refresh, canRefresh, networkState.isOffline, intervalMs]);
}

// Refresh on focus hook
export function useRefreshOnFocus(options: RefreshOptions = {}) {
  const { refresh } = useRefresh(options);
  const networkState = useNetworkState();

  React.useEffect(() => {
    const handleAppStateChange = (nextAppState: string) => {
      if (nextAppState === 'active' && !networkState.isOffline) {
        refresh();
      }
    };

    const { AppState } = require('react-native');
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => subscription?.remove();
  }, [refresh, networkState.isOffline]);
}

// Utility functions
export function getTimeSinceLastRefresh(lastRefresh: number | null): string {
  if (!lastRefresh) return 'Never';
  
  const now = Date.now();
  const diff = now - lastRefresh;
  
  if (diff < 60000) { // Less than 1 minute
    return 'Just now';
  } else if (diff < 3600000) { // Less than 1 hour
    const minutes = Math.floor(diff / 60000);
    return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  } else {
    const hours = Math.floor(diff / 3600000);
    return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  }
}

export function shouldAutoRefresh(
  lastRefresh: number | null,
  maxAgeMs: number
): boolean {
  if (!lastRefresh) return true;
  return Date.now() - lastRefresh > maxAgeMs;
}

// Screen-specific refresh hooks to prevent global refresh issues
export function useScreenRefresh(screenName: string, queryKeys: string[]) {
  return useRefresh({
    queryKeys,
    forceRefresh: true,
    onSuccess: () => {
      console.log(`[${screenName}] Refresh completed successfully`);
    },
    onError: (error) => {
      console.error(`[${screenName}] Refresh failed:`, error);
    }
  });
}

// Predefined refresh hooks for common screens
export const useProfileRefresh = () => useScreenRefresh('Profile', ['userInfo']);
export const useDashboardRefresh = () => useScreenRefresh('Dashboard', ['userInfo']);
export const useMarksRefresh = () => useScreenRefresh('Marks', ['marks']);
export const useCalendarRefresh = () => useScreenRefresh('Calendar', ['calendar']);
export const useAttendanceRefresh = () => useScreenRefresh('Attendance', ['attendance']);
export const useCoursesRefresh = () => useScreenRefresh('Courses', ['course']);
export const useTimetableRefresh = () => useScreenRefresh('Timetable', ['timetable']);
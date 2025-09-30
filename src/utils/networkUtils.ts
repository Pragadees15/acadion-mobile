/**
 * Unified Network Utilities
 * Consolidates all network checking approaches across the application
 */

import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { useEffect, useState } from 'react';
import { createAppError, ErrorType } from './errorHandling';

export type NetworkState = {
  isConnected: boolean;
  isInternetReachable: boolean | null;
  type: string | null;
  isOffline: boolean;
};

// Centralized network state hook
export function useNetworkState(): NetworkState {
  const [networkState, setNetworkState] = useState<NetworkState>({
    isConnected: true, // Assume connected initially to avoid false offline state
    isInternetReachable: null,
    type: null,
    isOffline: false,
  });

  useEffect(() => {
    // Get initial state
    NetInfo.fetch().then((state: NetInfoState) => {
      const isOffline = !state.isConnected || state.isInternetReachable === false;
      setNetworkState({
        isConnected: state.isConnected ?? false,
        isInternetReachable: state.isInternetReachable ?? null,
        type: state.type ?? null,
        isOffline,
      });
    }).catch(() => {
      // If fetching fails, assume offline
      setNetworkState({
        isConnected: false,
        isInternetReachable: false,
        type: null,
        isOffline: true,
      });
    });

    // Subscribe to network state changes
    const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
      const isOffline = !state.isConnected || state.isInternetReachable === false;
      setNetworkState({
        isConnected: state.isConnected ?? false,
        isInternetReachable: state.isInternetReachable ?? null,
        type: state.type ?? null,
        isOffline,
      });
    });

    return unsubscribe;
  }, []);

  return networkState;
}

// Simplified offline hook for backward compatibility
export function useIsOffline(): boolean {
  const networkState = useNetworkState();
  return networkState.isOffline;
}

// Network connectivity checker
export async function checkNetworkConnectivity(): Promise<void> {
  try {
    const state = await NetInfo.fetch();
    
    if (!state.isConnected) {
      throw createAppError(
        ErrorType.NETWORK_ERROR,
        'No network connection available',
        undefined,
        'checkNetworkConnectivity'
      );
    }
    
    if (state.isInternetReachable === false) {
      throw createAppError(
        ErrorType.NETWORK_ERROR,
        'Internet is not reachable',
        undefined,
        'checkNetworkConnectivity'
      );
    }
  } catch (error) {
    if (error && typeof error === 'object' && 'type' in error) {
      // Re-throw AppError as-is
      throw error;
    }
    
    // Wrap unknown errors
    throw createAppError(
      ErrorType.NETWORK_ERROR,
      'Failed to check network connectivity',
      error instanceof Error ? error : undefined,
      'checkNetworkConnectivity'
    );
  }
}

// Network-aware operation wrapper
export async function withNetworkCheck<T>(
  operation: () => Promise<T>,
  allowOffline: boolean = false
): Promise<T> {
  if (!allowOffline) {
    await checkNetworkConnectivity();
  }
  
  return operation();
}

// Network state utilities
export function isNetworkAvailable(state?: NetworkState): boolean {
  if (!state) return true; // Assume available if state not provided
  return state.isConnected && state.isInternetReachable !== false;
}

export function getNetworkType(state?: NetworkState): string {
  return state?.type || 'unknown';
}

// Network error helper
export function createNetworkError(message: string, context?: string) {
  return createAppError(
    ErrorType.NETWORK_ERROR,
    message,
    undefined,
    context,
    undefined,
    true // Network errors are typically retryable
  );
}

// Backward compatibility
export { useIsOffline as useOffline };
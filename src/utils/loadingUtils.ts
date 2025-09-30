/**
 * Standardized Loading States
 * Provides consistent loading state patterns across all screens
 */

import React, { useCallback, useState, useEffect } from 'react';
import { createAppError, ErrorType, logError } from './errorHandling';
import NetInfo from '@react-native-community/netinfo';

// Circuit breaker pattern to prevent cascading failures
class CircuitBreaker {
  private failures: number = 0;
  private lastFailureTime: number = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  
  private readonly failureThreshold: number = 3;
  private readonly recoveryTimeout: number = 30000; // 30 seconds
  
  async canExecute(): Promise<boolean> {
    const now = Date.now();
    
    // Check network connectivity first
    try {
      const netState = await NetInfo.fetch();
      if (!netState.isConnected || netState.isInternetReachable === false) {
        return false; // Don't execute if no network
      }
    } catch (error) {
      console.warn('[CircuitBreaker] Failed to check network state:', error);
      // Continue with circuit breaker logic if network check fails
    }
    
    if (this.state === 'CLOSED') {
      return true;
    }
    
    if (this.state === 'OPEN') {
      if (now - this.lastFailureTime > this.recoveryTimeout) {
        this.state = 'HALF_OPEN';
        return true;
      }
      return false;
    }
    
    // HALF_OPEN state
    return true;
  }
  
  onSuccess(): void {
    this.failures = 0;
    this.state = 'CLOSED';
  }
  
  onFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    
    if (this.failures >= this.failureThreshold) {
      this.state = 'OPEN';
    }
  }
  
  getState(): string {
    return this.state;
  }
}

// Global circuit breaker instance
const globalCircuitBreaker = new CircuitBreaker();

// Enhanced error message generation
const getEnhancedErrorMessage = (type: LoadingType, attempt: number, totalTimeSeconds: number): string => {
  const baseMessages = {
    [LoadingType.REFRESH]: 'Unable to refresh data',
    [LoadingType.INITIAL]: 'Unable to load data',
    [LoadingType.SUBMIT]: 'Unable to submit data',
    [LoadingType.DELETE]: 'Unable to delete item',
    [LoadingType.UPDATE]: 'Unable to update data',
    [LoadingType.LOAD_MORE]: 'Unable to load more data',
    [LoadingType.SYNC]: 'Unable to sync data',
  };

  const baseMessage = baseMessages[type] || 'Operation failed';
  
  if (attempt > 1) {
    return `${baseMessage} after ${attempt} attempts (${totalTimeSeconds}s total). This might be due to:\n• Slow server response\n• Unstable internet connection\n• High server load\n\nPlease try again in a few moments.`;
  }
  
  return `${baseMessage} after ${totalTimeSeconds} seconds. Please check your internet connection and try again.`;
};

// Circuit breaker status utility
export const getCircuitBreakerStatus = async (): Promise<{ canExecute: boolean; state: string; message?: string }> => {
  const canExecute = await globalCircuitBreaker.canExecute();
  const state = globalCircuitBreaker.getState();
  
  if (state === 'OPEN') {
    return {
      canExecute: false,
      state,
      message: 'Too many recent failures. Please wait a moment before trying again.'
    };
  }
  
  if (state === 'HALF_OPEN') {
    return {
      canExecute: true,
      state,
      message: 'Attempting to recover from previous failures...'
    };
  }
  
  return {
    canExecute,
    state,
  };
};

// Loading state types
export enum LoadingType {
  INITIAL = 'initial',
  REFRESH = 'refresh',
  LOAD_MORE = 'loadMore',
  SUBMIT = 'submit',
  DELETE = 'delete',
  UPDATE = 'update',
  SYNC = 'sync',
}

// Loading state interface
export interface LoadingState {
  isLoading: boolean;
  type: LoadingType | null;
  message?: string;
  progress?: number; // 0-100 for progress indicators
}

// Loading options
export interface LoadingOptions {
  type: LoadingType;
  message?: string;
  showProgress?: boolean;
  minDuration?: number; // Minimum loading duration in ms
  timeout?: number; // Maximum loading duration in ms
  maxRetries?: number; // Maximum number of retry attempts
  retryDelay?: number; // Delay between retries in ms
}

// Progressive timeout strategy based on attempt number
const getProgressiveTimeout = (baseTimeout: number, attempt: number = 1): number => {
  // More conservative timeout increases for better reliability
  if (attempt === 1) return baseTimeout;
  if (attempt === 2) return Math.round(baseTimeout * 1.1); // 10% increase
  if (attempt === 3) return Math.round(baseTimeout * 1.2); // 20% increase
  return Math.round(baseTimeout * 1.3); // Max 30% increase
};

// Default timeouts for different operation types
const DEFAULT_TIMEOUTS: Record<LoadingType, number> = {
  [LoadingType.INITIAL]: 30000,    // 30 seconds for initial loading
  [LoadingType.REFRESH]: 35000,    // 35 seconds for refresh operations (aligned with API timeouts)
  [LoadingType.LOAD_MORE]: 30000,  // 30 seconds for load more operations
  [LoadingType.SUBMIT]: 30000,     // 30 seconds for form submissions
  [LoadingType.DELETE]: 15000,     // 15 seconds for delete operations
  [LoadingType.UPDATE]: 30000,     // 30 seconds for update operations
  [LoadingType.SYNC]: 120000,      // 2 minutes for sync operations
};

// Loading manager hook
export function useLoadingState(initialState: LoadingState = {
  isLoading: false,
  type: null,
}) {
  const [loadingState, setLoadingState] = useState<LoadingState>(initialState);
  const [timeoutId, setTimeoutId] = useState<NodeJS.Timeout | null>(null);

  const startLoading = useCallback(async (options: LoadingOptions, attempt: number = 1) => {
    const { 
      type, 
      message, 
      showProgress = false, 
      timeout, 
      minDuration = 0,
      maxRetries = 0,
      retryDelay = 1000
    } = options;
    
    // Check circuit breaker for refresh operations
    if (type === LoadingType.REFRESH) {
      try {
        const canExecute = await globalCircuitBreaker.canExecute();
        if (!canExecute) {
          const error = createAppError(
            ErrorType.UNKNOWN_ERROR,
            'Too many recent failures or no network connection. Please wait a moment before trying again.',
            undefined,
            `useLoadingState.${type}.circuitBreaker`
          );
          logError(error);
          return;
        }
      } catch (error) {
        console.warn('[LoadingState] Circuit breaker check failed:', error);
        // Continue with loading if circuit breaker check fails
      }
    }
    
    const baseTimeout = timeout ?? DEFAULT_TIMEOUTS[type] ?? 60000;
    const effectiveTimeout = getProgressiveTimeout(baseTimeout, attempt);
    
    setLoadingState({
      isLoading: true,
      type,
      message: attempt > 1 ? `${message} (Attempt ${attempt}/${maxRetries + 1})` : message,
      progress: showProgress ? 0 : undefined,
    });

    // Set timeout to prevent infinite loading
    if (effectiveTimeout > 0) {
      const id = setTimeout(() => {
        const timeoutSeconds = Math.round(effectiveTimeout / 1000);
        
        // If we have retries left, retry with exponential backoff
        if (attempt <= maxRetries) {
          const retryDelayMs = retryDelay * Math.pow(1.3, attempt - 1); // More conservative backoff
          console.log(`[LoadingState] ${type} timed out after ${timeoutSeconds}s, retrying in ${Math.round(retryDelayMs)}ms...`);
          
          // Clear the current timeout before setting up retry
          if (timeoutId) {
            clearTimeout(timeoutId);
            setTimeoutId(null);
          }
          
          setTimeout(() => {
            startLoading(options, attempt + 1);
          }, retryDelayMs);
          return;
        }
        
        // No more retries, show error
        const totalTimeSeconds = Math.round((effectiveTimeout * attempt) / 1000);
        const errorMessage = getEnhancedErrorMessage(type, attempt, totalTimeSeconds);
          
        const error = createAppError(
          ErrorType.UNKNOWN_ERROR,
          errorMessage,
          undefined,
          `useLoadingState.${type}`
        );
        logError(error);
        
        // Update circuit breaker for refresh operations
        if (type === LoadingType.REFRESH) {
          globalCircuitBreaker.onFailure();
        }
        
        setLoadingState({
          isLoading: false,
          type: null,
        });
      }, effectiveTimeout);
      setTimeoutId(id);
    }

    // Ensure minimum loading duration for better UX
    if (minDuration > 0) {
      setTimeout(() => {
        // This will be handled by stopLoading if called before minDuration
      }, minDuration);
    }
  }, []);

  const updateProgress = useCallback((progress: number) => {
    setLoadingState(prev => ({
      ...prev,
      progress: Math.max(0, Math.min(100, progress)),
    }));
  }, []);

  const stopLoading = useCallback((success: boolean = true) => {
    if (timeoutId) {
      clearTimeout(timeoutId);
      setTimeoutId(null);
    }
    
    // Update circuit breaker based on success/failure
    if (loadingState.type === LoadingType.REFRESH) {
      if (success) {
        globalCircuitBreaker.onSuccess();
      } else {
        globalCircuitBreaker.onFailure();
      }
    }
    
    setLoadingState({
      isLoading: false,
      type: null,
    });
  }, [timeoutId, loadingState.type]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [timeoutId]);

  const isLoadingType = useCallback((type: LoadingType) => {
    return loadingState.isLoading && loadingState.type === type;
  }, [loadingState]);

  // Helper function for screens to handle success/failure
  const handleOperationResult = useCallback((success: boolean, error?: any) => {
    if (success) {
      stopLoading(true);
    } else {
      stopLoading(false);
      if (error) {
        logError(error);
      }
    }
  }, [stopLoading]);

  return {
    loadingState,
    startLoading,
    stopLoading,
    handleOperationResult,
    updateProgress,
    isLoadingType,
    isLoading: loadingState.isLoading,
  };
}

// Multiple loading states manager
export function useMultipleLoadingStates() {
  const [loadingStates, setLoadingStates] = useState<Record<string, LoadingState>>({});
  const [timeouts, setTimeouts] = useState<Record<string, NodeJS.Timeout>>({});

  const startLoading = useCallback((key: string, options: LoadingOptions) => {
    const { type, message, showProgress = false, timeout } = options;
    const effectiveTimeout = timeout ?? DEFAULT_TIMEOUTS[type] ?? 60000;
    
    setLoadingStates(prev => ({
      ...prev,
      [key]: {
        isLoading: true,
        type,
        message,
        progress: showProgress ? 0 : undefined,
      },
    }));

    // Set timeout
    if (effectiveTimeout > 0) {
      const id = setTimeout(() => {
        const timeoutSeconds = Math.round(effectiveTimeout / 1000);
        const error = createAppError(
          ErrorType.UNKNOWN_ERROR,
          `Operation '${key}' timed out after ${timeoutSeconds} seconds. Please check your internet connection and try again.`,
          undefined,
          `useMultipleLoadingStates.${key}`
        );
        logError(error);
        
        setLoadingStates(prev => {
          const newState = { ...prev };
          delete newState[key];
          return newState;
        });
      }, effectiveTimeout);
      
      setTimeouts(prev => ({ ...prev, [key]: id }));
    }
  }, []);

  const updateProgress = useCallback((key: string, progress: number) => {
    setLoadingStates(prev => ({
      ...prev,
      [key]: {
        ...prev[key],
        progress: Math.max(0, Math.min(100, progress)),
      },
    }));
  }, []);

  const stopLoading = useCallback((key: string) => {
    const timeoutId = timeouts[key];
    if (timeoutId) {
      clearTimeout(timeoutId);
      setTimeouts(prev => {
        const newTimeouts = { ...prev };
        delete newTimeouts[key];
        return newTimeouts;
      });
    }
    
    setLoadingStates(prev => {
      const newState = { ...prev };
      delete newState[key];
      return newState;
    });
  }, [timeouts]);

  const stopAllLoading = useCallback(() => {
    // Clear all timeouts
    Object.values(timeouts).forEach(clearTimeout);
    setTimeouts({});
    setLoadingStates({});
  }, [timeouts]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      // Clear all timeouts on unmount
      Object.values(timeouts).forEach(clearTimeout);
    };
  }, [timeouts]);

  const isLoading = useCallback((key?: string) => {
    if (key) {
      return loadingStates[key]?.isLoading || false;
    }
    return Object.values(loadingStates).some(state => state.isLoading);
  }, [loadingStates]);

  const isLoadingType = useCallback((type: LoadingType, key?: string) => {
    if (key) {
      const state = loadingStates[key];
      return state?.isLoading && state.type === type;
    }
    return Object.values(loadingStates).some(
      state => state.isLoading && state.type === type
    );
  }, [loadingStates]);

  const getLoadingState = useCallback((key: string) => {
    return loadingStates[key] || { isLoading: false, type: null };
  }, [loadingStates]);

  return {
    loadingStates,
    startLoading,
    stopLoading,
    stopAllLoading,
    updateProgress,
    isLoading,
    isLoadingType,
    getLoadingState,
  };
}

// Async operation wrapper with loading state
export function useAsyncOperation() {
  const { loadingState, startLoading, stopLoading, updateProgress } = useLoadingState();

  const execute = useCallback(async <T>(
    operation: (updateProgress?: (progress: number) => void) => Promise<T>,
    options: LoadingOptions
  ): Promise<T> => {
    try {
      startLoading(options);
      
      const result = await operation(
        options.showProgress ? updateProgress : undefined
      );
      
      return result;
    } finally {
      stopLoading();
    }
  }, [startLoading, stopLoading, updateProgress]);

  return {
    loadingState,
    execute,
    isLoading: loadingState.isLoading,
  };
}

// Loading state for React Query integration
export function useQueryLoadingState(queryState: {
  isLoading?: boolean;
  isFetching?: boolean;
  isRefetching?: boolean;
  isLoadingError?: boolean;
}) {
  const loadingType = React.useMemo(() => {
    if (queryState.isLoading) return LoadingType.INITIAL;
    if (queryState.isRefetching) return LoadingType.REFRESH;
    if (queryState.isFetching) return LoadingType.SYNC;
    return null;
  }, [queryState]);

  const isLoading = queryState.isLoading || queryState.isFetching || queryState.isRefetching || false;

  return {
    isLoading,
    loadingType,
    isInitialLoading: queryState.isLoading || false,
    isRefreshing: queryState.isRefetching || false,
    isSyncing: queryState.isFetching || false,
  };
}

// Loading message helpers
export function getLoadingMessage(type: LoadingType, customMessage?: string): string {
  if (customMessage) return customMessage;
  
  switch (type) {
    case LoadingType.INITIAL:
      return 'Loading...';
    case LoadingType.REFRESH:
      return 'Refreshing...';
    case LoadingType.LOAD_MORE:
      return 'Loading more...';
    case LoadingType.SUBMIT:
      return 'Submitting...';
    case LoadingType.DELETE:
      return 'Deleting...';
    case LoadingType.UPDATE:
      return 'Updating...';
    case LoadingType.SYNC:
      return 'Syncing...';
    default:
      return 'Please wait...';
  }
}

// Loading state utilities
export function shouldShowSpinner(type: LoadingType): boolean {
  return [LoadingType.INITIAL, LoadingType.SUBMIT, LoadingType.DELETE, LoadingType.UPDATE].includes(type);
}

export function shouldShowRefreshIndicator(type: LoadingType): boolean {
  return type === LoadingType.REFRESH;
}

export function shouldShowProgressBar(type: LoadingType): boolean {
  return [LoadingType.SYNC, LoadingType.LOAD_MORE].includes(type);
}

// Common loading configurations
export const LoadingConfigs = {
  initial: {
    type: LoadingType.INITIAL,
    message: 'Loading...',
    timeout: 30000,
  } as LoadingOptions,
  
  refresh: {
    type: LoadingType.REFRESH,
    message: 'Refreshing...',
    minDuration: 500,
    timeout: 35000, // Aligned with DEFAULT_TIMEOUTS for refresh
    maxRetries: 2, // Allow 2 retries for refresh operations
    retryDelay: 2000, // Increased delay between retries for better stability
  } as LoadingOptions,
  
  submit: {
    type: LoadingType.SUBMIT,
    message: 'Submitting...',
    minDuration: 1000,
    timeout: 30000,
  } as LoadingOptions,
  
  sync: {
    type: LoadingType.SYNC,
    message: 'Syncing...',
    showProgress: true,
    timeout: 60000,
  } as LoadingOptions,
  
  delete: {
    type: LoadingType.DELETE,
    message: 'Deleting...',
    minDuration: 500,
    timeout: 10000,
  } as LoadingOptions,
};
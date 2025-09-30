/**
 * Unified Cache Management
 * Aligns manual caching with React Query's caching strategy
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';
import { createAppError, ErrorType, logError } from './errorHandling';
import { checkNetworkConnectivity } from './networkUtils';

// Cache configuration
export interface CacheConfig {
  duration: number; // Cache duration in milliseconds
  staleTime?: number; // Time before data is considered stale
  gcTime?: number; // Garbage collection time (formerly cacheTime)
  retryOnStale?: boolean; // Whether to retry when data is stale
  persistToStorage?: boolean; // Whether to persist to AsyncStorage
}

// Default cache configurations for different data types
export const CACHE_CONFIGS: Record<string, CacheConfig> = {
  // User data - cache for 5 minutes
  user: {
    duration: 5 * 60 * 1000,
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    retryOnStale: true,
    persistToStorage: true,
  },
  // Attendance data - cache for 30 minutes
  attendance: {
    duration: 30 * 60 * 1000,
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retryOnStale: true,
    persistToStorage: true,
  },
  // Timetable data - cache for 2 hours
  timetable: {
    duration: 2 * 60 * 60 * 1000,
    staleTime: 60 * 60 * 1000,
    gcTime: 4 * 60 * 60 * 1000,
    retryOnStale: false,
    persistToStorage: true,
  },
  // Course data - cache for 1 hour
  courses: {
    duration: 60 * 60 * 1000,
    staleTime: 30 * 60 * 1000,
    gcTime: 2 * 60 * 60 * 1000,
    retryOnStale: false,
    persistToStorage: true,
  },
  // Calendar data - cache for 1 hour
  calendar: {
    duration: 60 * 60 * 1000,
    staleTime: 30 * 60 * 1000,
    gcTime: 2 * 60 * 60 * 1000,
    retryOnStale: false,
    persistToStorage: true,
  },
  // Marks data - cache for 30 minutes
  marks: {
    duration: 30 * 60 * 1000,
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retryOnStale: true,
    persistToStorage: true,
  },
  // Static data - cache for 24 hours
  static: {
    duration: 24 * 60 * 60 * 1000,
    staleTime: 12 * 60 * 60 * 1000,
    gcTime: 48 * 60 * 60 * 1000,
    retryOnStale: false,
    persistToStorage: true,
  },
};

// Cache entry interface
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  expiresAt: number;
  version: string;
}

// Cache manager class
export class CacheManager {
  private static instance: CacheManager;
  private queryClient: QueryClient | null = null;
  private readonly version = '1.0.0';

  private constructor() {}

  static getInstance(): CacheManager {
    if (!CacheManager.instance) {
      CacheManager.instance = new CacheManager();
    }
    return CacheManager.instance;
  }

  setQueryClient(queryClient: QueryClient): void {
    this.queryClient = queryClient;
  }

  // Generate cache key
  private getCacheKey(key: string, params?: Record<string, any>): string {
    const paramString = params ? JSON.stringify(params) : '';
    return `cache_${key}_${paramString}`;
  }

  // Check if cache entry is valid
  private isValidCacheEntry<T>(entry: CacheEntry<T>): boolean {
    return (
      entry.version === this.version &&
      Date.now() < entry.expiresAt
    );
  }

  // Get data from AsyncStorage cache
  async getFromStorage<T>(
    key: string,
    params?: Record<string, any>
  ): Promise<T | null> {
    try {
      const cacheKey = this.getCacheKey(key, params);
      const cached = await AsyncStorage.getItem(cacheKey);
      
      if (!cached) {
        return null;
      }

      const entry: CacheEntry<T> = JSON.parse(cached);
      
      if (!this.isValidCacheEntry(entry)) {
        // Remove expired cache
        await AsyncStorage.removeItem(cacheKey);
        return null;
      }

      return entry.data;
    } catch (error) {
      const appError = createAppError(
        ErrorType.STORAGE_ERROR,
        'Failed to get data from cache',
        error instanceof Error ? error : undefined,
        'CacheManager.getFromStorage'
      );
      logError(appError, { key, params });
      return null;
    }
  }

  // Set data in AsyncStorage cache
  async setInStorage<T>(
    key: string,
    data: T,
    config: CacheConfig,
    params?: Record<string, any>
  ): Promise<void> {
    try {
      if (!config.persistToStorage) {
        return;
      }

      const cacheKey = this.getCacheKey(key, params);
      const entry: CacheEntry<T> = {
        data,
        timestamp: Date.now(),
        expiresAt: Date.now() + config.duration,
        version: this.version,
      };

      await AsyncStorage.setItem(cacheKey, JSON.stringify(entry));
    } catch (error) {
      const appError = createAppError(
        ErrorType.STORAGE_ERROR,
        'Failed to set data in cache',
        error instanceof Error ? error : undefined,
        'CacheManager.setInStorage'
      );
      logError(appError, { key, params });
    }
  }

  // Get data with fallback strategy
  async getData<T>(
    key: string,
    fetcher: () => Promise<T>,
    config: CacheConfig,
    params?: Record<string, any>
  ): Promise<T> {
    try {
      // Try to get from React Query cache first
      if (this.queryClient) {
        const queryKey = [key, params].filter(Boolean);
        const cachedData = this.queryClient.getQueryData<T>(queryKey);
        
        if (cachedData) {
          return cachedData;
        }
      }

      // Try to get from AsyncStorage
      const storageData = await this.getFromStorage<T>(key, params);
      if (storageData) {
        // Update React Query cache if available
        if (this.queryClient) {
          const queryKey = [key, params].filter(Boolean);
          this.queryClient.setQueryData(queryKey, storageData);
        }
        return storageData;
      }

      // Check network connectivity before fetching
      await checkNetworkConnectivity();

      // Fetch fresh data
      const freshData = await fetcher();

      // Cache the fresh data
      await this.setInStorage(key, freshData, config, params);
      
      // Update React Query cache if available
      if (this.queryClient) {
        const queryKey = [key, params].filter(Boolean);
        this.queryClient.setQueryData(queryKey, freshData, {
          updatedAt: Date.now(),
        });
      }

      return freshData;
    } catch (error) {
      // Try to return stale data if available and allowed
      if (config.retryOnStale) {
        const staleData = await this.getStaleData<T>(key, params);
        if (staleData) {
          return staleData;
        }
      }

      throw error;
    }
  }

  // Get stale data (expired but still in storage)
  private async getStaleData<T>(
    key: string,
    params?: Record<string, any>
  ): Promise<T | null> {
    try {
      const cacheKey = this.getCacheKey(key, params);
      const cached = await AsyncStorage.getItem(cacheKey);
      
      if (!cached) {
        return null;
      }

      const entry: CacheEntry<T> = JSON.parse(cached);
      
      // Return data even if expired, but check version
      if (entry.version === this.version) {
        return entry.data;
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  // Clear specific cache
  async clearCache(key: string, params?: Record<string, any>): Promise<void> {
    try {
      // Clear from AsyncStorage
      const cacheKey = this.getCacheKey(key, params);
      await AsyncStorage.removeItem(cacheKey);

      // Clear from React Query
      if (this.queryClient) {
        const queryKey = [key, params].filter(Boolean);
        this.queryClient.removeQueries({ queryKey });
      }
    } catch (error) {
      const appError = createAppError(
        ErrorType.STORAGE_ERROR,
        'Failed to clear cache',
        error instanceof Error ? error : undefined,
        'CacheManager.clearCache'
      );
      logError(appError, { key, params });
    }
  }

  // Clear all cache
  async clearAllCache(): Promise<void> {
    try {
      // Clear AsyncStorage cache
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith('cache_'));
      await AsyncStorage.multiRemove(cacheKeys);

      // Clear React Query cache
      if (this.queryClient) {
        this.queryClient.clear();
      }
    } catch (error) {
      const appError = createAppError(
        ErrorType.STORAGE_ERROR,
        'Failed to clear all cache',
        error instanceof Error ? error : undefined,
        'CacheManager.clearAllCache'
      );
      logError(appError);
    }
  }

  // Get cache statistics
  async getCacheStats(): Promise<{
    totalEntries: number;
    totalSize: number;
    expiredEntries: number;
  }> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith('cache_'));
      
      let totalSize = 0;
      let expiredEntries = 0;
      
      for (const key of cacheKeys) {
        const value = await AsyncStorage.getItem(key);
        if (value) {
          totalSize += value.length;
          
          try {
            const entry = JSON.parse(value);
            if (Date.now() >= entry.expiresAt) {
              expiredEntries++;
            }
          } catch {
            // Invalid entry, count as expired
            expiredEntries++;
          }
        }
      }
      
      return {
        totalEntries: cacheKeys.length,
        totalSize,
        expiredEntries,
      };
    } catch (error) {
      return {
        totalEntries: 0,
        totalSize: 0,
        expiredEntries: 0,
      };
    }
  }
}

// Singleton instance
export const cacheManager = CacheManager.getInstance();

// Utility functions
export function getCacheConfig(type: string): CacheConfig {
  return CACHE_CONFIGS[type] || CACHE_CONFIGS.static;
}

export async function getCachedData<T>(
  key: string,
  fetcher: () => Promise<T>,
  type: string = 'static',
  params?: Record<string, any>
): Promise<T> {
  const config = getCacheConfig(type);
  return cacheManager.getData(key, fetcher, config, params);
}

export async function clearCachedData(
  key: string,
  params?: Record<string, any>
): Promise<void> {
  return cacheManager.clearCache(key, params);
}

export async function clearAllCachedData(): Promise<void> {
  return cacheManager.clearAllCache();
}
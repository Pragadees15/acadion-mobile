import {
  getAttendance,
  getCalendar,
  getCourse,
  getMarks,
  getTimetable,
  getUserInfo,
} from 'srm-academia-api';
import NetInfo from '@react-native-community/netinfo';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Cache configuration
const CACHE_DURATION = {
  userInfo: 24 * 60 * 60 * 1000, // 24 hours
  attendance: 30 * 60 * 1000, // 30 minutes
  marks: 2 * 60 * 60 * 1000, // 2 hours
  timetable: 24 * 60 * 60 * 1000, // 24 hours
  calendar: 12 * 60 * 60 * 1000, // 12 hours
  course: 24 * 60 * 60 * 1000, // 24 hours
};

type ApiFunction = keyof typeof CACHE_DURATION;

interface CacheEntry {
  data: any;
  timestamp: number;
  etag?: string;
}

class ApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public originalError?: any
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

class NetworkError extends Error {
  constructor(message: string = 'Network connection failed') {
    super(message);
    this.name = 'NetworkError';
  }
}

// Enhanced error handling
const handleApiError = (error: any, context: string): never => {
  console.error(`[ApiClient] ${context} error:`, error);

  if (error?.message?.includes('Network request failed')) {
    throw new NetworkError('Unable to connect to the server. Please check your internet connection.');
  }

  if (error?.message?.includes('timeout')) {
    throw new NetworkError('Request timed out. Please try again.');
  }

  if (error?.statusCode === 401 || error?.message?.includes('Unauthorized')) {
    throw new ApiError('Your session has expired. Please log in again.', 401, error);
  }

  if (error?.statusCode === 403 || error?.message?.includes('Forbidden')) {
    throw new ApiError('Access denied. Please check your permissions.', 403, error);
  }

  if (error?.statusCode === 500) {
    throw new ApiError('Server error. Please try again later.', 500, error);
  }

  if (error?.statusCode === 503) {
    throw new ApiError('Service temporarily unavailable. Please try again later.', 503, error);
  }

  // Generic error handling
  const message = error?.message || error?.errorReason || 'An unexpected error occurred';
  throw new ApiError(message, error?.statusCode, error);
};

// Network connectivity check
const checkNetworkConnectivity = async (): Promise<void> => {
  try {
    const netState = await NetInfo.fetch();
    if (!netState.isConnected) {
      throw new NetworkError('No internet connection available');
    }
    if (netState.isInternetReachable === false) {
      throw new NetworkError('Unable to reach the internet');
    }
  } catch (error) {
    if (error instanceof NetworkError) throw error;
    throw new NetworkError('Unable to check network connectivity');
  }
};

// Cache utilities
const getCacheKey = (funcName: ApiFunction, cookies: string): string => {
  const hash = Buffer.from(cookies).toString('base64').slice(0, 8);
  return `api_cache_${funcName}_${hash}`;
};

const getCachedData = async (funcName: ApiFunction, cookies: string, allowStale: boolean = false): Promise<any | null> => {
  try {
    const cacheKey = getCacheKey(funcName, cookies);
    const cached = await AsyncStorage.getItem(cacheKey);

    if (!cached) return null;

    const entry: CacheEntry = JSON.parse(cached);
    const age = Date.now() - entry.timestamp;

    if (age > CACHE_DURATION[funcName]) {
      if (allowStale) {
        // When offline, allow stale cache
        console.log(`[ApiClient] Stale cache hit for ${funcName} (age: ${Math.round(age / 1000)}s) - offline mode`);
        return entry.data;
      } else {
        // Cache expired, remove it
        await AsyncStorage.removeItem(cacheKey);
        return null;
      }
    }

    console.log(`[ApiClient] Cache hit for ${funcName} (age: ${Math.round(age / 1000)}s)`);
    return entry.data;
  } catch (error) {
    console.warn(`[ApiClient] Cache read error for ${funcName}:`, error);
    return null;
  }
};

const setCachedData = async (funcName: ApiFunction, cookies: string, data: any): Promise<void> => {
  try {
    const cacheKey = getCacheKey(funcName, cookies);
    const entry: CacheEntry = {
      data,
      timestamp: Date.now(),
    };
    await AsyncStorage.setItem(cacheKey, JSON.stringify(entry));
    console.log(`[ApiClient] Cached data for ${funcName}`);
  } catch (error) {
    console.warn(`[ApiClient] Cache write error for ${funcName}:`, error);
  }
};

// Retry logic with exponential backoff
const withRetry = async <T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  context: string = 'API call'
): Promise<T> => {
  let lastError: any;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await operation();
      if (attempt > 1) {
        console.log(`[ApiClient] ${context} succeeded on attempt ${attempt}`);
      }
      return result;
    } catch (error) {
      lastError = error;

      // Don't retry on authentication errors or client errors
      if (error instanceof ApiError && error.statusCode && error.statusCode < 500) {
        throw error;
      }

      if (attempt === maxRetries) {
        console.error(`[ApiClient] ${context} failed after ${maxRetries} attempts`);
        break;
      }

      // Exponential backoff: 1s, 2s, 4s
      const backoffMs = Math.min(1000 * Math.pow(2, attempt - 1), 5000);
      console.warn(`[ApiClient] ${context} failed on attempt ${attempt}, retrying in ${backoffMs}ms...`);
      await new Promise(resolve => setTimeout(resolve, backoffMs));
    }
  }

  throw lastError;
};

// Enhanced API wrapper with caching and error handling
const createApiMethod = (
  apiFunction: any,
  funcName: ApiFunction
) => async (cookies: string, forceRefresh: boolean = false): Promise<any> => {
  if (!cookies) {
    throw new ApiError('Authentication required');
  }

  console.log(`[ApiClient] ${funcName} called with forceRefresh=${forceRefresh}`);
  
  // Check cache first (unless forcing refresh)
  if (!forceRefresh) {
    console.log(`[ApiClient] ${funcName} checking cache...`);
    const cached = await getCachedData(funcName, cookies);
    if (cached) {
      console.log(`[ApiClient] ${funcName} returning cached data`);
      return cached;
    }
    console.log(`[ApiClient] ${funcName} no cached data found`);
  }

  // Check network connectivity only when we need to make an actual network call
  console.log(`[ApiClient] ${funcName} checking network connectivity...`);
  try {
    await checkNetworkConnectivity();
    console.log(`[ApiClient] ${funcName} network connectivity OK`);
  } catch (networkError) {
    // If network is unavailable, try to return stale cache if available
    console.log(`[ApiClient] Network unavailable for ${funcName}, checking for stale cache`);
    const staleCache = await getCachedData(funcName, cookies, true); // Allow stale cache when offline
    if (staleCache) {
      console.log(`[ApiClient] Returning stale cache for ${funcName} due to network unavailability`);
      return staleCache;
    }
    // If no cache available, throw the network error
    console.log(`[ApiClient] No stale cache available for ${funcName}, throwing network error`);
    throw networkError;
  }

  // Make API call with retry logic
  const result = await withRetry(
    async () => {
      const response = await apiFunction(cookies);

      // Check for API-level errors
      if ((response as any)?.error) {
        throw new ApiError(
          String((response as any).errorReason || 'API returned an error'),
          undefined,
          response
        );
      }

      return response;
    },
    3,
    funcName
  );

  // Cache successful response
  await setCachedData(funcName, cookies, result);

  return result;
};

export const AcademiaApi = {
  getUserInfo: createApiMethod(getUserInfo, 'userInfo'),
  getAttendance: createApiMethod(getAttendance, 'attendance'),
  getMarks: createApiMethod(getMarks, 'marks'),
  getTimetable: createApiMethod(getTimetable, 'timetable'),
  getCalendar: createApiMethod(getCalendar, 'calendar'),
  getCourse: createApiMethod(getCourse, 'course'),

  // Utility methods
  clearCache: async (cookies?: string): Promise<void> => {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith('api_cache_'));

      if (cookies) {
        // Clear cache for specific user
        const hash = Buffer.from(cookies).toString('base64').slice(0, 8);
        const userCacheKeys = cacheKeys.filter(key => key.includes(hash));
        await AsyncStorage.multiRemove(userCacheKeys);
        console.log(`[ApiClient] Cleared cache for user (${userCacheKeys.length} entries)`);
      } else {
        // Clear all cache
        await AsyncStorage.multiRemove(cacheKeys);
        console.log(`[ApiClient] Cleared all cache (${cacheKeys.length} entries)`);
      }
    } catch (error) {
      console.warn('[ApiClient] Error clearing cache:', error);
    }
  },

  getCacheInfo: async (cookies: string): Promise<Record<string, { age: number; size: number }>> => {
    const info: Record<string, { age: number; size: number }> = {};

    for (const funcName of Object.keys(CACHE_DURATION) as ApiFunction[]) {
      try {
        const cacheKey = getCacheKey(funcName, cookies);
        const cached = await AsyncStorage.getItem(cacheKey);

        if (cached) {
          const entry: CacheEntry = JSON.parse(cached);
          info[funcName] = {
            age: Date.now() - entry.timestamp,
            size: cached.length,
          };
        }
      } catch (error) {
        console.warn(`[ApiClient] Error getting cache info for ${funcName}:`, error);
      }
    }

    return info;
  },
};

// Export error types for better error handling in components
export { ApiError, NetworkError };



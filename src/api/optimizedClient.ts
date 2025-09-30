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

// Optimized cache configuration with smarter durations
const OPTIMIZED_CACHE_DURATION = {
  userInfo: 24 * 60 * 60 * 1000, // 24 hours - rarely changes
  attendance: 15 * 60 * 1000, // 15 minutes - reduced from 30 for fresher data
  marks: 4 * 60 * 60 * 1000, // 4 hours - increased from 2 for stability
  timetable: 12 * 60 * 60 * 1000, // 12 hours - reduced from 24 for accuracy
  calendar: 6 * 60 * 60 * 1000, // 6 hours - reduced from 12 for better UX
  course: 24 * 60 * 60 * 1000, // 24 hours - stable data
};

// Progressive cache durations for different scenarios
const PROGRESSIVE_CACHE_DURATION = {
  // Fresh data (first 30 minutes)
  fresh: 30 * 60 * 1000,
  // Stale but acceptable (next 2 hours)
  stale: 2 * 60 * 60 * 1000,
  // Very stale (beyond 2 hours)
  veryStale: 24 * 60 * 60 * 1000,
};

type ApiFunction = keyof typeof OPTIMIZED_CACHE_DURATION;

interface OptimizedCacheEntry {
  data: any;
  timestamp: number;
  etag?: string;
  version: number;
  size: number;
  accessCount: number;
  lastAccessed: number;
}

interface RequestDeduplicationEntry {
  promise: Promise<any>;
  timestamp: number;
  context: string;
}

interface BatchRequest {
  id: string;
  funcName: ApiFunction;
  cookies: string;
  forceRefresh: boolean;
  resolve: (value: any) => void;
  reject: (error: any) => void;
  priority: number;
  timestamp: number;
}

class OptimizedApiClient {
  private static instance: OptimizedApiClient;
  private requestDeduplication = new Map<string, RequestDeduplicationEntry>();
  private batchQueue: BatchRequest[] = [];
  private batchProcessor: NodeJS.Timeout | null = null;
  private readonly BATCH_DELAY = 100; // 100ms batch window
  private readonly MAX_BATCH_SIZE = 5;
  private readonly DEDUPLICATION_TIMEOUT = 30000; // 30 seconds

  static getInstance(): OptimizedApiClient {
    if (!OptimizedApiClient.instance) {
      OptimizedApiClient.instance = new OptimizedApiClient();
    }
    return OptimizedApiClient.instance;
  }

  private constructor() {
    // Clean up expired deduplication entries periodically
    setInterval(() => this.cleanupDeduplication(), 60000); // Every minute
  }

  /**
   * Optimized API method with request deduplication, batching, and smart caching
   */
  async callApi(
    funcName: ApiFunction,
    cookies: string,
    forceRefresh: boolean = false,
    context: string = 'default',
    priority: number = 0
  ): Promise<any> {
    if (!cookies) {
      throw new Error('Authentication required');
    }

    // Check for request deduplication first
    const deduplicationKey = this.getDeduplicationKey(funcName, cookies, forceRefresh, context);
    const existingRequest = this.requestDeduplication.get(deduplicationKey);
    
    if (existingRequest && (Date.now() - existingRequest.timestamp) < this.DEDUPLICATION_TIMEOUT) {
      console.log(`[OptimizedApi] Reusing existing request for ${funcName} (${context})`);
      return existingRequest.promise;
    }

    // Create new request
    const requestPromise = this.executeApiCall(funcName, cookies, forceRefresh, context, priority);
    
    // Store for deduplication
    this.requestDeduplication.set(deduplicationKey, {
      promise: requestPromise,
      timestamp: Date.now(),
      context,
    });

    // Clean up after completion
    requestPromise.finally(() => {
      this.requestDeduplication.delete(deduplicationKey);
    });

    return requestPromise;
  }

  private async executeApiCall(
    funcName: ApiFunction,
    cookies: string,
    forceRefresh: boolean,
    context: string,
    priority: number
  ): Promise<any> {
    // Check cache first (unless forcing refresh)
    if (!forceRefresh) {
      const cached = await this.getOptimizedCachedData(funcName, cookies);
      if (cached) {
        console.log(`[OptimizedApi] Cache hit for ${funcName} (${context})`);
        return cached;
      }
    }

    // Check network connectivity
    try {
      await this.checkNetworkConnectivity();
    } catch (networkError) {
      // Try to return stale cache when offline
      const staleCache = await this.getOptimizedCachedData(funcName, cookies, true);
      if (staleCache) {
        console.log(`[OptimizedApi] Returning stale cache for ${funcName} due to network unavailability`);
        return staleCache;
      }
      throw networkError;
    }

    // Make API call with optimized retry logic
    const result = await this.optimizedRetry(
      () => this.makeApiCall(funcName, cookies),
      funcName,
      context
    );

    // Cache successful response with metadata
    await this.setOptimizedCachedData(funcName, cookies, result);

    return result;
  }

  private async getOptimizedCachedData(
    funcName: ApiFunction,
    cookies: string,
    allowStale: boolean = false
  ): Promise<any | null> {
    try {
      const cacheKey = this.getCacheKey(funcName, cookies);
      const cached = await AsyncStorage.getItem(cacheKey);

      if (!cached) return null;

      const entry: OptimizedCacheEntry = JSON.parse(cached);
      const age = Date.now() - entry.timestamp;

      // Update access metadata
      entry.accessCount++;
      entry.lastAccessed = Date.now();
      await AsyncStorage.setItem(cacheKey, JSON.stringify(entry));

      // Progressive cache validation
      if (age <= PROGRESSIVE_CACHE_DURATION.fresh) {
        console.log(`[OptimizedApi] Fresh cache hit for ${funcName} (age: ${Math.round(age / 1000)}s)`);
        return entry.data;
      }

      if (age <= PROGRESSIVE_CACHE_DURATION.stale) {
        if (allowStale) {
          console.log(`[OptimizedApi] Stale cache hit for ${funcName} (age: ${Math.round(age / 1000)}s)`);
          return entry.data;
        }
        // For stale data, trigger background refresh
        this.triggerBackgroundRefresh(funcName, cookies);
        return entry.data;
      }

      if (age <= PROGRESSIVE_CACHE_DURATION.veryStale && allowStale) {
        console.log(`[OptimizedApi] Very stale cache hit for ${funcName} (age: ${Math.round(age / 1000)}s) - offline mode`);
        return entry.data;
      }

      // Cache expired, remove it
      await AsyncStorage.removeItem(cacheKey);
      return null;
    } catch (error) {
      console.warn(`[OptimizedApi] Cache read error for ${funcName}:`, error);
      return null;
    }
  }

  private async setOptimizedCachedData(funcName: ApiFunction, cookies: string, data: any): Promise<void> {
    try {
      const cacheKey = this.getCacheKey(funcName, cookies);
      const dataString = JSON.stringify(data);
      
      const entry: OptimizedCacheEntry = {
        data,
        timestamp: Date.now(),
        version: 1,
        size: dataString.length,
        accessCount: 1,
        lastAccessed: Date.now(),
      };

      await AsyncStorage.setItem(cacheKey, JSON.stringify(entry));
      console.log(`[OptimizedApi] Cached ${funcName} (${Math.round(dataString.length / 1024)}KB)`);
    } catch (error) {
      console.warn(`[OptimizedApi] Cache write error for ${funcName}:`, error);
    }
  }

  private async makeApiCall(funcName: ApiFunction, cookies: string): Promise<any> {
    const apiFunctions = {
      userInfo: getUserInfo,
      attendance: getAttendance,
      marks: getMarks,
      timetable: getTimetable,
      calendar: getCalendar,
      course: getCourse,
    };

    const apiFunction = apiFunctions[funcName];
    if (!apiFunction) {
      throw new Error(`Unknown API function: ${funcName}`);
    }

    const response = await apiFunction(cookies);

    // Check for API-level errors
    if ((response as any)?.error) {
      throw new Error(String((response as any).errorReason || 'API returned an error'));
    }

    return response;
  }

  private async optimizedRetry<T>(
    operation: () => Promise<T>,
    funcName: ApiFunction,
    context: string,
    maxRetries: number = 3
  ): Promise<T> {
    let lastError: any;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const result = await operation();
        if (attempt > 1) {
          console.log(`[OptimizedApi] ${funcName} (${context}) succeeded on attempt ${attempt}`);
        }
        return result;
      } catch (error) {
        lastError = error;

        // Don't retry on authentication errors or client errors
        if (error instanceof Error && error.message.includes('401')) {
          throw error;
        }

        if (attempt === maxRetries) {
          console.error(`[OptimizedApi] ${funcName} (${context}) failed after ${maxRetries} attempts`);
          break;
        }

        // Adaptive backoff based on error type and attempt
        const backoffMs = this.calculateBackoff(attempt, error);
        console.warn(`[OptimizedApi] ${funcName} (${context}) failed on attempt ${attempt}, retrying in ${backoffMs}ms...`);
        await new Promise(resolve => setTimeout(resolve, backoffMs));
      }
    }

    throw lastError;
  }

  private calculateBackoff(attempt: number, error: any): number {
    // Base exponential backoff
    let backoffMs = Math.min(1000 * Math.pow(2, attempt - 1), 8000);
    
    // Adjust based on error type
    if (error?.message?.includes('timeout')) {
      backoffMs *= 1.5; // Longer backoff for timeouts
    } else if (error?.message?.includes('network')) {
      backoffMs *= 2; // Much longer backoff for network errors
    }

    return Math.min(backoffMs, 10000); // Cap at 10 seconds
  }

  private async checkNetworkConnectivity(): Promise<void> {
    const netState = await NetInfo.fetch();
    if (!netState.isConnected || netState.isInternetReachable === false) {
      throw new Error('Network connection failed');
    }
  }

  private getCacheKey(funcName: ApiFunction, cookies: string): string {
    const hash = Buffer.from(cookies).toString('base64').slice(0, 8);
    return `optimized_api_cache_${funcName}_${hash}`;
  }

  private getDeduplicationKey(funcName: ApiFunction, cookies: string, forceRefresh: boolean, context: string): string {
    const hash = Buffer.from(cookies).toString('base64').slice(0, 8);
    return `${funcName}_${hash}_${forceRefresh}_${context}`;
  }

  private async triggerBackgroundRefresh(funcName: ApiFunction, cookies: string): Promise<void> {
    // Trigger background refresh for stale data without blocking
    setTimeout(async () => {
      try {
        console.log(`[OptimizedApi] Background refresh for ${funcName}`);
        const result = await this.makeApiCall(funcName, cookies);
        await this.setOptimizedCachedData(funcName, cookies, result);
      } catch (error) {
        console.warn(`[OptimizedApi] Background refresh failed for ${funcName}:`, error);
      }
    }, 0);
  }

  private cleanupDeduplication(): void {
    const now = Date.now();
    for (const [key, entry] of this.requestDeduplication.entries()) {
      if (now - entry.timestamp > this.DEDUPLICATION_TIMEOUT) {
        this.requestDeduplication.delete(key);
      }
    }
  }

  // Batch processing for multiple requests
  async batchCallApi(requests: Array<{
    funcName: ApiFunction;
    cookies: string;
    forceRefresh?: boolean;
    context?: string;
    priority?: number;
  }>): Promise<any[]> {
    const promises = requests.map((req, index) => 
      this.callApi(
        req.funcName,
        req.cookies,
        req.forceRefresh || false,
        req.context || `batch-${index}`,
        req.priority || 0
      )
    );

    return Promise.all(promises);
  }

  // Cache management utilities
  async clearCache(cookies?: string): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter(key => key.startsWith('optimized_api_cache_'));

      if (cookies) {
        const hash = Buffer.from(cookies).toString('base64').slice(0, 8);
        const userCacheKeys = cacheKeys.filter(key => key.includes(hash));
        await AsyncStorage.multiRemove(userCacheKeys);
        console.log(`[OptimizedApi] Cleared cache for user (${userCacheKeys.length} entries)`);
      } else {
        await AsyncStorage.multiRemove(cacheKeys);
        console.log(`[OptimizedApi] Cleared all cache (${cacheKeys.length} entries)`);
      }
    } catch (error) {
      console.warn('[OptimizedApi] Error clearing cache:', error);
    }
  }

  async getCacheStats(cookies: string): Promise<Record<string, any>> {
    const stats: Record<string, any> = {};

    for (const funcName of Object.keys(OPTIMIZED_CACHE_DURATION) as ApiFunction[]) {
      try {
        const cacheKey = this.getCacheKey(funcName, cookies);
        const cached = await AsyncStorage.getItem(cacheKey);

        if (cached) {
          const entry: OptimizedCacheEntry = JSON.parse(cached);
          stats[funcName] = {
            age: Date.now() - entry.timestamp,
            size: entry.size,
            accessCount: entry.accessCount,
            lastAccessed: entry.lastAccessed,
            version: entry.version,
          };
        }
      } catch (error) {
        console.warn(`[OptimizedApi] Error getting cache stats for ${funcName}:`, error);
      }
    }

    return stats;
  }
}

// Export optimized API methods
export const OptimizedAcademiaApi = {
  getUserInfo: (cookies: string, forceRefresh?: boolean, context?: string) =>
    OptimizedApiClient.getInstance().callApi('userInfo', cookies, forceRefresh, context),
  
  getAttendance: (cookies: string, forceRefresh?: boolean, context?: string) =>
    OptimizedApiClient.getInstance().callApi('attendance', cookies, forceRefresh, context),
  
  getMarks: (cookies: string, forceRefresh?: boolean, context?: string) =>
    OptimizedApiClient.getInstance().callApi('marks', cookies, forceRefresh, context),
  
  getTimetable: (cookies: string, forceRefresh?: boolean, context?: string) =>
    OptimizedApiClient.getInstance().callApi('timetable', cookies, forceRefresh, context),
  
  getCalendar: (cookies: string, forceRefresh?: boolean, context?: string) =>
    OptimizedApiClient.getInstance().callApi('calendar', cookies, forceRefresh, context),
  
  getCourse: (cookies: string, forceRefresh?: boolean, context?: string) =>
    OptimizedApiClient.getInstance().callApi('course', cookies, forceRefresh, context),

  // Batch operations
  batchCall: (requests: Array<{
    funcName: ApiFunction;
    cookies: string;
    forceRefresh?: boolean;
    context?: string;
    priority?: number;
  }>) => OptimizedApiClient.getInstance().batchCallApi(requests),

  // Cache management
  clearCache: (cookies?: string) => OptimizedApiClient.getInstance().clearCache(cookies),
  getCacheStats: (cookies: string) => OptimizedApiClient.getInstance().getCacheStats(cookies),
};

export { OptimizedApiClient };

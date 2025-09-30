import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@state/auth/AuthContext';
import { OptimizedAcademiaApi } from '@api/optimizedClient';
import { ApiError, NetworkError } from '@api/client';

// Enhanced query configuration with progressive loading
const OPTIMIZED_QUERY_CONFIG = {
  userInfo: {
    staleTime: 24 * 60 * 60 * 1000, // 24 hours
    gcTime: 24 * 60 * 60 * 1000, // 24 hours (renamed from cacheTime)
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false as const,
    retry: (failureCount: number, error: any) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 2;
    },
  },
  attendance: {
    staleTime: 15 * 60 * 1000, // 15 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes (renamed from cacheTime)
    refetchOnMount: false,
    refetchOnReconnect: true, // pick up changes after network returns
    refetchOnWindowFocus: false,
    refetchInterval: false as const,
    retry: (failureCount: number, error: any) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 3;
    },
  },
  marks: {
    staleTime: 4 * 60 * 60 * 1000, // 4 hours
    gcTime: 8 * 60 * 60 * 1000, // 8 hours (renamed from cacheTime)
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false as const,
    retry: (failureCount: number, error: any) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 2;
    },
  },
  timetable: {
    staleTime: 12 * 60 * 60 * 1000, // 12 hours
    gcTime: 24 * 60 * 60 * 1000, // 24 hours (renamed from cacheTime)
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false as const,
    retry: (failureCount: number, error: any) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 2;
    },
  },
  calendar: {
    staleTime: 6 * 60 * 60 * 1000, // 6 hours
    gcTime: 12 * 60 * 60 * 1000, // 12 hours (renamed from cacheTime)
    refetchOnMount: false,
    refetchOnReconnect: true, // calendar can miss updates while offline
    refetchOnWindowFocus: false,
    refetchInterval: false as const,
    retry: (failureCount: number, error: any) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 3; // More retries for calendar due to timeout issues
    },
  },
  course: {
    staleTime: 24 * 60 * 60 * 1000, // 24 hours
    gcTime: 48 * 60 * 60 * 1000, // 48 hours (renamed from cacheTime)
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false as const,
    retry: (failureCount: number, error: any) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 2;
    },
  },
};

// Progressive loading states
export enum LoadingState {
  IDLE = 'idle',
  LOADING_CACHE = 'loading_cache',
  LOADING_FRESH = 'loading_fresh',
  LOADING_BACKGROUND = 'loading_background',
  SUCCESS = 'success',
  ERROR = 'error',
}

export interface ProgressiveQueryResult<T> {
  data: T | undefined;
  isLoading: boolean;
  isFetching: boolean;
  isStale: boolean;
  isError: boolean;
  error: any;
  loadingState: LoadingState;
  refetch: () => Promise<any>;
  invalidate: () => Promise<void>;
  lastUpdated: number | null;
  cacheAge: number | null;
}

// Enhanced query hooks with progressive loading
export function useOptimizedUserInfoQuery(forceRefresh: boolean = false): ProgressiveQueryResult<any> {
  const { cookies } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['optimized_userInfo', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await OptimizedAcademiaApi.getUserInfo(cookies, forceRefresh, 'userInfo-query');
      // Handle different possible response structures
      return (data as any).userInfo || data || {};
    },
    enabled: Boolean(cookies),
    ...OPTIMIZED_QUERY_CONFIG.userInfo,
  });

  return {
    ...query,
    loadingState: getLoadingState(query),
    lastUpdated: query.dataUpdatedAt,
    cacheAge: query.dataUpdatedAt ? Date.now() - query.dataUpdatedAt : null,
    invalidate: () => queryClient.invalidateQueries({ queryKey: ['optimized_userInfo', cookies] }),
  };
}

export function useOptimizedAttendanceQuery(forceRefresh: boolean = false): ProgressiveQueryResult<any> {
  const { cookies } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['optimized_attendance', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await OptimizedAcademiaApi.getAttendance(cookies, forceRefresh, 'attendance-query');
      // Handle different possible response structures
      return (data as any).attendance || data || [];
    },
    enabled: Boolean(cookies),
    ...OPTIMIZED_QUERY_CONFIG.attendance,
  });

  return {
    ...query,
    loadingState: getLoadingState(query),
    lastUpdated: query.dataUpdatedAt,
    cacheAge: query.dataUpdatedAt ? Date.now() - query.dataUpdatedAt : null,
    invalidate: () => queryClient.invalidateQueries({ queryKey: ['optimized_attendance', cookies] }),
  };
}

export function useOptimizedMarksQuery(forceRefresh: boolean = false): ProgressiveQueryResult<any> {
  const { cookies } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['optimized_marks', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await OptimizedAcademiaApi.getMarks(cookies, forceRefresh, 'marks-query');
      // Handle different possible response structures
      return (data as any).markList || (data as any).marks || data || [];
    },
    enabled: Boolean(cookies),
    ...OPTIMIZED_QUERY_CONFIG.marks,
  });

  return {
    ...query,
    loadingState: getLoadingState(query),
    lastUpdated: query.dataUpdatedAt,
    cacheAge: query.dataUpdatedAt ? Date.now() - query.dataUpdatedAt : null,
    invalidate: () => queryClient.invalidateQueries({ queryKey: ['optimized_marks', cookies] }),
  };
}

export function useOptimizedTimetableQuery(forceRefresh: boolean = false): ProgressiveQueryResult<any> {
  const { cookies } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['optimized_timetable', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await OptimizedAcademiaApi.getTimetable(cookies, forceRefresh, 'timetable-query');
      // Handle different possible response structures
      return (data as any).timetable || data || [];
    },
    enabled: Boolean(cookies),
    ...OPTIMIZED_QUERY_CONFIG.timetable,
  });

  return {
    ...query,
    loadingState: getLoadingState(query),
    lastUpdated: query.dataUpdatedAt,
    cacheAge: query.dataUpdatedAt ? Date.now() - query.dataUpdatedAt : null,
    invalidate: () => queryClient.invalidateQueries({ queryKey: ['optimized_timetable', cookies] }),
  };
}

export function useOptimizedCalendarQuery(forceRefresh: boolean = false): ProgressiveQueryResult<any> {
  const { cookies } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['optimized_calendar', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await OptimizedAcademiaApi.getCalendar(cookies, forceRefresh, 'calendar-query');
      // Handle different possible response structures
      return (data as any).calendar || data || [];
    },
    enabled: Boolean(cookies),
    ...OPTIMIZED_QUERY_CONFIG.calendar,
  });

  return {
    ...query,
    loadingState: getLoadingState(query),
    lastUpdated: query.dataUpdatedAt,
    cacheAge: query.dataUpdatedAt ? Date.now() - query.dataUpdatedAt : null,
    invalidate: () => queryClient.invalidateQueries({ queryKey: ['optimized_calendar', cookies] }),
  };
}

export function useOptimizedCourseQuery(forceRefresh: boolean = false): ProgressiveQueryResult<any> {
  const { cookies } = useAuth();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['optimized_course', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await OptimizedAcademiaApi.getCourse(cookies, forceRefresh, 'course-query');
      // Handle different possible response structures
      return (data as any).courseList || (data as any).course || data || [];
    },
    enabled: Boolean(cookies),
    ...OPTIMIZED_QUERY_CONFIG.course,
  });

  return {
    ...query,
    loadingState: getLoadingState(query),
    lastUpdated: query.dataUpdatedAt,
    cacheAge: query.dataUpdatedAt ? Date.now() - query.dataUpdatedAt : null,
    invalidate: () => queryClient.invalidateQueries({ queryKey: ['optimized_course', cookies] }),
  };
}

// Batch query hook for loading multiple resources at once
export function useOptimizedBatchQuery(queries: Array<{
  key: string;
  funcName: 'userInfo' | 'attendance' | 'marks' | 'timetable' | 'calendar' | 'course';
  forceRefresh?: boolean;
}>) {
  const { cookies } = useAuth();
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: ['optimized_batch', cookies, queries.map(q => `${q.key}-${q.funcName}-${q.forceRefresh}`)],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      
      const requests = queries.map(q => ({
        funcName: q.funcName as any,
        cookies,
        forceRefresh: q.forceRefresh || false,
        context: `batch-${q.key}`,
        priority: 0,
      }));

      const results = await OptimizedAcademiaApi.batchCall(requests);
      
      // Transform results to match individual query structure
      const transformedResults: Record<string, any> = {};
      queries.forEach((q, index) => {
        const result = results[index];
        // Map the correct property names based on the API response structure
        const propertyMap: Record<string, string> = {
          'userInfo': 'userInfo',
          'attendance': 'attendance',
          'marks': 'markList',
          'timetable': 'timetable',
          'calendar': 'calendar',
          'course': 'courseList',
        };
        const propertyName = propertyMap[q.funcName] || q.funcName;
        transformedResults[q.key] = (result as any)[propertyName];
      });

      return transformedResults;
    },
    enabled: Boolean(cookies) && queries.length > 0,
    staleTime: Math.min(...queries.map(q => OPTIMIZED_QUERY_CONFIG[q.funcName].staleTime)),
    gcTime: Math.min(...queries.map(q => OPTIMIZED_QUERY_CONFIG[q.funcName].gcTime)),
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false as const,
    retry: (failureCount: number, error: any) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 2;
    },
  });
}

// Helper function to determine loading state
function getLoadingState(query: any): LoadingState {
  if (query.isError) return LoadingState.ERROR;
  if (query.isLoading) return LoadingState.LOADING_CACHE;
  if (query.isFetching && !query.isLoading) return LoadingState.LOADING_FRESH;
  if (query.isStale && !query.isFetching) return LoadingState.LOADING_BACKGROUND;
  if (query.data) return LoadingState.SUCCESS;
  return LoadingState.IDLE;
}

// Enhanced refresh utilities
export function useOptimizedRefresh() {
  const queryClient = useQueryClient();
  const { cookies } = useAuth();

  const refreshQuery = async (queryKey: string, forceRefresh: boolean = true) => {
    if (!cookies) return;
    
    // Create timeout promise for 30 seconds (aligned with loading state)
    const timeoutPromise = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Refresh operation timed out after 30 seconds')), 30000);
    });
    
    // Create refresh promise
    const refreshPromise = (async () => {
      // Invalidate and refetch with optimized API
      await queryClient.invalidateQueries({ queryKey: [queryKey, cookies] });
      await queryClient.refetchQueries({ queryKey: [queryKey, cookies] });
    })();
    
    // Race between refresh and timeout
    await Promise.race([refreshPromise, timeoutPromise]);
  };

  const refreshAll = async (forceRefresh: boolean = true) => {
    if (!cookies) return;
    
    const queries = [
      'optimized_userInfo',
      'optimized_attendance', 
      'optimized_marks',
      'optimized_timetable',
      'optimized_calendar',
      'optimized_course',
    ];

    // Batch refresh all queries
    await Promise.all(
      queries.map(queryKey => refreshQuery(queryKey, forceRefresh))
    );
  };

  const clearAllCache = async () => {
    await OptimizedAcademiaApi.clearCache(cookies || undefined);
    queryClient.clear();
  };

  const getCacheStats = async () => {
    if (!cookies) return {};
    return await OptimizedAcademiaApi.getCacheStats(cookies);
  };

  return {
    refreshQuery,
    refreshAll,
    clearAllCache,
    getCacheStats,
  };
}

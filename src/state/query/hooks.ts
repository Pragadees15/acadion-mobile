import {useQuery} from '@tanstack/react-query';
import {AcademiaApi, ApiError, NetworkError} from '@api/client';
import {useAuth} from '@state/auth/AuthContext';

export function useTimetableQuery(forceRefresh: boolean = false) {
  const {cookies} = useAuth();
  return useQuery({
    queryKey: ['timetable', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await AcademiaApi.getTimetable(cookies, forceRefresh);
      return (data as any).timetable;
    },
    enabled: Boolean(cookies),
    staleTime: 1000 * 60 * 60 * 24 * 7, // 7 days - very stable, semester-based
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false,
    refetchIntervalInBackground: false,
    retry: (failureCount, error) => {
      // Don't retry on authentication errors
      if (error instanceof ApiError && error.statusCode === 401) return false;
      // Don't retry on network errors (already handled by API client)
      if (error instanceof NetworkError) return false;
      // Retry up to 2 times for other errors
      return failureCount < 2;
    },
  });
}

export function useAttendanceQuery(forceRefresh: boolean = false) {
  const {cookies} = useAuth();
  return useQuery({
    queryKey: ['attendance', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await AcademiaApi.getAttendance(cookies, forceRefresh);
      return (data as any).attendance;
    },
    enabled: Boolean(cookies),
    staleTime: 1000 * 60 * 60 * 2, // 2 hours - changes frequently after classes
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false,
    refetchIntervalInBackground: false,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 2;
    },
  });
}

export function useMarksQuery(forceRefresh: boolean = false) {
  const {cookies} = useAuth();
  return useQuery({
    queryKey: ['marks', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await AcademiaApi.getMarks(cookies, forceRefresh);
      return (data as any).markList;
    },
    enabled: Boolean(cookies),
    staleTime: 1000 * 60 * 60 * 24, // 1 day - changes after exams/assignments
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false,
    refetchIntervalInBackground: false,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 2;
    },
  });
}

export function useUserInfoQuery(forceRefresh: boolean = false) {
  const {cookies} = useAuth();
  return useQuery({
    queryKey: ['userInfo', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await AcademiaApi.getUserInfo(cookies, forceRefresh);
      return (data as any).userInfo;
    },
    enabled: Boolean(cookies),
    staleTime: 1000 * 60 * 60 * 24 * 7, // 7 days - very stable, rarely changes
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false,
    refetchIntervalInBackground: false,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 2;
    },
  });
}

export function useCourseQuery(forceRefresh: boolean = false) {
  const {cookies} = useAuth();
  return useQuery({
    queryKey: ['course', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await AcademiaApi.getCourse(cookies, forceRefresh);
      return (data as any).courseList;
    },
    enabled: Boolean(cookies),
    staleTime: 1000 * 60 * 60 * 24 * 14, // 14 days - very stable, semester-based
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false,
    refetchIntervalInBackground: false,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 2;
    },
  });
}

export function useCalendarQuery(forceRefresh: boolean = false) {
  const {cookies} = useAuth();
  return useQuery({
    queryKey: ['calendar', cookies],
    queryFn: async () => {
      if (!cookies) throw new ApiError('Not authenticated');
      const data = await AcademiaApi.getCalendar(cookies, forceRefresh);
      return (data as any).calendar;
    },
    enabled: Boolean(cookies),
    staleTime: 1000 * 60 * 60 * 24 * 3, // 3 days - moderately stable, monthly updates
    refetchOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    refetchInterval: false,
    refetchIntervalInBackground: false,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.statusCode === 401) return false;
      if (error instanceof NetworkError) return false;
      return failureCount < 2;
    },
  });
}



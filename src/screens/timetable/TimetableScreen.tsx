import React, {useCallback, useEffect, useMemo, useState, useRef, memo} from 'react';
import {FlatList, RefreshControl, View, useWindowDimensions, Pressable, ScrollView, StatusBar, Platform} from 'react-native';
import {IconButton, Text, useTheme, Surface, Button, Chip, Badge, SegmentedButtons, Snackbar} from 'react-native-paper';
import Animated, {
  FadeInDown, 
  FadeInUp, 
  SlideInRight, 
  FadeInLeft,
  BounceIn,
  ZoomIn,
  SlideInDown,
  FadeOut,
  ReduceMotion,
} from 'react-native-reanimated';
import {AnimatedListItem, AppHeader, DecorBackground, GlassCard, InfoRow} from '@components';
import {useOptimizedAttendanceQuery, useOptimizedCalendarQuery, useOptimizedTimetableQuery, useOptimizedRefresh} from '@state/query/optimizedHooks';
import {useAuth} from '@state/auth/AuthContext';
import {AcademiaApi} from '@api/client';
import {isOptional as isClassOptional, loadOptionalMap, saveOptionalMap, classKey} from '@utils/optionalHours';
import {forceRescheduleToday} from '../../bg/notifications';
import {
  useNetworkState,
  categorizeError,
  getErrorMessage,
  logError,
} from '../../utils';
import {colors, spacing, borderRadius, typography} from '../../theme/designSystem';
import {toRelativeTime} from '@utils/time';
import {
  Calendar,
  Clock,
  MapPin,
  BookOpen,
  Users,
  Target,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Zap,
  ChevronDown,
  MoreHorizontal,
  Sparkles,
  TrendingUp,
  TrendingDown,
  CheckCircle,
  AlertTriangle,
  Info,
  X,
  Loader,
} from 'lucide-react-native';

type DaySchedule = {
  dayOrder: string;
  class: {
    slot: string;
    isClass: boolean;
    courseTitle?: string;
    courseCode?: string;
    courseType?: string;
    courseCategory?: string;
    courseRoomNo?: string;
    time: string;
  }[];
};

type AttendanceItem = {
  courseCode: string;
  courseTitle: string;
  courseCategory: string;
  courseFaculty: string;
  courseSlot: string;
  courseConducted: number;
  courseAbsent: number;
  courseAttendance: string; // e.g. "92%"
  courseAttendanceStatus?: {status?: string; classes?: number};
};

type CalendarDay = {
  date?: string | number;
  day?: string;
  event?: string;
  dayOrder?: string | number;
};

type CalendarMonth = {
  month?: string; // e.g. "Aug '25"
  days?: CalendarDay[];
};

// Premium Apple design system with enhanced dark mode
const getAppleColors = (isDark: boolean) => ({
  // System colors - Apple's official color palette
  systemBlue: '#007AFF',
  systemGreen: '#34C759',
  systemIndigo: '#5856D6',
  systemOrange: '#FF9500',
  systemPink: '#FF2D92',
  systemPurple: '#AF52DE',
  systemRed: '#FF3B30',
  systemTeal: '#5AC8FA',
  systemYellow: '#FFCC00',
  
  // Enhanced gray scale for premium feel
  systemGray: isDark ? '#8E8E93' : '#8E8E93',
  systemGray2: isDark ? '#636366' : '#AEAEB2',
  systemGray3: isDark ? '#48484A' : '#C7C7CC',
  systemGray4: isDark ? '#3A3A3C' : '#D1D1D6',
  systemGray5: isDark ? '#2C2C2E' : '#E5E5EA',
  systemGray6: isDark ? '#1C1C1E' : '#F2F2F7',
  
  // Premium background colors with better contrast
  systemBackground: isDark ? '#000000' : '#FFFFFF',
  systemBackgroundSecondary: isDark ? '#1C1C1E' : '#F8F9FA',
  systemBackgroundTertiary: isDark ? '#2C2C2E' : '#FFFFFF',
  systemBackgroundElevated: isDark ? '#1C1C1E' : '#FFFFFF',
  systemBackgroundElevatedSecondary: isDark ? '#2C2C2E' : '#F8F9FA',
  
  // Enhanced label colors for better readability
  label: isDark ? '#FFFFFF' : '#000000',
  labelSecondary: isDark ? '#EBEBF5' : '#3C3C43',
  labelTertiary: isDark ? '#EBEBF599' : '#3C3C4399',
  labelQuaternary: isDark ? '#EBEBF566' : '#3C3C4366',
  
  // Refined separator and fill colors
  separator: isDark ? '#38383A' : '#3C3C434A',
  separatorOpaque: isDark ? '#38383A' : '#C6C6C8',
  fill: isDark ? '#78788033' : '#78788033',
  fillSecondary: isDark ? '#78788028' : '#78788028',
  fillTertiary: isDark ? '#7878801F' : '#7878801F',
  fillQuaternary: isDark ? '#78788014' : '#78788014',
  
  // Premium card and surface colors
  cardBackground: isDark ? '#1C1C1E' : '#FFFFFF',
  cardBackgroundSecondary: isDark ? '#2C2C2E' : '#F8F9FA',
  cardBorder: isDark ? '#38383A' : '#E5E5EA',
  
  // Enhanced status colors with better contrast
  success: isDark ? '#30D158' : '#34C759',
  warning: isDark ? '#FF9F0A' : '#FF9500',
  error: isDark ? '#FF453A' : '#FF3B30',
  info: isDark ? '#64D2FF' : '#007AFF',
  
  // Premium accent colors
  accent: isDark ? '#007AFF' : '#007AFF',
  accentSecondary: isDark ? '#5AC8FA' : '#5AC8FA',
  
  // Glass morphism colors
  glassBackground: isDark ? 'rgba(28, 28, 30, 0.8)' : 'rgba(255, 255, 255, 0.8)',
  glassBorder: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
});

// Premium Apple spacing system
const APPLE_SPACING = {
  xs: 4,    // 4pt - minimal spacing
  sm: 8,    // 8pt - small spacing
  md: 12,   // 12pt - medium spacing
  lg: 16,   // 16pt - large spacing
  xl: 20,   // 20pt - extra large spacing
  xxl: 24,  // 24pt - section spacing
  xxxl: 32, // 32pt - major section spacing
  huge: 40, // 40pt - page-level spacing
  massive: 48, // 48pt - hero spacing
};

// Premium Apple border radius system
const APPLE_RADIUS = {
  xs: 4,    // 4pt - small elements
  sm: 8,    // 8pt - buttons, small cards
  md: 12,   // 12pt - medium cards
  lg: 16,   // 16pt - large cards
  xl: 20,   // 20pt - extra large cards
  xxl: 24,  // 24pt - modal cards
  xxxl: 28, // 28pt - premium cards
  full: 9999, // Fully rounded
};

// Premium Apple typography system
const APPLE_TYPOGRAPHY = {
  largeTitle: { fontSize: 34, fontWeight: '700' as const, lineHeight: 41 },
  title1: { fontSize: 28, fontWeight: '700' as const, lineHeight: 34 },
  title2: { fontSize: 22, fontWeight: '700' as const, lineHeight: 28 },
  title3: { fontSize: 20, fontWeight: '600' as const, lineHeight: 25 },
  headline: { fontSize: 17, fontWeight: '600' as const, lineHeight: 22 },
  body: { fontSize: 17, fontWeight: '400' as const, lineHeight: 22 },
  callout: { fontSize: 16, fontWeight: '400' as const, lineHeight: 21 },
  subhead: { fontSize: 15, fontWeight: '400' as const, lineHeight: 20 },
  footnote: { fontSize: 13, fontWeight: '400' as const, lineHeight: 18 },
  caption1: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
  caption2: { fontSize: 11, fontWeight: '400' as const, lineHeight: 13 },
  // Premium additions
  display: { fontSize: 36, fontWeight: '800' as const, lineHeight: 42 },
  hero: { fontSize: 24, fontWeight: '700' as const, lineHeight: 30 },
};

// Spinning Loader Component using lucide-react-native

export default function TimetableScreen(): React.JSX.Element {
  const theme = useTheme();
  const {cookies} = useAuth();
  const networkState = useNetworkState();
  const { refreshQuery } = useOptimizedRefresh();
  const [days, setDays] = useState<DaySchedule[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [segment, setSegment] = useState<string>('today');
  const [calendar, setCalendar] = useState<CalendarMonth[]>([]);
  const [todayDayOrder, setTodayDayOrder] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState<number>(() => Date.now());
  const [attendance, setAttendance] = useState<AttendanceItem[]>([]);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceItem>>({});
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(0);
  const [selectedCalendarDayIdx, setSelectedCalendarDayIdx] = useState<number>(0);
  const [snackVisible, setSnackVisible] = useState(false);
  const [snackMsg, setSnackMsg] = useState('');
  const [snackType, setSnackType] = useState<'success' | 'error' | 'info' | 'warning'>('info');
  const {width} = useWindowDimensions();
  // Update relative time labels every minute
  const [relativeNow, setRelativeNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setRelativeNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  const [optionalMap, setOptionalMap] = useState<Record<string, 1>>({});
  const flatListRef = useRef<FlatList>(null);

  // Determine if we're in dark mode
  const isDark = theme.dark || theme.colors.surface === '#000000' || theme.colors.background === '#000000';
  const appleColors = getAppleColors(isDark);

  const timetableQ = useOptimizedTimetableQuery();
  const attendanceQ = useOptimizedAttendanceQuery();

  // Subtle Apple-style notification helper
  const showNotification = useCallback((message: string, type: 'success' | 'error' | 'info' | 'warning' = 'info') => {
    setSnackMsg(message);
    setSnackType(type);
    setSnackVisible(true);
    
    // Auto-dismiss after 2.5 seconds for subtle experience
    setTimeout(() => {
      setSnackVisible(false);
    }, 2500);
  }, []);

  // Loading state management
  // Removed custom LoadingState for refresh; rely on query isFetching instead

  // Build attendance map from query data
  useEffect(() => {
    const rows = (attendanceQ.data as AttendanceItem[]) || [];
    setAttendance(rows);
    const map: Record<string, AttendanceItem> = {};
    rows.forEach(r => {
      const code = String(r.courseCode ?? '').trim();
      const title = String(r.courseTitle ?? '').trim().toLowerCase();
      if (code) map[`code:${code}`] = r;
      if (title) map[`title:${title}`] = r;
    });
    setAttendanceMap(map);
  }, [attendanceQ.data]);

  const parseMonthLabel = (label?: string): {monthIndex: number | null; year: number | null} => {
    if (!label) return {monthIndex: null, year: null};
    const m = String(label).match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+'(\d{2})$/);
    if (!m) return {monthIndex: null, year: null};
    const monthsShort = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const monthIndex = monthsShort.indexOf(m[1]);
    const yy = Number(m[2]);
    const year = 2000 + (Number.isFinite(yy) ? yy : 0);
    return {monthIndex, year};
  };

  const sameYmd = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  const findTodayDayOrder = (months: CalendarMonth[]): string | null => {
    const today = new Date();
    // First pass: look for ISO/parseable dates that exactly match today
    for (const mon of months) {
      for (const d of mon.days ?? []) {
        if (typeof d?.date === 'string') {
          const dt = new Date(String(d.date));
          if (!Number.isNaN(dt.getTime()) && sameYmd(dt, today)) {
            return d?.dayOrder != null ? String(d.dayOrder) : null;
          }
        }
      }
    }
    // Second pass: rely on label month and numeric day
    for (const mon of months) {
      const {monthIndex, year} = parseMonthLabel(mon.month);
      if (monthIndex == null || year == null) continue;
      if (monthIndex !== today.getMonth() || year !== today.getFullYear()) continue;
      for (const d of mon.days ?? []) {
        const raw = d?.date as any;
        let dayNum: number | null = null;
        if (typeof raw === 'number') {
          dayNum = Number(raw);
        } else if (typeof raw === 'string') {
          const lead = raw.match(/^\s*(\d{1,2})\b/);
          if (lead && lead[1]) dayNum = Number(lead[1]);
        }
        if (dayNum != null && Number.isFinite(dayNum) && dayNum === today.getDate()) {
          return d?.dayOrder != null ? String(d.dayOrder) : null;
        }
      }
    }
    return null;
  };

  const calendarQ = useOptimizedCalendarQuery();

  useEffect(() => {
    (async () => {
      try { setOptionalMap(await loadOptionalMap()); } catch {}
    })();
  }, []);

  useEffect(() => {
    if (timetableQ.data) {
      const list = timetableQ.data as DaySchedule[];
      setDays(list);
      // Only update timestamp if this is fresh data (not cached)
      if (timetableQ.lastUpdated) {
        setLastUpdatedAt(timetableQ.lastUpdated);
      }
      setSelectedIdx(idx => Math.min(idx, Math.max(0, list.length - 1)));
    }
  }, [timetableQ.data, timetableQ.lastUpdated]);

  useEffect(() => {
    if (calendarQ.data) {
      const incoming: CalendarMonth[] = Array.isArray(calendarQ.data)
        ? (calendarQ.data as any[]).map(m => ({
            month: String(m?.month ?? ''),
            days: Array.isArray(m?.days)
              ? (m.days as any[]).map(d => ({
                  date: d?.date,
                  day: d?.day,
                  event: d?.event,
                  dayOrder: d?.dayOrder,
                }))
              : [],
          }))
        : [];
      setCalendar(incoming);
      const todayOrder = findTodayDayOrder(incoming);
      setTodayDayOrder(todayOrder);
      // Initialize month/day selection to today's month/day if present
      try {
        const today = new Date();
        const idxMonth = incoming.findIndex(m => {
          const pm = parseMonthLabel(m.month);
          return pm.monthIndex === today.getMonth() && pm.year === today.getFullYear();
        });
        if (idxMonth >= 0) {
          setSelectedMonthIdx(idxMonth);
          const monthDays = incoming[idxMonth].days ?? [];
          let idxDay = monthDays.findIndex(d => {
            const raw = d?.date as any;
            if (typeof raw === 'number') return Number(raw) === today.getDate();
            if (typeof raw === 'string') {
              const lead = raw.match(/^\s*(\d{1,2})\b/);
              if (lead && lead[1]) return Number(lead[1]) === today.getDate();
            }
            return false;
          });
          if (idxDay < 0) idxDay = 0;
          setSelectedCalendarDayIdx(Math.max(0, idxDay));
        } else {
          setSelectedMonthIdx(0);
          setSelectedCalendarDayIdx(0);
        }
      } catch {}
    }
  }, [calendarQ.data]);

  // Auto-select today's day order when available (digits-only match)
  useEffect(() => {
    if (!todayDayOrder || days.length === 0) return;
    const num = (v: any) => {
      const m = String(v ?? '').match(/\d+/);
      return m ? m[0] : '';
    };
    const target = num(todayDayOrder);
    if (!target) return;
    const idx = days.findIndex(d => num(d.dayOrder) === target);
    if (idx >= 0) setSelectedIdx(idx);
  }, [todayDayOrder, days]);

  // Tick every 30s to recompute current/next class
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // Enhanced refresh handler with offline checks and error handling
  const onRefresh = useCallback(async () => {
    if (!networkState.isConnected) {
      console.log('[Timetable] Skipping refresh - offline');
      showNotification('You\'re offline. Connect to the internet to refresh data.', 'warning');
      return;
    }

    try {
      // Use optimized refresh with timeout protection
      const refreshPromise = Promise.all([
        refreshQuery('optimized_timetable', true),
        refreshQuery('optimized_attendance', true),
        refreshQuery('optimized_calendar', true)
      ]);
      await refreshPromise;
      // Defer success toast until queries settle so UI reflects changes first
      try {
        const start = Date.now();
        while ((timetableQ.isFetching || attendanceQ.isFetching || calendarQ.isFetching) && (Date.now() - start < 1500)) {
          // eslint-disable-next-line no-await-in-loop
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      } catch {}
      showNotification('✅ Timetable refreshed successfully', 'success');
    } catch (error) {
      const appError = categorizeError(error, 'TimetableRefresh');
      const errorMessage = getErrorMessage(appError);
      showNotification(errorMessage, 'error');
      logError(appError);
    }
  }, [networkState.isConnected, refreshQuery, showNotification]);

  const selectedDay = days[selectedIdx];

  const parseTimeTokenToMinutes = (token: string): number | null => {
    // token examples: "8:30 AM", "08:30", "13:20", "8:30pm"
    const m = token.trim().match(/^(\d{1,2}):(\d{2})\s*(am|pm|AM|PM)?$/);
    if (!m) return null;
    let hh = Number(m[1]);
    const mm = Number(m[2]);
    if (!Number.isFinite(hh) || !Number.isFinite(mm)) return null;
    const mer = m[3]?.toLowerCase();
    if (mer === 'am' || mer === 'pm') {
      if (hh === 12) hh = 0; // 12am -> 0, 12pm handled below
      let minutes = hh * 60 + mm;
      if (mer === 'pm') minutes += 12 * 60;
      return minutes;
    }
    // 24h
    return hh * 60 + mm;
  };

  const parseTimeRangeToMinutes = (range: string): {start: number | null; end: number | null} => {
    const cleaned = String(range).replace(/[–—]/g, '-').replace(/to/gi, '-');
    const tokens = Array.from(cleaned.matchAll(/(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)?)/g)).map(m => m[1]);
    if (tokens.length < 2) return {start: null, end: null};
    const start = parseTimeTokenToMinutes(tokens[0]);
    const end = parseTimeTokenToMinutes(tokens[1]);
    return {start, end};
  };

  const {currentClass, nextClass} = useMemo(() => {
    const items = selectedDay?.class ?? [];
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const classItems = items; // consider every slot, not only classes
    let current: DaySchedule['class'][number] | null = null;
    let next: DaySchedule['class'][number] | null = null;
    let nextStart = Infinity;
    for (const it of classItems) {
      const {start, end} = parseTimeRangeToMinutes(it.time ?? '');
      if (start == null || end == null) continue;
      if (start <= nowMinutes && nowMinutes < end) {
        current = it;
      } else if (start > nowMinutes && start < nextStart) {
        nextStart = start;
        next = it;
      }
    }
    return {currentClass: current, nextClass: next};
  }, [selectedDay, nowTick]);

  

  const parsePercent = (value: string | number): number => {
    const num = typeof value === 'number' ? value : Number(String(value).replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(num)) return 0;
    return Math.min(Math.max(num, 0), 100);
  };

  const getAttendanceFor = (cls: DaySchedule['class'][number]) => {
    const codeKey = `code:${String(cls.courseCode ?? '').trim()}`;
    const titleKey = `title:${String(cls.courseTitle ?? '').trim().toLowerCase()}`;
    const row = attendanceMap[codeKey] || attendanceMap[titleKey];
    if (!row) return null;
    const totalConducted = Number(row.courseConducted) || 0;
    const totalAbsent = Number(row.courseAbsent) || 0;
    const totalAttended = Math.max(totalConducted - totalAbsent, 0);
    const percent = parsePercent(row.courseAttendance);
    const threshold = 75;
    const r = threshold / 100;
    const margin = Math.floor((totalAttended - r * totalConducted) / r);
    const requiredToReach = percent >= threshold ? 0 : Math.max(0, Math.ceil((r * totalConducted - totalAttended) / (1 - r)));
    return {percent, attended: totalAttended, conducted: totalConducted, margin: Math.max(margin, 0), requiredToReach, below: percent < threshold};
  };



  const canDecrement = selectedIdx > 0;
  const canIncrement = selectedIdx < Math.max(0, days.length - 1);

  const displayTodayOrder = useMemo(() => {
    if (!todayDayOrder) return null;
    const m = String(todayDayOrder).match(/\d+/)?.[0];
    // If there are no digits (e.g., '-') it's a holiday → return null so UI shows Holiday
    return m && m.length > 0 ? m : null;
  }, [todayDayOrder]);

  const getSelectedCalendarDay = (): CalendarDay | undefined => {
    const mon = calendar[selectedMonthIdx];
    return mon?.days?.[selectedCalendarDayIdx];
  };

  const applyDayOrderFromSelectedDate = useCallback(() => {
    const d = getSelectedCalendarDay();
    const order = d?.dayOrder != null ? String(d.dayOrder) : '';
    const digits = order.match(/\d+/)?.[0];
    if (!digits) return; // likely holiday or missing
    const target = digits;
    const norm = (v: any) => String(v ?? '').replace(/[^0-9]/g, '');
    const idx = days.findIndex(x => norm(x.dayOrder) === target);
    if (idx >= 0) setSelectedIdx(idx);
  }, [calendar, selectedMonthIdx, selectedCalendarDayIdx, days]);

  const decCalendarDate = useCallback(() => {
    const mon = calendar[selectedMonthIdx];
    const total = mon?.days?.length ?? 0;
    if (total === 0) return;
    if (selectedCalendarDayIdx > 0) {
      setSelectedCalendarDayIdx(i => i - 1);
      setTimeout(applyDayOrderFromSelectedDate, 0);
    } else if (selectedMonthIdx > 0) {
      const nextMonthIdx = selectedMonthIdx - 1;
      const prevDays = calendar[nextMonthIdx]?.days ?? [];
      setSelectedMonthIdx(nextMonthIdx);
      setSelectedCalendarDayIdx(Math.max(0, prevDays.length - 1));
      setTimeout(applyDayOrderFromSelectedDate, 0);
    }
  }, [calendar, selectedMonthIdx, selectedCalendarDayIdx, applyDayOrderFromSelectedDate]);

  const incCalendarDate = useCallback(() => {
    const mon = calendar[selectedMonthIdx];
    const total = mon?.days?.length ?? 0;
    if (total === 0) return;
    if (selectedCalendarDayIdx < total - 1) {
      setSelectedCalendarDayIdx(i => i + 1);
      setTimeout(applyDayOrderFromSelectedDate, 0);
    } else if (selectedMonthIdx < Math.max(0, calendar.length - 1)) {
      const nextMonthIdx = selectedMonthIdx + 1;
      setSelectedMonthIdx(nextMonthIdx);
      setSelectedCalendarDayIdx(0);
      setTimeout(applyDayOrderFromSelectedDate, 0);
    }
  }, [calendar, selectedMonthIdx, selectedCalendarDayIdx, applyDayOrderFromSelectedDate]);

  const numColumns = useMemo(() => {
    if (width >= 1280) return 4; // xl
    if (width >= 992) return 3; // lg
    if (width >= 768) return 2; // md
    return 1; // sm
  }, [width]);

  const isTodaySelected = useMemo(() => {
    if (!todayDayOrder || !selectedDay) return false;
    const normDigits = (v: any) => String(v ?? '').replace(/[^0-9]/g, '');
    return normDigits(selectedDay.dayOrder) === normDigits(todayDayOrder);
  }, [todayDayOrder, selectedDay]);

  // Precompute class time bounds once per selected day for better render performance
  const classTimeBounds = useMemo(() => {
    const items = selectedDay?.class ?? [];
    return items.map(it => {
      const {start, end} = parseTimeRangeToMinutes(String(it.time ?? ''));
      return {start, end};
    });
  }, [selectedDay]);

  // Precompute which item is current to avoid recomputation in each renderItem
  const isCurrentByIndex = useMemo(() => {
    const flags: boolean[] = [];
    if (!isTodaySelected) return flags;
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const startOfDay = 8 * 60;
    const endOfDay = 17 * 60;
    const withinWindow = nowMinutes >= startOfDay && nowMinutes <= endOfDay;
    const bounds = classTimeBounds;
    for (let i = 0; i < bounds.length; i++) {
      const b = bounds[i];
      flags[i] = Boolean(withinWindow && b.start != null && b.end != null && b.start <= nowMinutes && nowMinutes < b.end);
    }
    return flags;
  }, [classTimeBounds, isTodaySelected, nowTick]);

  // Auto-scroll to current slot (class or break) when today is selected, between 8:00–17:00
  useEffect(() => {
    if (!isTodaySelected || !selectedDay?.class || !flatListRef.current) return;

    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    const startOfDay = 8 * 60; // 08:00
    const endOfDay = 17 * 60; // 17:00
    // Only auto-scroll during daytime window to avoid jumping at night
    if (nowMinutes < startOfDay || nowMinutes > endOfDay) return;

    const classItems = selectedDay.class; // include non-class slots

    // Find current class index
    let currentClassIndex = -1;
    for (let i = 0; i < classItems.length; i++) {
      const item = classItems[i];
      const {start, end} = parseTimeRangeToMinutes(item.time ?? '');
      if (start != null && end != null && start <= nowMinutes && nowMinutes < end) {
        // Find this class in the full list
        currentClassIndex = selectedDay.class.findIndex(cls => cls === item);
        break;
      }
    }

    // If no current class, find next class
    if (currentClassIndex === -1) {
      let nextStart = Infinity;
      let nextItem: DaySchedule['class'][number] | null = null;
      for (const item of classItems) {
        const {start} = parseTimeRangeToMinutes(item.time ?? '');
        if (start != null && start > nowMinutes && start < nextStart) {
          nextStart = start;
          nextItem = item;
        }
      }
      if (nextItem) {
        currentClassIndex = selectedDay.class.findIndex(cls => cls === nextItem);
      }
    }

    // Scroll to the found class with a slight delay to ensure flatlist is ready
    if (currentClassIndex >= 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToIndex({
          index: currentClassIndex,
          animated: true,
          viewPosition: 0.2, // Show item near top of screen
        });
      }, 500);
    }
  }, [isTodaySelected, selectedDay, nowTick, parseTimeRangeToMinutes]);

  const findAttendanceFor = (cls: DaySchedule['class'][number]): AttendanceItem | null => {
    // Match by course code, and distinguish LAB for practical slots starting with 'P'
    const isPracticalSlot = String(cls.slot ?? '').trim().toUpperCase().startsWith('P');
    const row = attendance.find(i => {
      const codeMatch = String(i.courseCode ?? '').trim() === String(cls.courseCode ?? '').trim();
      if (!codeMatch) return false;
      if (isPracticalSlot) return String(i.courseSlot ?? '').toUpperCase() === 'LAB';
      return true;
    });
    return row || null;
  };

  return (
    <DecorBackground>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      
      {/* Premium Minimal Header */}
      <Animated.View
        entering={FadeInUp.delay(100)}
        style={{
          paddingHorizontal: APPLE_SPACING.xl,
          paddingTop: 8,
          paddingBottom: APPLE_SPACING.xxl,
        }}
      >
        <View>
          <AppHeader title="Timetable" onRefresh={onRefresh} edgeOffset={16} />
        </View>
        
        {/* Minimal Status Bar */}
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: APPLE_SPACING.lg,
          marginBottom: APPLE_SPACING.xl,
        }}>
          <Text style={{
            ...APPLE_TYPOGRAPHY.footnote,
            color: appleColors.labelTertiary,
          }}>
            Last updated {toRelativeTime(lastUpdatedAt)}
          </Text>
          
          {/* Today's Day Indicator */}
          <Pressable
            onPress={() => {
              if (!displayTodayOrder) return;
              const norm = (v: any) => String(v ?? '').replace(/[^0-9]/g, '');
              const idx = days.findIndex(d => norm(d.dayOrder) === String(displayTodayOrder));
              if (idx >= 0) setSelectedIdx(idx);
            }}
            disabled={!displayTodayOrder}
            style={({pressed}) => ({
              backgroundColor: displayTodayOrder ? appleColors.accent : appleColors.fillSecondary,
              borderRadius: APPLE_RADIUS.full,
              paddingVertical: APPLE_SPACING.sm,
              paddingHorizontal: APPLE_SPACING.md,
              flexDirection: 'row',
              alignItems: 'center',
              opacity: pressed ? 0.8 : 1,
              transform: [{ scale: pressed ? 0.95 : 1 }],
              borderWidth: 0.5,
              borderColor: displayTodayOrder ? appleColors.accent + '30' : appleColors.separator,
            })}
          >
            <Calendar size={12} color={displayTodayOrder ? appleColors.label : appleColors.labelSecondary} style={{marginRight: APPLE_SPACING.xs}} />
            {calendarQ.isLoading ? (
              <Loader size={12} color={displayTodayOrder ? appleColors.label : appleColors.labelSecondary} strokeWidth={1.5} />
            ) : calendarQ.isError ? (
              <Text style={{...APPLE_TYPOGRAPHY.caption2, color: appleColors.error, fontWeight: '600'}}>Failed</Text>
            ) : displayTodayOrder ? (
              <Text style={{...APPLE_TYPOGRAPHY.caption2, color: appleColors.label, fontWeight: '700'}}>Day {displayTodayOrder}</Text>
            ) : (
              <Text style={{...APPLE_TYPOGRAPHY.caption2, color: appleColors.error, fontWeight: '600'}}>Holiday</Text>
            )}
          </Pressable>
        </View>

        {/* Premium Day Selector */}
        <Animated.View 
          entering={BounceIn.delay(200)}
          style={{
            backgroundColor: appleColors.glassBackground,
            borderRadius: APPLE_RADIUS.xxxl,
            padding: APPLE_SPACING.sm,
            borderWidth: 0.5,
            borderColor: appleColors.glassBorder,
          }}
        >
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: APPLE_SPACING.lg,
            paddingVertical: APPLE_SPACING.md,
          }}>
            <Pressable
              onPress={() => setSelectedIdx(i => Math.max(0, i - 1))}
              disabled={!canDecrement}
              style={({pressed}) => ({
                backgroundColor: canDecrement ? appleColors.fill : 'transparent',
                borderRadius: APPLE_RADIUS.full,
                padding: APPLE_SPACING.md,
                opacity: pressed ? 0.7 : 1,
                transform: [{ scale: pressed ? 0.95 : 1 }],
                width: 40,
                height: 40,
                alignItems: 'center',
                justifyContent: 'center',
              })}
            >
              <ChevronLeft size={20} color={canDecrement ? appleColors.label : appleColors.labelTertiary} />
            </Pressable>
            
            <View style={{
              flex: 1,
              alignItems: 'center',
              paddingHorizontal: APPLE_SPACING.lg,
            }}>
              <Text style={{
                ...APPLE_TYPOGRAPHY.hero,
                color: appleColors.label,
                fontWeight: '700',
                letterSpacing: -0.5,
              }}>
                {selectedDay ? selectedDay.dayOrder : '-'}
              </Text>
              <Text style={{
                ...APPLE_TYPOGRAPHY.caption1,
                color: appleColors.labelTertiary,
                marginTop: 2,
              }}>
                {new Date().toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  month: 'short', 
                  day: 'numeric' 
                })}
              </Text>
            </View>
            
            <Pressable
              onPress={() => setSelectedIdx(i => Math.min(days.length - 1, i + 1))}
              disabled={!canIncrement}
              style={({pressed}) => ({
                backgroundColor: canIncrement ? appleColors.fill : 'transparent',
                borderRadius: APPLE_RADIUS.full,
                padding: APPLE_SPACING.md,
                opacity: pressed ? 0.7 : 1,
                transform: [{ scale: pressed ? 0.95 : 1 }],
                width: 40,
                height: 40,
                alignItems: 'center',
                justifyContent: 'center',
              })}
            >
              <ChevronRight size={20} color={canIncrement ? appleColors.label : appleColors.labelTertiary} />
            </Pressable>
          </View>
        </Animated.View>
      </Animated.View>

      {/* Premium Classes List */}
      <FlatList
        ref={flatListRef}
        data={selectedDay?.class ?? []}
        keyExtractor={(cls, idx) => `${selectedDay?.dayOrder ?? 'x'}-${cls.slot}-${idx}`}
        refreshControl={
          <RefreshControl 
            refreshing={timetableQ.isFetching || attendanceQ.isFetching || calendarQ.isFetching} 
            onRefresh={onRefresh}
            tintColor={appleColors.accent}
            colors={[appleColors.accent]}
          />
        }
        onScrollToIndexFailed={(info) => {
          setTimeout(() => {
            flatListRef.current?.scrollToOffset({
              offset: info.averageItemLength * info.index,
              animated: true,
            });
          }, 100);
        }}
        ListHeaderComponent={() => (
          <View style={{paddingTop: APPLE_SPACING.md}} />
        )}
        contentContainerStyle={{
          paddingBottom: APPLE_SPACING.huge,
          paddingHorizontal: APPLE_SPACING.xl,
        }}
        // Performance optimizations
        removeClippedSubviews={true}
        maxToRenderPerBatch={8}
        updateCellsBatchingPeriod={50}
        initialNumToRender={8}
        windowSize={8}
        showsVerticalScrollIndicator={false}
      renderItem={useCallback(({item, index}: {item: any; index: number}) => {
        // Determine if this slot is happening now when today's day is selected (8:00–17:00)
        const isCurrent = Boolean(isCurrentByIndex[index]);
        const attRow = findAttendanceFor(item);
        const percentNum = attRow ? parsePercent(attRow.courseAttendance) : null;
        const opt = isClassOptional(optionalMap, selectedDay?.dayOrder, {slot: item.slot, time: item.time, courseTitle: item.courseTitle});
        const hasCourse = Boolean(item.isClass && String(item.courseTitle ?? '').trim().length > 0);
        const toggleOptional = async () => {
          try {
            const key = classKey(selectedDay?.dayOrder, {slot: item.slot, time: item.time, courseTitle: item.courseTitle});
            const next = {...optionalMap};
            if (next[key]) delete next[key]; else next[key] = 1 as 1;
            setOptionalMap(next);
            await saveOptionalMap(next);
            setTimeout(async () => {
              try {
                await forceRescheduleToday();
              } catch (error) {
                console.log('[TimetableScreen] Error in delayed forceRescheduleToday:', error);
              }
            }, 500);
          } catch {}
        };

        return (
          <Animated.View
            entering={FadeInUp.delay(index * 80).springify()}
            style={{marginBottom: APPLE_SPACING.lg}}
          >
            <Pressable
              style={({pressed}) => ({
                backgroundColor: isCurrent
                  ? appleColors.accent + '12'
                  : opt
                  ? appleColors.warning + '08'
                  : appleColors.glassBackground,
                borderRadius: APPLE_RADIUS.lg,
                padding: APPLE_SPACING.md,
                  borderWidth: isCurrent ? 1.5 : opt ? 1.5 : 0.5,
                  borderColor: isCurrent
                    ? appleColors.accent
                    : opt
                    ? appleColors.warning
                    : appleColors.glassBorder,
                opacity: pressed ? 0.95 : 1,
                transform: [{ scale: pressed ? 0.98 : 1 }],
                overflow: 'hidden',
              })}
            >
              {/* Premium Header Row */}
              <View style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                marginBottom: APPLE_SPACING.sm,
                width: '100%',
              }}>
                {/* Time and Status */}
                <View style={{flex: 1, minWidth: 0}}>
                  <View style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: APPLE_SPACING.sm,
                    marginBottom: APPLE_SPACING.xs,
                    width: '100%',
                  }}>
                    <View style={{
                      backgroundColor: isCurrent ? appleColors.accent : appleColors.fillSecondary,
                      borderRadius: APPLE_RADIUS.full,
                      padding: APPLE_SPACING.xs,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}>
                      <Clock size={14} color={isCurrent ? appleColors.label : appleColors.labelSecondary} />
                    </View>
                    <View style={{flex: 1, minWidth: 0}}>
                      <Text 
                        style={{
                          ...APPLE_TYPOGRAPHY.headline,
                          color: appleColors.label,
                          fontWeight: '700',
                          letterSpacing: -0.2,
                        }}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {item.time}
                      </Text>
                      <Text 
                        style={{
                          ...APPLE_TYPOGRAPHY.caption2,
                          color: appleColors.labelTertiary,
                          marginTop: 1,
                        }}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        Slot {item.slot}
                      </Text>
                    </View>
                    {/* NOW badge moved to right cluster to avoid overlap with toggle */}
                  </View>
                </View>

                {/* Right cluster: NOW badge then optional toggle */}
                <View style={{flexDirection: 'row', alignItems: 'center', gap: APPLE_SPACING.sm}}>
                  {isCurrent && (
                    <Animated.View 
                      entering={BounceIn.springify()}
                      style={{
                        backgroundColor: appleColors.accent,
                        borderRadius: APPLE_RADIUS.full,
                        paddingHorizontal: APPLE_SPACING.xs,
                        paddingVertical: 2,
                        alignSelf: 'flex-start',
                      }}
                    >
                      <Text style={{
                        ...APPLE_TYPOGRAPHY.caption2,
                        color: appleColors.label,
                        fontWeight: '700',
                        letterSpacing: 0.2,
                      }}>
                        NOW
                      </Text>
                    </Animated.View>
                  )}
                  {hasCourse && (
                    <Pressable
                      onPress={toggleOptional}
                      style={({pressed}) => ({
                        backgroundColor: opt ? appleColors.warning + '20' : appleColors.fillSecondary,
                        borderRadius: APPLE_RADIUS.full,
                        padding: APPLE_SPACING.sm,
                        opacity: pressed ? 0.7 : 1,
                        borderWidth: 0.5,
                        borderColor: opt ? appleColors.warning + '40' : appleColors.separator,
                        width: 32,
                        height: 32,
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      })}
                    >
                      {opt ? (
                        <EyeOff size={16} color={appleColors.warning} />
                      ) : (
                        <Eye size={16} color={appleColors.labelSecondary} />
                      )}
                    </Pressable>
                  )}
                </View>
              </View>

              {/* Optional Badge */}
              {opt && (
                <Animated.View 
                  entering={BounceIn.springify()}
                  style={{
                    backgroundColor: appleColors.warning + '15',
                    borderRadius: APPLE_RADIUS.xs,
                    paddingHorizontal: APPLE_SPACING.xs,
                    paddingVertical: 2,
                    borderWidth: 0.5,
                    borderColor: appleColors.warning + '30',
                    marginBottom: APPLE_SPACING.xs,
                    alignSelf: 'flex-start',
                    maxWidth: '100%',
                  }}
                >
                  <Text style={{
                    ...APPLE_TYPOGRAPHY.caption2,
                    color: appleColors.warning,
                    fontWeight: '700',
                    letterSpacing: 0.1,
                  }}>
                    OPTIONAL
                  </Text>
                </Animated.View>
              )}

              {/* Class Content */}
              {item.isClass ? (
                <View style={{gap: APPLE_SPACING.sm, width: '100%'}}>
                  {/* Course Title */}
                  <View style={{width: '100%'}}>
                    <Text 
                      style={{
                        ...APPLE_TYPOGRAPHY.title3,
                        color: opt ? appleColors.warning : appleColors.label,
                        lineHeight: 24,
                        fontWeight: '700',
                        letterSpacing: -0.3,
                      }}
                      numberOfLines={2}
                      ellipsizeMode="tail"
                    >
                      {item.courseTitle || 'Class'}
                    </Text>
                    {item.courseCode && (
                      <Text 
                        style={{
                          ...APPLE_TYPOGRAPHY.footnote,
                          color: opt ? appleColors.warning + 'CC' : appleColors.labelSecondary,
                          marginTop: 2,
                          fontWeight: '500',
                        }}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {item.courseCode}
                      </Text>
                    )}
                  </View>

                  {/* Room Information */}
                  {item.courseRoomNo && (
                    <View style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: APPLE_SPACING.xs,
                      backgroundColor: appleColors.fillSecondary,
                      borderRadius: APPLE_RADIUS.sm,
                      paddingHorizontal: APPLE_SPACING.sm,
                      paddingVertical: APPLE_SPACING.xs,
                      alignSelf: 'flex-start',
                      maxWidth: '100%',
                      width: 'auto',
                    }}>
                      <MapPin size={14} color={appleColors.labelTertiary} />
                      <Text 
                        style={{
                          ...APPLE_TYPOGRAPHY.caption1,
                          color: appleColors.labelSecondary,
                          fontWeight: '500',
                        }}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                      >
                        {item.courseRoomNo}
                      </Text>
                    </View>
                  )}

                  {/* Premium Attendance Section */}
                  {attRow ? (() => {
                    const totalConducted = Number(attRow.courseConducted) || 0;
                    const totalAbsent = Number(attRow.courseAbsent) || 0;
                    const totalAttended = Math.max(totalConducted - totalAbsent, 0);
                    const attendancePercent = parsePercent(attRow.courseAttendance);
                    const threshold = 75;
                    
                    const r = threshold / 100;
                    const margin = Math.max(0, Math.floor((totalAttended - r * totalConducted) / r));
                    const neededToReach = attendancePercent >= threshold ? 0 : Math.max(0, Math.ceil((r * totalConducted - totalAttended) / (1 - r)));
                    
                    const isGood = attendancePercent >= 75;
                    const isAtRisk = attendancePercent >= 60 && attendancePercent < 75;
                    const isCritical = attendancePercent < 60;
                    
                    const statusColor = isGood ? appleColors.success : isAtRisk ? appleColors.warning : appleColors.error;
                    
                    return (
                      <View style={{
                        backgroundColor: appleColors.fillSecondary,
                        borderRadius: APPLE_RADIUS.lg,
                        padding: APPLE_SPACING.md,
                        borderWidth: 0.5,
                        borderColor: appleColors.separator,
                        width: '100%',
                        alignSelf: 'stretch',
                      }}>
                        {/* Premium Stats Grid */}
                        <View style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          marginBottom: APPLE_SPACING.sm,
                          width: '100%',
                        }}>
                          <View style={{alignItems: 'center', flex: 1, minWidth: 0}}>
                            <Text style={{
                              ...APPLE_TYPOGRAPHY.caption2,
                              color: appleColors.labelTertiary,
                              marginBottom: 2,
                            }}>
                              Total
                            </Text>
                            <Text style={{
                              ...APPLE_TYPOGRAPHY.headline,
                              color: appleColors.accent,
                              fontWeight: '700',
                            }}>
                              {totalConducted}
                            </Text>
                          </View>
                          <View style={{alignItems: 'center', flex: 1, minWidth: 0}}>
                            <Text style={{
                              ...APPLE_TYPOGRAPHY.caption2,
                              color: appleColors.labelTertiary,
                              marginBottom: 2,
                            }}>
                              Attended
                            </Text>
                            <Text style={{
                              ...APPLE_TYPOGRAPHY.headline,
                              color: appleColors.success,
                              fontWeight: '700',
                            }}>
                              {totalAttended}
                            </Text>
                          </View>
                          <View style={{alignItems: 'center', flex: 1, minWidth: 0}}>
                            <Text style={{
                              ...APPLE_TYPOGRAPHY.caption2,
                              color: appleColors.labelTertiary,
                              marginBottom: 2,
                            }}>
                              Absent
                            </Text>
                            <Text style={{
                              ...APPLE_TYPOGRAPHY.headline,
                              color: appleColors.error,
                              fontWeight: '700',
                            }}>
                              {totalAbsent}
                            </Text>
                          </View>
                          <View style={{alignItems: 'center', flex: 1, minWidth: 0}}>
                            <Text style={{
                              ...APPLE_TYPOGRAPHY.caption2,
                              color: appleColors.labelTertiary,
                              marginBottom: 2,
                            }}>
                              %
                            </Text>
                            <Text style={{
                              ...APPLE_TYPOGRAPHY.headline,
                              color: statusColor,
                              fontWeight: '700',
                            }}>
                              {attendancePercent}%
                            </Text>
                          </View>
                        </View>

                        {/* Premium Status Message */}
                        {margin > 0 ? (
                          <View style={{
                            backgroundColor: appleColors.success + '12',
                            borderRadius: APPLE_RADIUS.sm,
                            paddingVertical: APPLE_SPACING.sm,
                            paddingHorizontal: APPLE_SPACING.md,
                            borderWidth: 0.5,
                            borderColor: appleColors.success + '30',
                            alignItems: 'center',
                            width: '100%',
                            alignSelf: 'stretch',
                          }}>
                            <Text 
                              style={{
                                ...APPLE_TYPOGRAPHY.caption2,
                                color: appleColors.success,
                                fontWeight: '600',
                                textAlign: 'center',
                              }}
                              numberOfLines={2}
                              ellipsizeMode="tail"
                            >
                              🎯 Can miss {margin} more class{margin !== 1 ? 'es' : ''}
                            </Text>
                          </View>
                        ) : neededToReach > 0 ? (
                          <View style={{
                            backgroundColor: appleColors.warning + '12',
                            borderRadius: APPLE_RADIUS.sm,
                            paddingVertical: APPLE_SPACING.sm,
                            paddingHorizontal: APPLE_SPACING.md,
                            borderWidth: 0.5,
                            borderColor: appleColors.warning + '30',
                            alignItems: 'center',
                            width: '100%',
                            alignSelf: 'stretch',
                          }}>
                            <Text 
                              style={{
                                ...APPLE_TYPOGRAPHY.caption2,
                                color: appleColors.warning,
                                fontWeight: '600',
                                textAlign: 'center',
                              }}
                              numberOfLines={2}
                              ellipsizeMode="tail"
                            >
                              ⚡ Need {neededToReach} more class{neededToReach !== 1 ? 'es' : ''}
                            </Text>
                          </View>
                        ) : attendancePercent >= 100 ? (
                          <View style={{
                            backgroundColor: appleColors.success + '12',
                            borderRadius: APPLE_RADIUS.sm,
                            paddingVertical: APPLE_SPACING.sm,
                            paddingHorizontal: APPLE_SPACING.md,
                            borderWidth: 0.5,
                            borderColor: appleColors.success + '30',
                            alignItems: 'center',
                            width: '100%',
                            alignSelf: 'stretch',
                          }}>
                            <Text 
                              style={{
                                ...APPLE_TYPOGRAPHY.caption2,
                                color: appleColors.success,
                                fontWeight: '600',
                                textAlign: 'center',
                              }}
                              numberOfLines={1}
                              ellipsizeMode="tail"
                            >
                              🏆 Perfect attendance!
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    );
                  })() : (
                    <View style={{
                      backgroundColor: appleColors.fillSecondary,
                      borderRadius: APPLE_RADIUS.sm,
                      padding: APPLE_SPACING.sm,
                      borderWidth: 0.5,
                      borderColor: appleColors.separator,
                      alignItems: 'center',
                      width: '100%',
                      alignSelf: 'stretch',
                    }}>
                      {attendanceQ.isError ? (
                        <Text 
                          style={{
                            ...APPLE_TYPOGRAPHY.caption2,
                            color: appleColors.error,
                            fontWeight: '600',
                          }}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          Failed to load attendance
                        </Text>
                      ) : (
                        <Text 
                          style={{
                            ...APPLE_TYPOGRAPHY.caption2,
                            color: appleColors.labelTertiary,
                          }}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          Loading attendance...
                        </Text>
                      )}
                    </View>
                  )}
                </View>
              ) : (
                <View style={{
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingVertical: APPLE_SPACING.md,
                }}>
                  <View style={{
                    backgroundColor: appleColors.fillSecondary,
                    borderRadius: APPLE_RADIUS.full,
                    padding: APPLE_SPACING.sm,
                    marginBottom: APPLE_SPACING.xs,
                  }}>
                    <BookOpen size={16} color={appleColors.labelTertiary} />
                  </View>
                  <Text style={{
                    ...APPLE_TYPOGRAPHY.footnote,
                    color: appleColors.labelTertiary,
                    fontWeight: '600',
                    textAlign: 'center',
                  }}>
                    No class scheduled
                  </Text>
                  <Text style={{
                    ...APPLE_TYPOGRAPHY.caption2,
                    color: appleColors.labelQuaternary,
                    textAlign: 'center',
                    marginTop: 1,
                  }}>
                    Enjoy your free time
                  </Text>
                </View>
              )}
            </Pressable>
          </Animated.View>
        );
      }, [isCurrentByIndex, findAttendanceFor, optionalMap, selectedDay?.dayOrder, isClassOptional])}
      ListFooterComponent={<View style={{height: APPLE_SPACING.lg}} />}
    />

      {/* Premium Toast Notification */}
      {snackVisible && (
        <Animated.View 
          entering={SlideInDown.duration(300).springify()}
          exiting={FadeOut.duration(200)}
          style={{
            position: 'absolute',
            top: 120,
            left: APPLE_SPACING.xl,
            right: APPLE_SPACING.xl,
            zIndex: 1000,
          }}
        >
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: APPLE_SPACING.xl,
            paddingVertical: APPLE_SPACING.lg,
            backgroundColor: appleColors.glassBackground,
            borderRadius: APPLE_RADIUS.xxxl,
            borderWidth: 0.5,
            borderColor: appleColors.glassBorder,
          }}>
            <View style={{
              backgroundColor: snackType === 'success' ? appleColors.success + '20' : 
                              snackType === 'error' ? appleColors.error + '20' : 
                              snackType === 'warning' ? appleColors.warning + '20' : 
                              appleColors.info + '20',
              borderRadius: APPLE_RADIUS.full,
              padding: APPLE_SPACING.sm,
              marginRight: APPLE_SPACING.md,
            }}>
              {snackType === 'success' ? (
                <CheckCircle size={18} color={appleColors.success} />
              ) : snackType === 'error' ? (
                <AlertCircle size={18} color={appleColors.error} />
              ) : snackType === 'warning' ? (
                <AlertTriangle size={18} color={appleColors.warning} />
              ) : (
                <Info size={18} color={appleColors.info} />
              )}
            </View>
            <Text style={{
              ...APPLE_TYPOGRAPHY.callout,
              color: appleColors.label,
              flex: 1,
              fontWeight: '500',
            }}>
              {snackMsg}
            </Text>
          </View>
        </Animated.View>
      )}
    </DecorBackground>
  );
}




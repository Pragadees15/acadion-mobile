import React, {useCallback, useEffect, useMemo, useRef, useState, memo} from 'react';
import {
  FlatList,
  RefreshControl,
  useWindowDimensions,
  View,
  Pressable,
  InteractionManager,
  StyleSheet,
  StatusBar,
} from 'react-native';
import {Text, useTheme, Surface, Chip, Badge, Snackbar} from 'react-native-paper';
import Animated, {FadeInUp, BounceIn, SlideInRight, FadeIn} from 'react-native-reanimated';
import {AppHeader, DecorBackground, GlassCard, ErrorBoundary} from '@components';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Sparkles,
  Loader,
} from 'lucide-react-native';
import {useOptimizedCalendarQuery, useOptimizedRefresh} from '@state/query/optimizedHooks';
import {toRelativeTime} from '@utils/time';
import {
  useNetworkState,
  categorizeError,
  getErrorMessage,
  logError,
} from '../../utils';

type ApiDay = {
  date?: string | number;
  day?: string;
  event?: string;
  dayOrder?: string | number;
};

type ApiMonth = {
  month?: string;
  days?: ApiDay[];
};

// Spinning Loader Component using lucide-react-native

function formatCurrentMonthLabel(): string {
  const now = new Date();
  const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const yy = String(now.getFullYear()).slice(-2);
  return `${monthsShort[now.getMonth()]} '${yy}`;
}

// Authentic Apple design system with proper dark mode support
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
  
  // Gray scale - Apple's precise gray system
  systemGray: isDark ? '#8E8E93' : '#8E8E93',
  systemGray2: isDark ? '#636366' : '#AEAEB2',
  systemGray3: isDark ? '#48484A' : '#C7C7CC',
  systemGray4: isDark ? '#3A3A3C' : '#D1D1D6',
  systemGray5: isDark ? '#2C2C2E' : '#E5E5EA',
  systemGray6: isDark ? '#1C1C1E' : '#F2F2F7',
  
  // Background colors - Apple's layered background system
  systemBackground: isDark ? '#000000' : '#FFFFFF',
  systemBackgroundSecondary: isDark ? '#1C1C1E' : '#F2F2F7',
  systemBackgroundTertiary: isDark ? '#2C2C2E' : '#FFFFFF',
  systemBackgroundElevated: isDark ? '#1C1C1E' : '#FFFFFF',
  systemBackgroundElevatedSecondary: isDark ? '#2C2C2E' : '#F2F2F7',
  
  // Label colors - Apple's text hierarchy
  label: isDark ? '#FFFFFF' : '#000000',
  labelSecondary: isDark ? '#EBEBF5' : '#3C3C43',
  labelTertiary: isDark ? '#EBEBF599' : '#3C3C4399',
  labelQuaternary: isDark ? '#EBEBF566' : '#3C3C4366',
  
  // Separator and fill colors
  separator: isDark ? '#38383A' : '#3C3C434A',
  separatorOpaque: isDark ? '#38383A' : '#C6C6C8',
  fill: isDark ? '#78788033' : '#78788033',
  fillSecondary: isDark ? '#78788028' : '#78788028',
  fillTertiary: isDark ? '#7878801F' : '#7878801F',
  fillQuaternary: isDark ? '#78788014' : '#78788014',
  
  // Card and surface colors
  cardBackground: isDark ? '#1C1C1E' : '#FFFFFF',
  cardBackgroundSecondary: isDark ? '#2C2C2E' : '#F8F9FA',
  cardBorder: isDark ? '#38383A' : '#E5E5EA',
  
  // Glass morphism colors
  glassBackground: isDark ? 'rgba(28, 28, 30, 0.8)' : 'rgba(255, 255, 255, 0.8)',
  glassBorder: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
  
  // Accent colors
  accent: isDark ? '#64D2FF' : '#007AFF',
  accentSecondary: isDark ? '#5AC8FA' : '#0056CC',
  
  // Status colors with proper contrast
  success: isDark ? '#30D158' : '#34C759',
  warning: isDark ? '#FF9F0A' : '#FF9500',
  error: isDark ? '#FF453A' : '#FF3B30',
  info: isDark ? '#64D2FF' : '#007AFF',
});

// Apple's precise spacing system
const APPLE_SPACING = {
  xs: 4,    // 4pt - minimal spacing
  sm: 8,    // 8pt - small spacing
  md: 12,   // 12pt - medium spacing
  lg: 16,   // 16pt - large spacing
  xl: 20,   // 20pt - extra large spacing
  xxl: 24,  // 24pt - section spacing
  xxxl: 32, // 32pt - major section spacing
  huge: 40, // 40pt - page-level spacing
  massive: 48, // 48pt - maximum spacing
};

// Apple's border radius system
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

// Apple's typography scale with proper TypeScript types
const APPLE_TYPOGRAPHY = {
  display: { fontSize: 40, fontWeight: '700' as const, lineHeight: 48 },
  hero: { fontSize: 36, fontWeight: '700' as const, lineHeight: 44 },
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
};

// Memoized DayCard component for better performance
const DayCard = memo(({ 
  item, 
  index, 
  isCurrent, 
  holiday, 
  hasEvent, 
  isWeekend, 
  hasNoDayOrder, 
  dayName, 
  appleColors 
}: {
  item: ApiDay;
  index: number;
  isCurrent: boolean;
  holiday: boolean;
  hasEvent: boolean;
  isWeekend: boolean;
  hasNoDayOrder: boolean;
  dayName: string;
  appleColors: any;
}) => {
  // Pre-calculate styles to avoid inline calculations
  const cardStyles = useMemo(() => {
    let cardBackgroundColor = appleColors.cardBackground;
    let cardBorderColor = appleColors.cardBorder;
    let cardBorderWidth = 0.5;
    
    if (isCurrent) {
      cardBackgroundColor = appleColors.accent + '08';
      cardBorderColor = appleColors.accent; // solid blue border for Today
      cardBorderWidth = 1.5;
    } else if (holiday) {
      cardBackgroundColor = appleColors.systemGray6;
      cardBorderColor = appleColors.separator;
      cardBorderWidth = 0.5;
    } else if (isWeekend) {
      cardBackgroundColor = appleColors.systemPurple + '06';
      cardBorderColor = appleColors.systemPurple + '15';
      cardBorderWidth = 0.5;
    } else if (hasNoDayOrder) {
      cardBackgroundColor = appleColors.systemGray3 + '08';
      cardBorderColor = appleColors.systemGray3 + '20';
      cardBorderWidth = 0.5;
    }

    return {
      backgroundColor: cardBackgroundColor,
      borderColor: cardBorderColor,
      borderWidth: cardBorderWidth,
    };
  }, [isCurrent, holiday, isWeekend, hasNoDayOrder, appleColors]);

  // Pre-calculate text colors
  const textColors = useMemo(() => ({
    dateColor: isCurrent 
      ? appleColors.accent 
      : holiday 
      ? appleColors.labelTertiary
      : isWeekend 
      ? appleColors.systemPurple 
      : hasNoDayOrder 
      ? appleColors.systemGray2 
      : appleColors.label,
    dayColor: isCurrent 
      ? appleColors.accent + 'CC' 
      : holiday 
      ? appleColors.labelQuaternary
      : isWeekend 
      ? appleColors.systemPurple + 'CC' 
      : hasNoDayOrder 
      ? appleColors.systemGray2 + 'CC' 
      : appleColors.labelSecondary,
  }), [isCurrent, holiday, isWeekend, hasNoDayOrder, appleColors]);

  return (
    <Animated.View
      style={{
        flex: 1,
        marginHorizontal: APPLE_SPACING.sm,
        marginBottom: APPLE_SPACING.md,
      }}
      entering={FadeInUp.delay(index * 50).springify()}
    >
      <View style={[
        {
          borderRadius: APPLE_RADIUS.lg,
          padding: APPLE_SPACING.md,
          minHeight: 120,
          overflow: 'hidden',
        },
        cardStyles
      ]}>
        {/* Day Header */}
        <View style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          marginBottom: APPLE_SPACING.sm,
        }}>
          <View style={{
            alignItems: 'flex-start',
          }}>
            <Text style={{
              ...APPLE_TYPOGRAPHY.title3,
              fontWeight: '700',
              marginBottom: 2,
              color: textColors.dateColor,
            }}>
              {String(item?.date ?? '')}
            </Text>
            <Text style={{
              ...APPLE_TYPOGRAPHY.caption1,
              color: textColors.dayColor,
            }}>
              {String(item?.day ?? '')}
            </Text>
          </View>
          
          {/* Status Badges */}
          <View style={{
            alignItems: 'flex-end',
            gap: APPLE_SPACING.xs,
          }}>
            {isCurrent && (
              <Animated.View 
                entering={BounceIn.springify()}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderRadius: APPLE_RADIUS.sm,
                  paddingHorizontal: APPLE_SPACING.sm,
                  paddingVertical: APPLE_SPACING.xs,
                  borderWidth: 0.5,
                  borderColor: appleColors.accent + '30',
                  backgroundColor: appleColors.accent + '15',
                }}
              >
                <CheckCircle2 size={12} color={appleColors.accent} />
                <Text style={{
                  ...APPLE_TYPOGRAPHY.caption2,
                  fontWeight: '600',
                  marginLeft: APPLE_SPACING.xs,
                  color: appleColors.accent,
                }}>
                  Today
                </Text>
              </Animated.View>
            )}
            
            {isWeekend && !isCurrent && (
              <Animated.View 
                entering={FadeIn.delay(100)}
                style={{
                  borderRadius: APPLE_RADIUS.sm,
                  paddingHorizontal: APPLE_SPACING.sm,
                  paddingVertical: APPLE_SPACING.xs,
                  borderWidth: 0.5,
                  borderColor: appleColors.systemPurple + '30',
                  backgroundColor: appleColors.systemPurple + '15',
                }}
              >
                <Text style={{
                  ...APPLE_TYPOGRAPHY.caption2,
                  fontWeight: '700',
                  letterSpacing: 0.5,
                  color: appleColors.systemPurple,
                }}>
                  {dayName === 'sat' || dayName === 'saturday' ? 'SAT' : 'SUN'}
                </Text>
              </Animated.View>
            )}
            
            {holiday && !isCurrent && (
              <Animated.View 
                entering={FadeIn.delay(100)}
                style={{
                  borderRadius: APPLE_RADIUS.sm,
                  paddingHorizontal: APPLE_SPACING.sm,
                  paddingVertical: APPLE_SPACING.xs,
                  borderWidth: 0.5,
                  borderColor: appleColors.separator,
                  backgroundColor: appleColors.fillSecondary,
                }}
              >
                <Text style={{
                  ...APPLE_TYPOGRAPHY.caption2,
                  fontWeight: '500',
                  letterSpacing: 0.3,
                  color: appleColors.labelTertiary,
                }}>
                  Holiday
                </Text>
              </Animated.View>
            )}
            
            <View style={{
              borderRadius: APPLE_RADIUS.sm,
              paddingHorizontal: APPLE_SPACING.sm,
              paddingVertical: APPLE_SPACING.xs,
              borderWidth: 0.5,
              backgroundColor: holiday 
                ? appleColors.fillSecondary
                : hasNoDayOrder 
                ? appleColors.systemGray3 + '20' 
                : isWeekend 
                ? appleColors.systemPurple + '20' 
                : appleColors.success + '20',
            }}>
              <Text style={{
                ...APPLE_TYPOGRAPHY.caption2,
                fontWeight: '700',
                color: holiday 
                  ? appleColors.labelTertiary
                  : hasNoDayOrder 
                  ? appleColors.systemGray2 
                  : isWeekend 
                  ? appleColors.systemPurple 
                  : appleColors.success,
              }}>
                {hasNoDayOrder ? '—' : String(item?.dayOrder ?? '')}
              </Text>
            </View>
          </View>
        </View>

        {/* Event Section */}
        {hasEvent && (
          <Animated.View 
            entering={FadeIn.delay(200)}
            style={{
              borderRadius: APPLE_RADIUS.sm,
              padding: APPLE_SPACING.sm,
              borderWidth: 0.5,
              borderColor: appleColors.warning + '20',
              backgroundColor: appleColors.warning + '08',
            }}
          >
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: APPLE_SPACING.xs,
            }}>
              <AlertCircle size={14} color={appleColors.warning} />
              <Text style={{
                ...APPLE_TYPOGRAPHY.caption1,
                fontWeight: '500',
                flex: 1,
                color: appleColors.warning,
              }}>
                {String(item.event)}
              </Text>
            </View>
          </Animated.View>
        )}
      </View>
    </Animated.View>
  );
}, (prevProps, nextProps) => {
  // Custom comparison function for better performance
  return (
    prevProps.item?.date === nextProps.item?.date &&
    prevProps.item?.day === nextProps.item?.day &&
    prevProps.item?.event === nextProps.item?.event &&
    prevProps.item?.dayOrder === nextProps.item?.dayOrder &&
    prevProps.isCurrent === nextProps.isCurrent &&
    prevProps.holiday === nextProps.holiday &&
    prevProps.hasEvent === nextProps.hasEvent &&
    prevProps.isWeekend === nextProps.isWeekend &&
    prevProps.hasNoDayOrder === nextProps.hasNoDayOrder &&
    prevProps.dayName === nextProps.dayName &&
    prevProps.index === nextProps.index
  );
});

export default function OptimizedCalendarScreen(): React.JSX.Element {
  // ALL HOOKS MUST BE CALLED FIRST - BEFORE ANY CONDITIONAL RETURNS
  const theme = useTheme();
  const networkState = useNetworkState();
  const {refreshQuery} = useOptimizedRefresh();
  const calendarQ = useOptimizedCalendarQuery();
  const [months, setMonths] = useState<ApiMonth[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [snackVisible, setSnackVisible] = useState<boolean>(false);
  const [snackMsg, setSnackMsg] = useState<string>('');
  const {width} = useWindowDimensions();
  // Keep relative labels fresh every minute
  const [relativeNow, setRelativeNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setRelativeNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  // Determine if we're in dark mode
  const isDark = theme.dark || theme.colors.surface === '#000000' || theme.colors.background === '#000000';
  const appleColors = getAppleColors(isDark);
  
  // Create dynamic styles
  const styles = createStyles(appleColors);

  // Removed custom LoadingState; rely on query isFetching instead
  
  const onRefresh = useCallback(async () => {
    if (!networkState.isConnected) {
      setSnackMsg('You\'re offline. Connect to the internet to refresh data.');
      setSnackVisible(true);
      return;
    }

    try {
      await refreshQuery('optimized_calendar', true);
      // Defer: wait a beat for UI to reflect new calendar data
      try {
        const prev = calendarQ.lastUpdated as number | undefined;
        const start = Date.now();
        while (calendarQ.isFetching && (Date.now() - start < 1200)) { await new Promise(r => setTimeout(r, 100)); }
        if (prev === calendarQ.lastUpdated) { await new Promise(r => setTimeout(r, 150)); }
      } catch {}
    } catch (error) {
      const appError = categorizeError(error, 'CalendarRefresh');
      logError(appError);
      const errorMessage = getErrorMessage(appError);
      setSnackMsg(errorMessage);
      setSnackVisible(true);
    }
  }, [refreshQuery, networkState.isConnected]);

  useEffect(() => {
    const res = (calendarQ.data as any[]) || [];
    const incoming: ApiMonth[] = Array.isArray(res)
      ? res.map(m => ({
          month: String(m?.month ?? ''),
          days: Array.isArray(m?.days)
            ? (m.days as any[]).map(d => ({
                date: d?.date != null ? String(d?.date) : undefined,
                day: d?.day != null ? String(d?.day) : undefined,
                event: d?.event != null ? String(d?.event) : undefined,
                dayOrder: d?.dayOrder ?? undefined,
              }))
            : [],
        }))
      : [];
    setMonths(incoming);
    const label = formatCurrentMonthLabel();
    const idx = incoming.findIndex(m => String(m.month ?? '').trim() === label);
    setSelectedIdx(idx >= 0 ? idx : 0);
  }, [calendarQ.data]);

  const numColumns = useMemo(() => {
    if (width >= 1280) return 6; // xl
    if (width >= 1024) return 4; // lg
    if (width >= 768) return 3; // md
    if (width >= 640) return 2; // sm
    return 1; // xs
  }, [width]);

  const canDec = selectedIdx > 0;
  const canInc = selectedIdx < Math.max(0, months.length - 1);
  const dec = () => canDec && setSelectedIdx(i => Math.max(0, i - 1));
  const inc = () => canInc && setSelectedIdx(i => Math.min(months.length - 1, i + 1));

  const listRef = useRef<FlatList<ApiDay>>(null);
  // Cache today's date once per mount to avoid recomputing
  const todayDateStr = useMemo(() => String(new Date().getDate()), []);
  const currentLabel = months[selectedIdx]?.month ?? formatCurrentMonthLabel();
  const days = months[selectedIdx]?.days ?? [];

  // Memoize keyExtractor for better performance
  const keyExtractor = useCallback((item: ApiDay, index: number) => 
    `${String(item?.date ?? 'd')}-${index}`, []);

  // Memoize columnWrapperStyle
  const columnWrapperStyle = useMemo(() => 
    numColumns > 1 ? {
      gap: APPLE_SPACING.md,
      paddingHorizontal: APPLE_SPACING.xl,
    } : undefined, [numColumns]);

  // Memoize contentContainerStyle
  const contentContainerStyle = useMemo(() => ({
    gap: APPLE_SPACING.md,
    paddingBottom: APPLE_SPACING.xxxl,
    paddingHorizontal: 0,
  }), []);

  // Enhanced today index calculation
  const todayIndex = useMemo(
    () => {
      const currentMonthLabel = formatCurrentMonthLabel();
      // Only auto-scroll if we're viewing the current month
      if (currentLabel !== currentMonthLabel) return -1;

      return days.findIndex(d => String(d?.date ?? '') === todayDateStr);
    },
    [days, currentLabel, todayDateStr],
  );

  // Enhanced auto-scroll with better error handling and timing
  useEffect(() => {
    if (todayIndex < 0 || !listRef.current) return;

    let cancelled = false;

    const tryScroll = () => {
      if (cancelled || !listRef.current) return;
      try {
        listRef.current?.scrollToIndex({
          index: todayIndex,
          animated: true,
          viewPosition: 0.2,
        });
      } catch (error) {
        // Fallback: scroll to offset if scrollToIndex fails
        setTimeout(() => {
          if (cancelled || !listRef.current) return;
          try {
            const estimatedItemHeight = 180;
            const offset = todayIndex * estimatedItemHeight;
            listRef.current?.scrollToOffset({
              offset: Math.max(0, offset - 100),
              animated: true,
            });
          } catch {}
        }, 120);
      }
    };

    // Wait for interactions/layout to finish, then attempt twice for reliability
    const task = InteractionManager.runAfterInteractions(() => {
      const t1 = setTimeout(tryScroll, 0);
      const t2 = setTimeout(tryScroll, 250);
      const t3 = setTimeout(tryScroll, 600);
      // Cleanups
      const cleanup = () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
      // Store cleanup on the task object for outer cleanup
      (task as any)._cleanup = cleanup;
    });

    return () => {
      cancelled = true;
      try { (task as any)?.cancel?.(); } catch {}
      try { (task as any)?._cleanup?.(); } catch {}
    };
  }, [todayIndex, selectedIdx]);

  // Memoize current month label to avoid recalculation
  const currentMonthLabel = useMemo(() => formatCurrentMonthLabel(), []);
  
  // Memoize renderItem callback
  const renderItem = useCallback(({item, index}: {item: ApiDay, index: number}) => {
    const holiday = String(item?.dayOrder ?? '').trim() === '-';
    const isCurrent = String(item?.date ?? '') === todayDateStr && currentLabel === currentMonthLabel;
    const hasEvent = Boolean(item?.event && String(item.event).trim().length > 0);
    
    // Determine day type for proper styling
    const dayName = String(item?.day ?? '').toLowerCase();
    const isWeekend = dayName === 'sat' || dayName === 'sun' || dayName === 'saturday' || dayName === 'sunday';
    const hasNoDayOrder = !item?.dayOrder || String(item.dayOrder).trim() === '' || String(item.dayOrder).trim() === '-';
    
    return (
      <DayCard
        item={item}
        index={index}
        isCurrent={isCurrent}
        holiday={holiday}
        hasEvent={hasEvent}
        isWeekend={isWeekend}
        hasNoDayOrder={hasNoDayOrder}
        dayName={dayName}
        appleColors={appleColors}
      />
    );
  }, [todayDateStr, currentLabel, currentMonthLabel, appleColors]);

  // NOW WE CAN HAVE CONDITIONAL RETURNS - ALL HOOKS HAVE BEEN CALLED

  if (calendarQ.isFetching && (!months || months.length === 0)) {
    return (
      <ErrorBoundary>
        <DecorBackground>
          <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
          <View style={styles.headerContainer}>
            <View>
              <AppHeader title="Calendar" onRefresh={onRefresh} edgeOffset={16} />
            </View>
            <View style={styles.lastUpdatedContainer}>
              <Text style={styles.lastUpdatedText}>
                Last updated {toRelativeTime(calendarQ.lastUpdated as any)}
              </Text>
            </View>
          </View>
          <View style={styles.loadingContainer}>
            <View style={styles.loadingContent}>
              <Loader size={32} color={appleColors.accent} strokeWidth={2.5} />
              <Text style={styles.loadingText}>
                Loading calendar...
              </Text>
            </View>
          </View>
        </DecorBackground>
      </ErrorBoundary>
    );
  }

  if (!months || months.length === 0) {
    return (
      <ErrorBoundary>
        <DecorBackground>
          <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
          <View style={styles.headerContainer}>
            <View>
              <AppHeader title="Calendar" onRefresh={onRefresh} edgeOffset={16} />
            </View>
            <View style={styles.lastUpdatedContainer}>
              <Text style={styles.lastUpdatedText}>
                Last updated {toRelativeTime(calendarQ.lastUpdated as any)}
              </Text>
            </View>
          </View>
          <View style={styles.emptyContainer}>
            <View style={styles.emptyContent}>
              <View style={styles.emptyIcon}>
                <Calendar size={48} color={appleColors.systemGray2} />
              </View>
              <Text style={styles.emptyTitle}>
                No Calendar Data
              </Text>
              <Text style={styles.emptySubtitle}>
                Your calendar information will appear here once available.
                Pull down to refresh.
              </Text>
            </View>
          </View>
        </DecorBackground>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <DecorBackground>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        {/* Apple-Style Header Section */}
        <Animated.View
          entering={FadeInUp.delay(100)}
          style={styles.headerContainer}
        >
          <AppHeader title="Calendar" onRefresh={onRefresh} edgeOffset={16} />
          <View style={styles.lastUpdatedContainer}>
            <Text style={styles.lastUpdatedText}>
              Last updated {toRelativeTime(calendarQ.lastUpdated as any)}
            </Text>
          </View>
        </Animated.View>

        {/* Premium Month Navigation */}
        <Animated.View 
          entering={BounceIn.delay(200)}
          style={{
            backgroundColor: appleColors.glassBackground,
            borderRadius: APPLE_RADIUS.xxxl,
            marginHorizontal: APPLE_SPACING.xl,
            marginBottom: APPLE_SPACING.lg,
            borderWidth: 0.5,
            borderColor: appleColors.glassBorder,
          }}
        >
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: APPLE_SPACING.lg,
          }}>
            {/* Previous Month Button */}
            <Pressable
              onPress={dec}
              disabled={!canDec}
              style={({pressed}) => ({
                width: 40,
                height: 40,
                borderRadius: APPLE_RADIUS.md,
                alignItems: 'center',
                justifyContent: 'center',
                  opacity: canDec ? (pressed ? 0.7 : 1) : 0.4,
                  backgroundColor: canDec ? appleColors.fillSecondary : 'transparent',
                borderWidth: 0.5,
                borderColor: appleColors.separator,
                transform: [{ scale: pressed ? 0.95 : 1 }],
              })}
            >
              <ChevronLeft size={20} color={canDec ? appleColors.label : appleColors.labelTertiary} />
            </Pressable>

            {/* Month Title and Today Button */}
            <View style={{
              flex: 1,
              alignItems: 'center',
              gap: APPLE_SPACING.sm,
            }}>
              <Text style={{
                ...APPLE_TYPOGRAPHY.title2,
                color: appleColors.label,
                textAlign: 'center',
              }}>
                {currentLabel}
              </Text>
              
              {/* Go to Today Button */}
              {currentLabel !== formatCurrentMonthLabel() && (
                <Animated.View entering={SlideInRight.springify()}>
                  <Pressable
                    onPress={() => {
                      const currentMonthLabel = formatCurrentMonthLabel();
                      const currentMonthIndex = months.findIndex(m => String(m.month ?? '').trim() === currentMonthLabel);
                      if (currentMonthIndex >= 0) {
                        setSelectedIdx(currentMonthIndex);
                      }
                    }}
                    style={({pressed}) => ({
                      backgroundColor: appleColors.accent + '12',
                      borderRadius: APPLE_RADIUS.full,
                      paddingHorizontal: APPLE_SPACING.lg,
                      paddingVertical: APPLE_SPACING.sm,
                      borderWidth: 0.5,
                      borderColor: appleColors.accent + '25',
                        opacity: pressed ? 0.8 : 1,
                        transform: [{ scale: pressed ? 0.95 : 1 }],
                    })}
                  >
                    <Text style={{
                      ...APPLE_TYPOGRAPHY.caption1,
                      color: appleColors.accent,
                      fontWeight: '600',
                      letterSpacing: 0.3,
                    }}>
                      Go to Today
                    </Text>
                  </Pressable>
                </Animated.View>
              )}
            </View>

            {/* Next Month Button */}
            <Pressable
              onPress={inc}
              disabled={!canInc}
              style={({pressed}) => ({
                width: 40,
                height: 40,
                borderRadius: APPLE_RADIUS.md,
                alignItems: 'center',
                justifyContent: 'center',
                  opacity: canInc ? (pressed ? 0.7 : 1) : 0.4,
                  backgroundColor: canInc ? appleColors.fillSecondary : 'transparent',
                borderWidth: 0.5,
                borderColor: appleColors.separator,
                transform: [{ scale: pressed ? 0.95 : 1 }],
              })}
            >
              <ChevronRight size={20} color={canInc ? appleColors.label : appleColors.labelTertiary} />
            </Pressable>
          </View>
        </Animated.View>

        <FlatList
          ref={listRef}
          data={days}
          key={`grid-${numColumns}`}
          keyExtractor={keyExtractor}
          onScrollToIndexFailed={(info) => {
            // Fallback for when scrollToIndex fails
            setTimeout(() => {
              try {
                const estimatedItemHeight = 180;
                const offset = info.index * estimatedItemHeight;
                listRef.current?.scrollToOffset({
                  offset: Math.max(0, offset - 100),
                  animated: true,
                });
              } catch (error) {
                console.log('Calendar scrollToIndexFailed fallback error:', error);
              }
            }, 100);
          }}
          renderItem={renderItem}
          numColumns={numColumns}
          columnWrapperStyle={columnWrapperStyle}
          contentContainerStyle={contentContainerStyle}
          showsVerticalScrollIndicator={false}
          removeClippedSubviews={true}
          maxToRenderPerBatch={8}
          updateCellsBatchingPeriod={100}
          initialNumToRender={15}
          windowSize={8}
          getItemLayout={(data, index) => ({
            length: 140, // Estimated item height
            offset: 140 * index,
            index,
          })}
          refreshControl={
            <RefreshControl 
              refreshing={calendarQ.isFetching} 
              onRefresh={onRefresh}
              tintColor={appleColors.accent}
              colors={[appleColors.accent]}
            />
          }
        />
        
        {/* Premium Snackbar */}
        <Snackbar 
          visible={snackVisible} 
          onDismiss={() => setSnackVisible(false)} 
          duration={2500}
          style={{
            backgroundColor: appleColors.glassBackground,
            borderRadius: APPLE_RADIUS.lg,
            marginHorizontal: APPLE_SPACING.xl,
            marginBottom: APPLE_SPACING.xl,
            borderWidth: 0.5,
            borderColor: appleColors.glassBorder,
          }}
          theme={{
            colors: {
              onSurface: appleColors.label,
            },
          }}
        >
          {snackMsg}
        </Snackbar>
      </DecorBackground>
    </ErrorBoundary>
  );
}

// Authentic Apple-style StyleSheet with comprehensive dark mode support
const createStyles = (colors: any) => StyleSheet.create({
  // Header styles with Apple's precise spacing
  headerContainer: {
    paddingHorizontal: APPLE_SPACING.xl,
    paddingTop: APPLE_SPACING.sm,
    paddingBottom: APPLE_SPACING.lg,
  },
  
  lastUpdatedContainer: {
    marginTop: APPLE_SPACING.sm,
  },
  
  lastUpdatedText: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelTertiary,
  },
  
  // Loading and empty states
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: APPLE_SPACING.xl,
  },
  
  loadingContent: {
    alignItems: 'center',
    gap: APPLE_SPACING.lg,
  },
  
  loadingText: {
    ...APPLE_TYPOGRAPHY.callout,
    color: colors.labelSecondary,
    textAlign: 'center',
  },
  
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: APPLE_SPACING.xl,
  },
  
  emptyContent: {
    alignItems: 'center',
    gap: APPLE_SPACING.lg,
    maxWidth: 280,
  },
  
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: APPLE_RADIUS.lg,
    backgroundColor: colors.systemGray6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  emptyTitle: {
    ...APPLE_TYPOGRAPHY.title3,
    color: colors.label,
    textAlign: 'center',
  },
  
  emptySubtitle: {
    ...APPLE_TYPOGRAPHY.subhead,
    color: colors.labelSecondary,
    textAlign: 'center',
  },
});


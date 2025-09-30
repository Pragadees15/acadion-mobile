import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  FlatList,
  RefreshControl,
  useWindowDimensions,
  View,
  Pressable,
  InteractionManager,
  StatusBar,
} from 'react-native';
import {Text, useTheme, Surface, Chip, Badge, Snackbar} from 'react-native-paper';
import Animated, {FadeInDown, FadeInUp, SlideInRight} from 'react-native-reanimated';
import {AppHeader, DecorBackground, GlassCard, ErrorBoundary, StatusBanner} from '@components';
import {
  Calendar,
  Clock,
  MapPin,
  BookOpen,
  Users,
  AlertCircle,
  CheckCircle2,
  Zap,
  Loader,
} from 'lucide-react-native';
import {useCalendarQuery} from '@state/query/hooks';
import {toRelativeTime} from '@utils/time';
import {
  useCalendarRefresh,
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

export default function CalendarScreen(): React.JSX.Element {
  const theme = useTheme();
  const networkState = useNetworkState();
  const {refreshState, refresh} = useCalendarRefresh();
  const calendarQ = useCalendarQuery();
  const [months, setMonths] = useState<ApiMonth[]>([]);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [snackVisible, setSnackVisible] = useState<boolean>(false);
  const [snackMsg, setSnackMsg] = useState<string>('');
  const {width} = useWindowDimensions();
  // Keep relative time label fresh every minute
  const [relativeNow, setRelativeNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setRelativeNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  
  // Removed custom LoadingState; rely on query isFetching instead

  const onRefresh = useCallback(async () => {
    if (!networkState.isConnected) {
      setSnackMsg('You\'re offline. Connect to the internet to refresh data.');
      setSnackVisible(true);
      return;
    }

    try {
      await refresh();
      // Defer: let list settle before any user feedback (no toast here)
      try {
        const start = Date.now();
        while (calendarQ.isFetching && (Date.now() - start < 1200)) { await new Promise(r => setTimeout(r, 100)); }
      } catch {}
    } catch (error) {
      const appError = categorizeError(error, 'CalendarRefresh');
      logError(appError);
      const errorMessage = getErrorMessage(appError);
      setSnackMsg(errorMessage);
      setSnackVisible(true);
    }
  }, [refresh, networkState.isConnected]);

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

  if (calendarQ.isFetching && (!months || months.length === 0)) {
    return (
      <ErrorBoundary>
        <DecorBackground>
          <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
          <View style={{paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8}}>
            <View>
              <AppHeader title="Calendar" onRefresh={onRefresh} edgeOffset={16} />
            </View>
            <Text variant="labelMedium" style={{opacity: 0.7, marginTop: 8}}>
              Last updated {toRelativeTime(calendarQ.dataUpdatedAt as any)}
            </Text>
          </View>
          <View style={{flex: 1, alignItems: 'center', justifyContent: 'center'}}>
            <Loader size={32} color="#60A5FA" strokeWidth={2.5} />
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
          <View style={{paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8}}>
            <View>
              <AppHeader title="Calendar" onRefresh={onRefresh} edgeOffset={16} />
            </View>
            <Text variant="labelMedium" style={{opacity: 0.7, marginTop: 8}}>
              Last updated {toRelativeTime(calendarQ.dataUpdatedAt as any)}
            </Text>
          </View>
          <View style={{flex: 1, alignItems: 'center', justifyContent: 'center'}}>
            <Text>No data found</Text>
          </View>
        </DecorBackground>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <DecorBackground>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <View style={{flex: 1, paddingVertical: 8}}>
          <View style={{paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8}}>
            <View>
              <AppHeader title="Calendar" onRefresh={onRefresh} edgeOffset={16} />
            </View>
            <Text variant="labelMedium" style={{opacity: 0.7, marginTop: 8}}>
              Last updated {toRelativeTime(calendarQ.dataUpdatedAt as any)}
            </Text>
          </View>
        <View style={{height: '15%', paddingVertical: 12}}>
          <View style={{flex: 1, alignItems: 'center', justifyContent: 'center'}}>
            <Text variant="headlineMedium" style={{color: '#60A5FA', fontWeight: '700'}}>
              {currentLabel}
            </Text>

            {/* Go to Today Button */}
            {currentLabel !== formatCurrentMonthLabel() && (
              <Pressable
                onPress={() => {
                  const currentMonthLabel = formatCurrentMonthLabel();
                  const currentMonthIndex = months.findIndex(m => String(m.month ?? '').trim() === currentMonthLabel);
                  if (currentMonthIndex >= 0) {
                    setSelectedIdx(currentMonthIndex);
                  }
                }}
                style={({pressed}) => ({
                  marginTop: 8,
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: 'rgba(96, 165, 250, 0.15)',
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  opacity: pressed ? 0.8 : 1,
                  borderWidth: 1,
                  borderColor: 'rgba(96, 165, 250, 0.3)',
                })}>
                <CheckCircle2 size={14} color="#60A5FA" style={{marginRight: 6}} />
                <Text style={{color: '#60A5FA', fontWeight: '600', fontSize: 12}}>
                  Go to Today
                </Text>
              </Pressable>
            )}
            <Pressable
              onPress={dec}
              disabled={!canDec}
              style={({pressed}) => ({
                position: 'absolute',
                top: '50%',
                left: 24,
                transform: [{translateY: -16}],
                padding: 6,
                borderRadius: 8,
                opacity: canDec ? (pressed ? 0.6 : 1) : 0.4,
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              })}>
              <Text style={{fontSize: 18}}>−</Text>
            </Pressable>
            <Pressable
              onPress={inc}
              disabled={!canInc}
              style={({pressed}) => ({
                position: 'absolute',
                top: '50%',
                right: 24,
                transform: [{translateY: -16}],
                padding: 6,
                borderRadius: 8,
                opacity: canInc ? (pressed ? 0.6 : 1) : 0.4,
                backgroundColor: 'rgba(255, 255, 255, 0.08)',
                borderWidth: 1,
                borderColor: 'rgba(255, 255, 255, 0.15)',
              })}>
              <Text style={{fontSize: 18}}>+</Text>
            </Pressable>
          </View>
        </View>

        <FlatList
          ref={listRef}
          data={days}
          key={`grid-${numColumns}`}
          keyExtractor={(it, i) => `${String(it?.date ?? 'd')}-${i}`}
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
          renderItem={({item, index}) => {
            const holiday = String(item?.dayOrder ?? '').trim() === '-';
            const isCurrent = String(item?.date ?? '') === todayDateStr && currentLabel === formatCurrentMonthLabel();
            return (
              <Animated.View
                style={{flex: 1}}
                entering={FadeInUp.delay(index * 50).springify()}
              >
                <GlassCard
                  style={{
                    margin: 8,
                    minHeight: 160,
                    backgroundColor: holiday
                      ? 'rgba(248,113,113,0.10)'
                      : (isCurrent ? 'rgba(96, 165, 250, 0.08)' : 'rgba(255, 255, 255, 0.05)'),
                    borderWidth: isCurrent ? 2 : 1,
                    borderStyle: 'solid',
                    borderColor: isCurrent ? theme.colors.primary : 'rgba(255,255,255,0.12)',
                  }}
                >
                  <View style={{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'}}>
                    <View style={{alignItems: 'center'}}>
                      <Text style={{
                        opacity: isCurrent ? 1 : 0.95,
                        fontSize: 18,
                        fontWeight: isCurrent ? '700' : '600',
                        color: isCurrent ? theme.colors.primary : 'rgba(255,255,255,0.95)',
                      }}>
                        {String(item?.date ?? '')}
                      </Text>
                      <Text style={{
                        opacity: isCurrent ? 0.9 : 0.75,
                        color: isCurrent ? theme.colors.primary : 'rgba(255,255,255,0.7)',
                      }}>
                        {String(item?.day ?? '')}
                      </Text>
                    </View>
                    {isCurrent ? (
                      <Chip
                        mode="outlined"
                        compact
                        icon={() => <CheckCircle2 size={12} color={theme.colors.primary} />}
                        style={{
                          backgroundColor: 'rgba(96, 165, 250, 0.15)',
                          borderColor: theme.colors.primary,
                        }}
                        textStyle={{color: theme.colors.primary, fontWeight: '600'}}
                      >
                        Today
                      </Chip>
                    ) : <View />}
                    <Badge
                      style={{
                        backgroundColor: holiday ? 'rgba(248,113,113,0.8)' : 'rgba(34,197,94,0.75)',
                        fontSize: 16,
                      }}
                    >
                      {String(item?.dayOrder ?? '')}
                    </Badge>
                  </View>
                  {item?.event && String(item.event).trim().length > 0 ? (
                    <Surface style={{marginTop: 12, padding: 8, borderRadius: 8, backgroundColor: 'rgba(248,113,113,0.15)'}}>
                      <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
                        <AlertCircle size={14} color="rgba(248,113,113,0.8)" />
                        <Text style={{color: 'rgba(248,113,113,0.8)', flex: 1}}>{String(item.event)}</Text>
                      </View>
                    </Surface>
                  ) : null}
                </GlassCard>
              </Animated.View>
            );
          }}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? {gap: 16, paddingHorizontal: 16} : undefined}
          contentContainerStyle={{gap: 16, paddingBottom: 24, paddingHorizontal: numColumns === 1 ? 16 : 0}}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshState.isRefreshing || calendarQ.isFetching} onRefresh={onRefresh} />}
        />
        </View>
        <Snackbar visible={snackVisible} onDismiss={() => setSnackVisible(false)} duration={2500}>
          {snackMsg}
        </Snackbar>
      </DecorBackground>
    </ErrorBoundary>
  );
}



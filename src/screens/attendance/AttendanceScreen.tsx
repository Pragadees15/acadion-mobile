import React, {useMemo, useState, useEffect, useCallback} from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  useWindowDimensions,
  View,
  StyleSheet,
  StatusBar,
} from 'react-native';
import {Text, useTheme, Surface, ProgressBar} from 'react-native-paper';
import Animated, {FadeInUp, SlideInRight, FadeIn, BounceIn, SlideInDown, FadeOut} from 'react-native-reanimated';
import {AppHeader, DecorBackground} from '@components';
import {useOptimizedAttendanceQuery, useOptimizedRefresh} from '@state/query/optimizedHooks';
import {toRelativeTime} from '@utils/time';
import {useUnifiedAttendance} from '../../hooks/useUnifiedAttendance';
import {
  useNetworkState,
  categorizeError,
  getErrorMessage,
  logError,
} from '../../utils';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {STORAGE_KEYS} from '../../utils/storageKeys';
import {
  TrendingUp,
  TrendingDown,
  Target,
  CheckCircle2,
  AlertTriangle,
  Clock,
  BarChart3,
  Zap,
  BookOpen,
  ChevronRight,
  Sparkles,
  CheckCircle,
  AlertCircle,
  Info,
  X,
  Loader,
} from 'lucide-react-native';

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
};

// Apple's border radius system
const APPLE_RADIUS = {
  xs: 4,    // 4pt - small elements
  sm: 8,    // 8pt - buttons, small cards
  md: 12,   // 12pt - medium cards
  lg: 16,   // 16pt - large cards
  xl: 20,   // 20pt - extra large cards
  xxl: 24,  // 24pt - modal cards
  full: 9999, // Fully rounded
};

// Apple's typography scale with proper TypeScript types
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
};

// Spinning Loader Component using lucide-react-native

// Removed snapshot-based UI - using only live change detection

export default function AttendanceScreen(): React.JSX.Element {
  const theme = useTheme();
  const networkState = useNetworkState();
  const attQ = useOptimizedAttendanceQuery();
  const {data, isFetching} = attQ;
  const [items, setItems] = useState<AttendanceItem[]>([]);
  const { refreshQuery } = useOptimizedRefresh();
  const {width} = useWindowDimensions();
  const [snackVisible, setSnackVisible] = useState<boolean>(false);
  const [snackMsg, setSnackMsg] = useState<string>('');
  const [snackType, setSnackType] = useState<'success' | 'error' | 'info' | 'warning'>('info');
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(true);
  // Trigger a lightweight re-render every minute so relative time labels stay fresh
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

  // Unified attendance updates
  const {
    recentChanges,
    getChangesForCourse,
    manualCheckForChanges,
    isManualChecking,
    notificationTriggeredChanges,
    clearNotificationTriggeredChanges,
    clearPendingChangesAndUpdateSnapshot,
    markPendingChangesAsSeen,
  } = useUnifiedAttendance();
  
  // Use the new manual check functionality
  const forceAttendanceCheck = useCallback(async () => {
    return await manualCheckForChanges(true);
  }, [manualCheckForChanges]);
  
  // Derive hasRecentUpdates and lastUpdateTime from recentChanges with proper memoization
  const {hasRecentUpdates, lastUpdateTime} = useMemo(() => {
    const cutoffTime = Date.now() - (5 * 60 * 1000); // Last 5 minutes
    const recentFiltered = recentChanges.filter(change => change.timestamp > cutoffTime);
    return {
      hasRecentUpdates: recentFiltered.length > 0,
      lastUpdateTime: recentFiltered.length > 0 ? recentFiltered[recentFiltered.length - 1].timestamp : null
    };
  }, [recentChanges]);

  // Dedupe recent changes for header display (avoid duplicates for the same effective change)
  const recentChangesDisplay = useMemo(() => {
    const dedupeByKey = <T,>(arr: T[], keyOf: (x: T) => string) => {
      const seen = new Set<string>();
      const out: T[] = [];
      for (const x of arr) {
        const k = keyOf(x);
        if (!seen.has(k)) { seen.add(k); out.push(x); }
      }
      return out;
    };

    try {
      return dedupeByKey(recentChanges, (c: any) => {
        const code = String(c?.courseCode ?? '');
        const slot = String(c?.courseSlot ?? '');
        const conducted = String(c?.newState?.conducted ?? '');
        const absent = String(c?.newState?.absent ?? '');
        const percent = String(c?.newState?.percent ?? '');
        // Keyed on final state so identical updates from multiple sources collapse
        return `${code}|${slot}|${conducted}|${absent}|${percent}`;
      });
    } catch {
      return recentChanges;
    }
  }, [recentChanges]);

  const parsePercent = (value: string | number): number => {
    const num = typeof value === 'number' ? value : Number(String(value).replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(num)) return 0;
    return Math.min(Math.max(num, 0), 100);
  };

  // Enhanced refresh using live change detection only
  const onRefresh = useCallback(async () => {
    if (!networkState.isConnected) {
      console.log('[Attendance] Skipping refresh - offline');
      showNotification('You\'re offline. Connect to the internet to refresh data.', 'warning');
      return;
    }

    try {
      await refreshQuery('optimized_attendance', true);
      
      // Check for live attendance changes after refresh (if notifications enabled)
      if (notificationsEnabled) {
        try {
          const changes = await forceAttendanceCheck();
          if (changes && changes.length > 0) {
            // Defer toast slightly to allow UI to reflect new data
            try { await new Promise(r => setTimeout(r, 250)); } catch {}
            showNotification(`🎯 Found ${changes.length} live attendance update${changes.length > 1 ? 's' : ''} - Check the cards below!`, 'success');
          } else {
            // Show that we checked but no changes found
            try { await new Promise(r => setTimeout(r, 200)); } catch {}
            showNotification('✅ Attendance checked - no new changes detected', 'info');
          }
        } catch (instantError) {
          console.warn('[AttendanceScreen] Failed to check instant attendance changes:', instantError);
          showNotification('⚠️ Could not check for live changes', 'warning');
        }
      } else {
        // Notifications disabled - just show refresh complete
        // Defer success toast until UI likely settled
        try {
          const prevUpdatedAt = attQ.lastUpdated as number | undefined;
          const start = Date.now();
          while ((attQ.isFetching) && (Date.now() - start < 1000)) { await new Promise(r => setTimeout(r, 100)); }
          if (prevUpdatedAt === attQ.lastUpdated) { await new Promise(r => setTimeout(r, 200)); }
        } catch {}
        showNotification('✅ Attendance refreshed successfully', 'success');
      }
    } catch (error) {
      const appError = categorizeError(error, 'AttendanceRefresh');
      const errorMessage = getErrorMessage(appError);
      showNotification(errorMessage, 'error');
      logError(appError);
    }
  }, [networkState.isConnected, refreshQuery, forceAttendanceCheck, notificationsEnabled, showNotification]);

  useEffect(() => {
    setItems((data as AttendanceItem[]) || []);
  }, [data]);

  // Load notification settings
  useEffect(() => {
    (async () => {
      try {
        const notifEnabled = await AsyncStorage.getItem(STORAGE_KEYS.notifEnabled);
        const attNotifEnabled = await AsyncStorage.getItem(STORAGE_KEYS.notifAttendanceEnabled);
        // Both general notifications and attendance notifications must be enabled
        const enabled = notifEnabled !== 'false' && attNotifEnabled !== 'false';
        setNotificationsEnabled(enabled);
      } catch (error) {
        console.warn('[AttendanceScreen] Failed to load notification settings:', error);
        setNotificationsEnabled(true); // Default to enabled
      }
    })();
  }, []);

  // Handle notification-triggered changes - show live UI when app opens from notification
  useEffect(() => {
    if (notificationTriggeredChanges.length > 0) {
      console.log('[AttendanceScreen] Showing notification-triggered changes:', notificationTriggeredChanges.length);
      
      // Show notification with notification-triggered changes
      showNotification(`🎯 ${notificationTriggeredChanges.length} attendance update${notificationTriggeredChanges.length > 1 ? 's' : ''} from notification - Check the cards below!`, 'success');
      
      // Clear the notification-triggered changes after showing them
      // This prevents them from showing again on subsequent renders
      setTimeout(() => {
        clearNotificationTriggeredChanges();
      }, 1000);
    }
  }, [notificationTriggeredChanges, clearNotificationTriggeredChanges]);

  // Mark pending changes as seen immediately when live UI is displayed
  useEffect(() => {
    if (hasRecentUpdates) {
      // Mark as seen immediately when user sees the live UI
      markPendingChangesAsSeen().catch(error => {
        console.warn('[AttendanceScreen] Failed to mark pending changes as seen:', error);
      });
    }
  }, [hasRecentUpdates, markPendingChangesAsSeen]);

  // Clear pending changes and update snapshot when user has seen them (after 5 seconds)
  useEffect(() => {
    if (hasRecentUpdates && items.length > 0) {
      const timer = setTimeout(async () => {
        try {
          await clearPendingChangesAndUpdateSnapshot(items);
          console.log('[AttendanceScreen] Cleared pending changes after user has seen them');
        } catch (error) {
          console.warn('[AttendanceScreen] Failed to clear pending changes:', error);
        }
      }, 5000); // Wait 5 seconds for user to see the changes

      return () => clearTimeout(timer);
    }
  }, [hasRecentUpdates, items, clearPendingChangesAndUpdateSnapshot]);

  // Removed all snapshot-based change detection - using only live changes

  const theoryData = useMemo(
    () =>
      (items || []).filter(it =>
        String(it.courseCategory ?? '')
          .toLowerCase()
          .includes('prac')
          ? false
          : true,
      ),
    [items],
  );
  const practicalData = useMemo(
    () =>
      (items || []).filter(it =>
        String(it.courseCategory ?? '')
          .toLowerCase()
          .includes('prac'),
      ),
    [items],
  );

  const numColumns = useMemo(() => {
    if (width >= 1280) return 4; // xl
    if (width >= 992) return 3; // lg
    if (width >= 768) return 2; // md
    return 1; // sm
  }, [width]);

  // Create a combined data structure for the single FlatList
  const combinedData = useMemo(() => {
    const data: Array<{type: 'header' | 'item', data: any, section: 'theory' | 'practical'}> = [];
    
    // Add theory section header
    if (theoryData.length > 0) {
      data.push({
        type: 'header',
        data: {
          title: 'Theory Courses',
          count: theoryData.length,
          color: appleColors.info,
          icon: BookOpen,
          delay: 200
        },
        section: 'theory'
      });
      
      // Add theory items
      theoryData.forEach((item, index) => {
        data.push({
          type: 'item',
          data: item,
          section: 'theory'
        });
      });
    }
    
    // Add practical section header
    if (practicalData.length > 0) {
      data.push({
        type: 'header',
        data: {
          title: 'Practical Courses',
          count: practicalData.length,
          color: appleColors.success,
          icon: Target,
          delay: 300
        },
        section: 'practical'
      });
      
      // Add practical items
      practicalData.forEach((item, index) => {
        data.push({
          type: 'item',
          data: item,
          section: 'practical'
        });
      });
    }
    
    return data;
  }, [theoryData, practicalData]);

  const renderCard = ({item, index}: {item: AttendanceItem; index: number}) => {
    // Consistent slot normalization across the component
    const courseCode = String(item.courseCode ?? '').trim();
    const courseSlot = String(item.courseSlot ?? '').trim();
    const normalizedSlot = courseSlot.toUpperCase() === 'LAB' ? 'LAB' : 'THEORY';
    
    const totalConducted = Number(item.courseConducted) || 0;
    const totalAbsent = Number(item.courseAbsent) || 0;
    const totalAttended = Math.max(totalConducted - totalAbsent, 0);
    const percent = parsePercent(item.courseAttendance);

    // Check for instant changes for this course using normalized slot with error handling
    let instantChanges: any[] = [];
    let hasInstantChange = false;
    let latestInstantChange = null;
    
    try {
      // Get changes from both recent changes and notification-triggered changes
      const recentChangesForCourse = getChangesForCourse(courseCode, normalizedSlot);
      const notificationChangesForCourse = notificationTriggeredChanges.filter(change => 
        change.courseCode === courseCode && change.courseSlot === normalizedSlot
      );
      
      // Combine both sources of changes
      instantChanges = [...recentChangesForCourse, ...notificationChangesForCourse];
      hasInstantChange = instantChanges.length > 0;
      latestInstantChange = hasInstantChange ? instantChanges[instantChanges.length - 1] : null;
    } catch (error) {
      console.warn('[AttendanceScreen] Error getting instant changes for course:', courseCode, error);
      // Gracefully handle errors - don't break the UI
    }

    // Compute deltas for enhanced trend card
    const prevConducted = Number(latestInstantChange?.previousState?.conducted || 0);
    const prevAbsent = Number(latestInstantChange?.previousState?.absent || 0);
    const prevAttended = Math.max(prevConducted - prevAbsent, 0);
    const prevPercent = Number(latestInstantChange?.previousState?.percent || 0);

    const nextConducted = Number(latestInstantChange?.newState?.conducted || 0);
    const nextAbsent = Number(latestInstantChange?.newState?.absent || 0);
    const nextAttended = Math.max(nextConducted - nextAbsent, 0);
    const nextPercent = Number(latestInstantChange?.newState?.percent || 0);

    const deltaConducted = nextConducted - prevConducted;
    const deltaAttended = nextAttended - prevAttended;
    const deltaPercent = nextPercent - prevPercent;

    const threshold = 75; // minimum required percentage
    const r = threshold / 100;
    const margin = Math.floor((totalAttended - r * totalConducted) / r);
    const requiredToReach = percent >= threshold ? 0 : Math.max(0, Math.ceil((r * totalConducted - totalAttended) / (1 - r)));

    const isBelow = percent < threshold;
    const isGood = percent >= 85;
    const isWarning = percent >= 75 && percent < 85;

    // Apple-style color system with proper dark mode support
    const percentColor = isGood ? appleColors.success : isWarning ? appleColors.warning : appleColors.error;
    const statusColor = isBelow ? appleColors.error : appleColors.success;

    return (
      <Animated.View 
        entering={FadeInUp.delay(index * 100).springify()}
        style={[styles.appleCardContainer, hasInstantChange && styles.appleCardContainerLive]}
      >
        <View style={[
          styles.appleCard, 
          hasInstantChange && styles.appleCardLive,
          hasInstantChange && latestInstantChange?.changeType === 'decreased' && styles.appleCardWarning
        ]}>
          {/* Apple-style card header with course info */}
          <View style={styles.appleCardHeader}>
            <View style={styles.appleCourseInfo}>
              <View style={styles.appleCourseTitleRow}>
                <Text style={styles.appleCourseCode}>
                  {String(item.courseCode ?? '')}
                </Text>
                {hasInstantChange && (
                  <Animated.View 
                    entering={BounceIn.springify()}
                    style={styles.appleLiveBadge}
                  >
                    <Sparkles size={10} color="white" />
                  </Animated.View>
                )}
              </View>
              <Text style={styles.appleCourseTitle} numberOfLines={2}>
                {String(item.courseTitle ?? 'Course')}
              </Text>
              <Text style={styles.appleCourseFaculty}>
                {String(item.courseFaculty ?? '')}
              </Text>
            </View>
            
            {/* Apple-style percentage display */}
            <View style={styles.applePercentageContainer}>
              <Text style={[styles.applePercentageText, {color: percentColor}]}>
                  {percent.toFixed(1)}%
                </Text>
            </View>
          </View>

          {/* Enhanced Apple-style progress bar with better visibility */}
          <View style={styles.appleProgressContainer}>
            <View style={styles.appleProgressTrack}>
              <Animated.View 
                style={[
                  styles.appleProgressFill,
                  {backgroundColor: percentColor, width: `${percent}%`}
                ]}
              />
            </View>
            {/* Progress percentage with better visibility */}
            <View style={styles.appleProgressLabel}>
              <Text style={[
                styles.appleProgressText,
                {color: percentColor}
              ]}>
                {percent.toFixed(1)}%
              </Text>
              {isBelow && (
                <Text style={styles.appleProgressWarning}>
                  Below 75%
                </Text>
              )}
            </View>
          </View>

          {/* Apple-style stats row with proper boxes - Enhanced for changes */}
          <View style={styles.appleStatsRow}>
            <View style={[
              styles.appleStatBox, 
              {borderColor: appleColors.info + '30'},
              hasInstantChange && styles.appleStatBoxLive
            ]}>
              <View style={[
                styles.appleStatIcon, 
                {backgroundColor: appleColors.info + '15'},
                hasInstantChange && {backgroundColor: appleColors.info + '25'}
              ]}>
                <CheckCircle2 size={14} color={appleColors.info} />
              </View>
              <Text style={styles.appleStatLabel}>Conducted</Text>
              <Text style={[
                styles.appleStatValue, 
                {color: appleColors.info},
                hasInstantChange && styles.appleStatValueLive
              ]}>
                {totalConducted}
              </Text>
            </View>
            
            <View style={[
              styles.appleStatBox, 
              {borderColor: appleColors.success + '30'},
              hasInstantChange && styles.appleStatBoxLive
            ]}>
              <View style={[
                styles.appleStatIcon, 
                {backgroundColor: appleColors.success + '15'},
                hasInstantChange && {backgroundColor: appleColors.success + '25'}
              ]}>
                <CheckCircle size={14} color={appleColors.success} />
              </View>
              <Text style={styles.appleStatLabel}>Attended</Text>
              <Text style={[
                styles.appleStatValue, 
                {color: appleColors.success},
                hasInstantChange && styles.appleStatValueLive
              ]}>
                {totalAttended}
              </Text>
            </View>
            
            <View style={[
              styles.appleStatBox, 
              {borderColor: appleColors.error + '30'},
              hasInstantChange && styles.appleStatBoxLive
            ]}>
              <View style={[
                styles.appleStatIcon, 
                {backgroundColor: appleColors.error + '15'},
                hasInstantChange && {backgroundColor: appleColors.error + '25'}
              ]}>
                <X size={14} color={appleColors.error} />
              </View>
              <Text style={styles.appleStatLabel}>Absent</Text>
              <Text style={[
                styles.appleStatValue, 
                {color: appleColors.error},
                hasInstantChange && styles.appleStatValueLive
              ]}>
                {totalAbsent}
              </Text>
            </View>
          </View>

          {/* Enhanced Apple-style instant change alert with better visibility */}
          {hasInstantChange && latestInstantChange && (
            <Animated.View 
              entering={SlideInRight.springify()}
              style={[
                styles.appleInstantAlert,
                {
                  backgroundColor: latestInstantChange.changeType === 'increased' 
                    ? appleColors.success + '15' 
                    : latestInstantChange.changeType === 'decreased' 
                    ? appleColors.warning + '20' 
                    : appleColors.info + '15',
                  borderColor: latestInstantChange.changeType === 'increased' 
                    ? appleColors.success + '40' 
                    : latestInstantChange.changeType === 'decreased' 
                    ? appleColors.warning + '50' 
                    : appleColors.info + '40',
                  borderWidth: 1,
                }
              ]}
            >
              <View style={styles.appleInstantHeader}>
                <View style={styles.appleInstantIcon}>
                {latestInstantChange.changeType === 'increased' ? (
                    <TrendingUp size={16} color={appleColors.success} />
                ) : latestInstantChange.changeType === 'decreased' ? (
                    <TrendingDown size={16} color={appleColors.warning} />
                  ) : (
                    <Clock size={16} color={appleColors.info} />
                  )}
                </View>
                <Text style={[
                  styles.appleInstantTitle,
                  {
                    color: latestInstantChange.changeType === 'increased' 
                      ? appleColors.success 
                      : latestInstantChange.changeType === 'decreased' 
                      ? appleColors.warning 
                      : appleColors.info
                  }
                ]}>
                  {latestInstantChange.changeType === 'increased' ? 'Attendance Increased!' : latestInstantChange.changeType === 'decreased' ? 'Attendance Decreased!' : 'Attendance Updated'}
                </Text>
              </View>
              
              {/* From → To snapshot */}
              <View style={styles.appleInstantStats}>
                <Text style={styles.appleInstantFrom}>
                  {prevAttended}/{prevConducted}
                </Text>
                <ChevronRight size={10} color={appleColors.systemGray2} />
                <Text style={styles.appleInstantTo}>
                  {nextAttended}/{nextConducted}
                </Text>
              </View>

              {/* Delta chips */}
              <View style={{flexDirection: 'row', gap: 8, marginTop: 8}}>
                <View style={{paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: (deltaAttended >= 0 ? appleColors.success : appleColors.error) + '18'}}>
                  <Text style={{fontSize: 12, fontWeight: '600', color: deltaAttended >= 0 ? appleColors.success : appleColors.error}}>
                    Attended {deltaAttended >= 0 ? `+${deltaAttended}` : `${deltaAttended}`}
                  </Text>
                </View>
                <View style={{paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: (deltaConducted >= 0 ? appleColors.info : appleColors.error) + '18'}}>
                  <Text style={{fontSize: 12, fontWeight: '600', color: deltaConducted >= 0 ? appleColors.info : appleColors.error}}>
                    Conducted {deltaConducted >= 0 ? `+${deltaConducted}` : `${deltaConducted}`}
                  </Text>
                </View>
                <View style={{paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12, backgroundColor: (deltaPercent >= 0 ? appleColors.success : appleColors.warning) + '18'}}>
                  <Text style={{fontSize: 12, fontWeight: '600', color: deltaPercent >= 0 ? appleColors.success : appleColors.warning}}>
                    {deltaPercent >= 0 ? '+' : ''}{deltaPercent.toFixed(1)}%
                  </Text>
                </View>
              </View>
            </Animated.View>
          )}

          {/* Apple-style action footer */}
          <View style={[styles.appleActionFooter, {backgroundColor: statusColor + '08'}]}>
            <View style={styles.appleActionContent}>
                {isBelow ? (
                <AlertTriangle size={14} color={statusColor} />
              ) : (
                <CheckCircle2 size={14} color={statusColor} />
              )}
              <Text style={[styles.appleActionText, {color: statusColor}]}>
                  {isBelow 
                  ? `Need ${requiredToReach} more classes to reach 75%`
                  : `Can miss ${margin} classes to stay above 75%`
                  }
                </Text>
              </View>
            </View>
        </View>
      </Animated.View>
    );
  };

  const renderHeader = (
    <Animated.View 
      entering={FadeInUp.delay(100)}
      style={styles.headerContainer}
    >
      <View>
        <AppHeader title="Attendance" onRefresh={onRefresh} edgeOffset={16} />
      </View>
      
      {/* Apple-style status bar */}
      <View style={styles.statusBar}>
        <View style={styles.statusInfo}>
          <Text style={styles.statusText}>
          Last updated {toRelativeTime(attQ.lastUpdated as any)}
        </Text>
        </View>
        
        <View style={styles.statusBadges}>
        {hasRecentUpdates && (
            <Animated.View 
              entering={BounceIn.springify()}
              style={[styles.statusBadge, styles.liveBadge]}
            >
              <Sparkles size={12} color={appleColors.info} />
              <Text style={[styles.badgeText, {color: appleColors.info}]}>
                Live
            </Text>
            </Animated.View>
        )}
          
        {!notificationsEnabled && (
            <View style={[styles.statusBadge, styles.manualBadge]}>
              <Clock size={12} color={appleColors.systemGray2} />
              <Text style={[styles.badgeText, {color: appleColors.systemGray2}]}>
                Manual
            </Text>
          </View>
        )}
      </View>
      </View>
      
      {/* Apple-style recent changes card */}
      {lastUpdateTime && (
        <Animated.View 
          entering={FadeInUp.springify()}
          style={styles.recentChangesCard}
        >
          <View style={styles.recentChangesHeader}>
            <View style={styles.recentChangesIcon}>
              <Sparkles size={16} color={appleColors.info} />
            </View>
            <View style={styles.recentChangesTitle}>
              <Text style={styles.recentChangesTitleText}>
                Recent Changes
            </Text>
              <Text style={styles.recentChangesTime}>
              {toRelativeTime(lastUpdateTime)}
            </Text>
            </View>
          </View>
          
      {recentChangesDisplay && recentChangesDisplay.length > 0 && (
            <View style={styles.recentChangesList}>
          {recentChangesDisplay.slice(0, 3).map((change, idx) => (
                <Animated.View 
                  key={idx} 
                  entering={FadeIn.delay(idx * 100)}
                  style={styles.recentChangeItem}
                >
                  <View style={[
                    styles.recentChangeIcon,
                    {
                      backgroundColor: change.changeType === 'increased' 
                        ? appleColors.success + '15' 
                        : change.changeType === 'decreased' 
                        ? appleColors.warning + '15' 
                        : appleColors.info + '15',
                      borderColor: change.changeType === 'increased' 
                        ? appleColors.success + '30' 
                        : change.changeType === 'decreased' 
                        ? appleColors.warning + '30' 
                        : appleColors.info + '30',
                    }
                  ]}>
                  {change.changeType === 'increased' ? (
                      <TrendingUp size={16} color={appleColors.success} />
                  ) : change.changeType === 'decreased' ? (
                      <TrendingDown size={16} color={appleColors.warning} />
                  ) : (
                      <Clock size={16} color={appleColors.info} />
                  )}
                  </View>
                  <View style={styles.recentChangeContent}>
                    <Text style={styles.recentChangeCourse}>
                      {change.courseCode}
                      {change.courseSlot === 'LAB' && (
                        <Text style={[styles.recentChangeSlot, {color: appleColors.info}]}> (Lab)</Text>
                      )}
                      {change.courseSlot === 'THEORY' && (
                        <Text style={[styles.recentChangeSlot, {color: appleColors.info}]}> (Theory)</Text>
                      )}
                    </Text>
                    <Text style={styles.recentChangeStats}>
                      {Math.max((change.previousState.conducted || 0) - (change.previousState.absent || 0), 0)}/{change.previousState.conducted || 0} → {Math.max((change.newState.conducted || 0) - (change.newState.absent || 0), 0)}/{change.newState.conducted || 0}
                    </Text>
                </View>
                </Animated.View>
              ))}
          {recentChangesDisplay.length > 3 && (
                <Text style={styles.recentChangesMore}>
              +{recentChangesDisplay.length - 3} more changes
                </Text>
              )}
            </View>
          )}
        </Animated.View>
      )}
    </Animated.View>
  );

  if (isFetching && (!items || items.length === 0)) {
    return (
      <DecorBackground>
        {renderHeader}
        <View style={styles.loadingContainer}>
          <View style={styles.loadingContent}>
            <Loader size={32} color={appleColors.info} strokeWidth={2.5} />
            <Text style={styles.loadingText}>
            Loading attendance data...
          </Text>
          </View>
        </View>
      </DecorBackground>
    );
  }

  if (!items || items.length === 0) {
    return (
      <DecorBackground>
        {renderHeader}
        <View style={styles.emptyContainer}>
          <View style={styles.emptyContent}>
            <View style={styles.emptyIcon}>
              <BarChart3 size={48} color={appleColors.systemGray2} />
            </View>
            <Text style={styles.emptyTitle}>
            No Attendance Data
          </Text>
            <Text style={styles.emptySubtitle}>
            Your attendance information will appear here once available.
            Pull down to refresh.
          </Text>
          </View>
        </View>
      </DecorBackground>
    );
  }

  const renderCombinedItem = ({item, index}: {item: any, index: number}) => {
    if (item.type === 'header') {
      const {title, count, color, icon: IconComponent, delay} = item.data;
      return (
        <Animated.View 
          entering={FadeInUp.delay(delay)}
          style={styles.appleSectionHeader}
        >
          <View style={styles.appleSectionContent}>
            <View style={[styles.appleSectionIcon, {backgroundColor: color + '12'}]}>
              <IconComponent size={18} color={color} />
          </View>
            <View style={styles.appleSectionText}>
              <Text style={[styles.appleSectionTitle, {color: color}]}>
            {title}
          </Text>
              <Text style={styles.appleSectionSubtitle}>
                {count} course{count !== 1 ? 's' : ''}
              </Text>
            </View>
            <View style={[styles.appleSectionBadge, {backgroundColor: color + '15'}]}>
              <Text style={[styles.appleSectionBadgeText, {color: color}]}>
            {count}
          </Text>
            </View>
          </View>
        </Animated.View>
      );
    } else {
      // Render the attendance card
      return renderCard({item: item.data, index});
    }
  };

  return (
    <DecorBackground>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {renderHeader}
      <FlatList
        data={combinedData}
        keyExtractor={(item, index) => `${item.type}-${item.section}-${index}`}
        renderItem={renderCombinedItem}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={isFetching || isManualChecking} onRefresh={onRefresh} />}
      />
      {/* Subtle Apple-style toast notification */}
      {snackVisible && (
        <Animated.View 
          entering={SlideInDown.duration(300).springify()}
          exiting={FadeOut.duration(200)}
          style={styles.appleToast}
        >
          <View style={styles.appleToastContent}>
            <View style={styles.appleToastIcon}>
              {snackType === 'success' ? (
                <CheckCircle size={16} color={appleColors.success} />
              ) : snackType === 'error' ? (
                <AlertCircle size={16} color={appleColors.error} />
              ) : snackType === 'warning' ? (
                <AlertTriangle size={16} color={appleColors.warning} />
              ) : (
                <Info size={16} color={appleColors.info} />
              )}
            </View>
            <Text style={styles.appleToastText}>
              {snackMsg}
            </Text>
          </View>
        </Animated.View>
      )}
    </DecorBackground>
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
  
  statusBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: APPLE_SPACING.sm,
  },
  
  statusInfo: {
    flex: 1,
  },
  
  statusText: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelTertiary,
  },
  
  statusBadges: {
    flexDirection: 'row',
    gap: APPLE_SPACING.sm,
  },
  
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.xs,
    paddingHorizontal: APPLE_SPACING.sm,
    paddingVertical: APPLE_SPACING.xs,
    borderRadius: APPLE_RADIUS.md,
    borderWidth: 0.5,
  },
  
  liveBadge: {
    backgroundColor: colors.info + '15',
    borderColor: colors.info + '30',
  },
  
  manualBadge: {
    backgroundColor: colors.systemGray2 + '15',
    borderColor: colors.systemGray2 + '30',
  },
  
  badgeText: {
    ...APPLE_TYPOGRAPHY.caption2,
    fontWeight: '600',
  },
  
  // Recent changes card with Apple's card design
  recentChangesCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: APPLE_RADIUS.lg,
    padding: APPLE_SPACING.lg,
    marginTop: APPLE_SPACING.md,
    borderWidth: 0.5,
    borderColor: colors.cardBorder,
  },
  
  recentChangesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.md,
    marginBottom: APPLE_SPACING.md,
  },
  
  recentChangesIcon: {
    width: 28,
    height: 28,
    borderRadius: APPLE_RADIUS.sm,
    backgroundColor: colors.info + '15',
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  recentChangesTitle: {
    flex: 1,
  },
  
  recentChangesTitleText: {
    ...APPLE_TYPOGRAPHY.callout,
    fontWeight: '600',
    color: colors.label,
  },
  
  recentChangesTime: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelTertiary,
    marginTop: 2,
  },
  
  recentChangesList: {
    gap: APPLE_SPACING.md,
  },
  
  recentChangeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.md,
  },
  
  recentChangeIcon: {
    width: 24,
    height: 24,
    borderRadius: APPLE_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  
  recentChangeContent: {
    flex: 1,
  },
  
  recentChangeCourse: {
    ...APPLE_TYPOGRAPHY.subhead,
    fontWeight: '600',
    color: colors.label,
  },
  
  recentChangeSlot: {
    color: colors.info,
  },
  
  recentChangeStats: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelSecondary,
    marginTop: 2,
  },
  
  recentChangeUnchanged: {
    color: colors.info,
  },
  
  recentChangePercentage: {
    fontWeight: '600',
  },
  
  recentChangesMore: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelTertiary,
    fontStyle: 'italic',
    textAlign: 'center',
    marginTop: APPLE_SPACING.sm,
  },
  
  // Apple-style section headers with proper spacing
  appleSectionHeader: {
    marginHorizontal: APPLE_SPACING.xl,
    marginTop: APPLE_SPACING.xxl,
    marginBottom: APPLE_SPACING.lg,
  },
  
  appleSectionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.md,
    backgroundColor: colors.cardBackground,
    borderRadius: APPLE_RADIUS.md,
    padding: APPLE_SPACING.lg,
    borderWidth: 0.5,
    borderColor: colors.cardBorder,
  },
  
  appleSectionIcon: {
    width: 32,
    height: 32,
    borderRadius: APPLE_RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  appleSectionText: {
    flex: 1,
  },
  
  appleSectionTitle: {
    ...APPLE_TYPOGRAPHY.headline,
    marginBottom: 2,
  },
  
  appleSectionSubtitle: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelTertiary,
  },
  
  appleSectionBadge: {
    paddingHorizontal: APPLE_SPACING.sm,
    paddingVertical: APPLE_SPACING.xs,
    borderRadius: APPLE_RADIUS.sm,
  },
  
  appleSectionBadgeText: {
    ...APPLE_TYPOGRAPHY.footnote,
    fontWeight: '600',
  },
  
  // Apple-style card styles with proper spacing and shadows
  appleCardContainer: {
    flex: 1,
    marginHorizontal: APPLE_SPACING.xl,
    marginBottom: APPLE_SPACING.lg,
  },
  
  appleCardContainerLive: {
    transform: [{scale: 1.01}],
  },
  
  appleCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: APPLE_RADIUS.lg,
    padding: APPLE_SPACING.xl,
    borderWidth: 0.5,
    borderColor: colors.cardBorder,
  },
  
  appleCardLive: {
    borderColor: colors.warning,
    borderWidth: 3,
    backgroundColor: colors.warning + '0F',
  },
  
  appleCardWarning: {
    borderColor: colors.warning,
    borderWidth: 3.5,
    backgroundColor: colors.warning + '14',
  },
  
  // Apple-style card header with proper typography
  appleCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: APPLE_SPACING.lg,
  },
  
  appleCourseInfo: {
    flex: 1,
    marginRight: APPLE_SPACING.md,
  },
  
  appleCourseTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.sm,
    marginBottom: APPLE_SPACING.xs,
  },
  
  appleCourseCode: {
    ...APPLE_TYPOGRAPHY.headline,
    color: colors.label,
  },
  
  appleLiveBadge: {
    width: 18,
    height: 18,
    borderRadius: APPLE_RADIUS.xs,
    backgroundColor: colors.warning,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  appleCourseTitle: {
    ...APPLE_TYPOGRAPHY.subhead,
    color: colors.labelSecondary,
    marginBottom: APPLE_SPACING.xs,
  },
  
  appleCourseFaculty: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelTertiary,
  },
  
  applePercentageContainer: {
    alignItems: 'center',
  },
  
  applePercentageText: {
    ...APPLE_TYPOGRAPHY.headline,
  },
  
  // Enhanced Apple-style progress bar with better visibility
  appleProgressContainer: {
    marginBottom: APPLE_SPACING.lg,
  },
  
  appleProgressTrack: {
    height: 6,
    backgroundColor: colors.systemGray5,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: APPLE_SPACING.sm,
  },
  
  appleProgressFill: {
    height: '100%',
    borderRadius: 3,
  },
  
  appleProgressLabel: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  
  appleProgressText: {
    ...APPLE_TYPOGRAPHY.subhead,
    fontWeight: '600',
  },
  
  appleProgressWarning: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.warning,
    fontWeight: '500',
  },
  
  // Apple-style stats row with proper boxes
  appleStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: APPLE_SPACING.lg,
    gap: APPLE_SPACING.sm,
  },
  
  appleStatBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.cardBackgroundSecondary,
    borderRadius: APPLE_RADIUS.md,
    padding: APPLE_SPACING.md,
    borderWidth: 1,
  },
  
  appleStatIcon: {
    width: 24,
    height: 24,
    borderRadius: APPLE_RADIUS.xs,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: APPLE_SPACING.xs,
  },
  
  appleStatLabel: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.labelTertiary,
    marginBottom: APPLE_SPACING.xs,
    textAlign: 'center',
  },
  
  appleStatValue: {
    ...APPLE_TYPOGRAPHY.subhead,
    fontWeight: '600',
    textAlign: 'center',
  },
  
  // Enhanced styles for live attendance changes
  appleStatBoxLive: {
    borderWidth: 1.5,
    transform: [{scale: 1.02}],
  },
  
  appleStatValueLive: {
    fontWeight: '700',
    fontSize: 16,
  },
  
  // Apple-style instant change alert with proper spacing
  appleInstantAlert: {
    borderRadius: APPLE_RADIUS.md,
    padding: APPLE_SPACING.md,
    marginBottom: APPLE_SPACING.lg,
  },
  
  appleInstantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.sm,
    marginBottom: APPLE_SPACING.sm,
  },
  
  appleInstantIcon: {
    width: 20,
    height: 20,
    borderRadius: APPLE_RADIUS.xs,
    backgroundColor: colors.cardBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  appleInstantTitle: {
    ...APPLE_TYPOGRAPHY.footnote,
    fontWeight: '600',
    flex: 1,
  },
  
  appleInstantStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.xs,
  },
  
  appleInstantFrom: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.labelSecondary,
  },
  
  appleInstantTo: {
    ...APPLE_TYPOGRAPHY.caption1,
    fontWeight: '600',
    color: colors.label,
  },
  
  appleInstantDelta: {
    ...APPLE_TYPOGRAPHY.caption1,
    fontWeight: '600',
  },
  
  // Apple-style action footer with proper spacing
  appleActionFooter: {
    borderRadius: APPLE_RADIUS.md,
    padding: APPLE_SPACING.md,
  },
  
  appleActionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.sm,
  },
  
  appleActionText: {
    ...APPLE_TYPOGRAPHY.footnote,
    fontWeight: '500',
    flex: 1,
  },
  
  // List styles with Apple spacing
  columnWrapper: {
    gap: APPLE_SPACING.lg,
    paddingHorizontal: APPLE_SPACING.xl,
  },
  
  listContent: {
    gap: APPLE_SPACING.lg,
    paddingHorizontal: 0,
    paddingBottom: APPLE_SPACING.xxxl,
  },
  
  // Loading and empty states with Apple design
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
  
  // Subtle Apple-style toast notification
  appleToast: {
    position: 'absolute',
    top: 100,
    left: APPLE_SPACING.xl,
    right: APPLE_SPACING.xl,
    zIndex: 1000,
  },
  
  appleToastContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: APPLE_SPACING.lg,
    paddingVertical: APPLE_SPACING.md,
    backgroundColor: colors.cardBackground,
    borderRadius: APPLE_RADIUS.xl,
    borderWidth: 0.5,
    borderColor: colors.cardBorder,
  },
  
  appleToastIcon: {
    marginRight: APPLE_SPACING.sm,
  },
  
  appleToastText: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.label,
    flex: 1,
  },
});





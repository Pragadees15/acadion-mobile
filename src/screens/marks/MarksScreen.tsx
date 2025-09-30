import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {FlatList, RefreshControl, ScrollView, useWindowDimensions, View, StyleSheet, StatusBar} from 'react-native';
import {Text, useTheme, Snackbar} from 'react-native-paper';
import Animated, {FadeInDown, FadeInUp} from 'react-native-reanimated';
import {AppHeader, DecorBackground} from '@components';
import {useOptimizedMarksQuery, useOptimizedCourseQuery, useOptimizedRefresh} from '@state/query/optimizedHooks';
import {toRelativeTime} from '@utils/time';
import {
  useNetworkState,
  categorizeError,
  getErrorMessage,
  logError,
} from '../../utils';
// theme imports not needed here; using local Apple palette
import {
  Award,
  BookOpen,
  TrendingUp,
  Target,
  CheckCircle2,
  AlertTriangle,
  Loader,
} from 'lucide-react-native';

type MarkItem = {
  course: string;
  category: string;
  marks: {exam: string; obtained: number; maxMark: number}[];
  total: {obtained: number; maxMark: number};
};

type CourseInfo = {
  courseTitle?: string;
  courseCode?: string;
  courseCategory?: string;
  courseCredit?: number;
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

export default function MarksScreen(): React.JSX.Element {
  const theme = useTheme();
  const networkState = useNetworkState();
  const { refreshQuery } = useOptimizedRefresh();
  const marksQ = useOptimizedMarksQuery();
  const courseQ = useOptimizedCourseQuery();
  const [items, setItems] = useState<MarkItem[]>([]);
  const [courseMap, setCourseMap] = useState<Record<string, CourseInfo>>({});
  const [snackVisible, setSnackVisible] = useState(false);
  const [snackMsg, setSnackMsg] = useState('');
  const {width} = useWindowDimensions();
  // Keep "Last updated" relative time fresh while staying on screen
  const [relativeNow, setRelativeNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setRelativeNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  // Determine if we're in dark mode
  const isDark = theme.dark || theme.colors.surface === '#000000' || theme.colors.background === '#000000';
  const appleColors = getAppleColors(isDark);
  
  // Create dynamic styles (initialized after numColumns)

  // Removed custom LoadingState; rely on query isFetching instead

  // Enhanced refresh handler with offline checks and error handling
  const onRefresh = useCallback(async () => {
    if (!networkState.isConnected) {
      console.log('[Marks] Skipping refresh - offline');
      setSnackMsg('You\'re offline. Connect to the internet to refresh data.');
      setSnackVisible(true);
      return;
    }

    try {
      // Use optimized refresh with timeout protection
      await Promise.all([
        refreshQuery('optimized_marks', true),
        refreshQuery('optimized_course', true)
      ]);
      
      // Defer success toast until new data is visible to user
      try {
        const prevUpdatedAt = marksQ.lastUpdated as number | undefined;
        const start = Date.now();
        // Wait briefly for queries to settle and UI to reflect
        while ((marksQ.isFetching || courseQ.isFetching || (marksQ.lastUpdated === prevUpdatedAt)) && (Date.now() - start < 1500)) {
          // eslint-disable-next-line no-await-in-loop
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      } catch {}
      
      setSnackMsg('Marks data refreshed successfully!');
      setSnackVisible(true);
      setTimeout(() => setSnackVisible(false), 3000);
    } catch (error) {
      const appError = categorizeError(error, 'MarksRefresh');
      const errorMessage = getErrorMessage(appError);
      setSnackMsg(errorMessage);
      setSnackVisible(true);
      logError(appError);
    }
  }, [networkState.isConnected, refreshQuery]);

  useEffect(() => {
    setItems(((marksQ.data as any[]) || []) as MarkItem[]);
  }, [marksQ.data]);

  useEffect(() => {
    const list = (courseQ.data as any[]) || [];
    const map: Record<string, CourseInfo> = {};
    list.forEach((c: any) => {
      const title = String(c.courseTitle ?? c.title ?? '').trim();
      const code = String(c.courseCode ?? c.code ?? '').trim();
      const info: CourseInfo = {
        courseTitle: title || undefined,
        courseCode: code || undefined,
        courseCategory: c.courseCategory ?? c.category,
        courseCredit: Number(c.courseCredit ?? c.credit ?? 0) || undefined,
      };
      if (title) map[title] = info;
      if (code) map[code] = info;
    });
    setCourseMap(map);
  }, [courseQ.data]);

  const theoryItems = useMemo(
    () => (items || []).filter(i => String(i.category ?? '').toLowerCase() === 'theory'),
    [items],
  );
  const practicalItems = useMemo(
    () => (items || []).filter(i => String(i.category ?? '').toLowerCase() === 'practical'),
    [items],
  );



  const numColumns = useMemo(() => {
    if (width >= 1280) return 4; // xl
    if (width >= 992) return 3; // lg
    if (width >= 768) return 2; // md
    return 1; // sm
  }, [width]);

  // Create dynamic styles now that numColumns is computed
  const styles = useMemo(() => createStyles(appleColors, numColumns), [appleColors, numColumns]);

  const renderCard = useCallback((item: MarkItem) => {
    const info = courseMap[item.course ?? ''] ?? {};
    const credit = info.courseCredit;
    const code = info.courseCode;
    const title = info.courseTitle;
    const category = item.category || info.courseCategory || 'Theory';

    const hasMarks = Array.isArray(item.marks) && item.marks.length > 0 &&
      ((item.total?.maxMark ?? 0) > 0 || item.marks.some(m => (m.obtained ?? 0) > 0));

    const typeLetter = (category || 'T').slice(0, 1).toUpperCase();
    const percentage = (item.total?.maxMark ?? 0) > 0 ? ((item.total?.obtained ?? 0) / (item.total?.maxMark ?? 1)) * 100 : 0;

    const getPerformanceColor = (perc: number) => {
      if (perc >= 85) return appleColors.success;
      if (perc >= 70) return appleColors.info;
      if (perc >= 50) return appleColors.warning;
      return appleColors.error;
    };

    const getPerformanceIcon = (perc: number) => {
      if (perc >= 85) return <Award size={14} color={appleColors.success} />;
      if (perc >= 70) return <CheckCircle2 size={14} color={appleColors.info} />;
      if (perc >= 50) return <TrendingUp size={14} color={appleColors.warning} />;
      return <AlertTriangle size={14} color={appleColors.error} />;
    };

    return (
      <Animated.View
        entering={FadeInDown.delay(100)}
        style={{flex: 1}}
      >
        <View style={styles.markCard}>
          <View style={styles.markCardContent}>
            {/* Apple-Style Header */}
            <View style={styles.markCardHeader}>
              <View style={styles.markCardTitleContainer}>
                <Text
                  numberOfLines={2}
                  style={styles.markCardTitle}
                >
                  {title || String(item.course)}
                </Text>
                {code && (
                  <Text style={styles.markCardCode}>
                    {code}
                  </Text>
                )}
              </View>

              {/* Performance Badge */}
              {hasMarks && (
                <View style={[styles.performanceBadge, {backgroundColor: getPerformanceColor(percentage) + '15', borderColor: getPerformanceColor(percentage) + '30'}]}>
                  {getPerformanceIcon(percentage)}
                  <Text style={[styles.performanceBadgeText, {color: getPerformanceColor(percentage)}]}>
                    {percentage.toFixed(0)}%
                  </Text>
                </View>
              )}
            </View>

            {/* Marks Section */}
            <View style={styles.marksSection}>
              {hasMarks ? (
                <View style={styles.marksList}>
                  {item.marks.map((m, i) => (
                    <View
                      key={`${m.exam}-${i}`}
                      style={styles.markItem}
                    >
                      <Text
                        numberOfLines={1}
                        style={styles.markItemLabel}
                      >
                        {m.exam}
                      </Text>
                      <View style={styles.markItemScore}>
                        <Text style={[styles.markItemObtained, {color: appleColors.success}]}>{
                          typeof m.obtained === 'string' && isNaN(Number(m.obtained)) ? 'NaN' : m.obtained
                        }</Text>
                        <Text style={styles.markItemSeparator}>|</Text>
                        <Text style={[styles.markItemMax, {color: appleColors.info}]}>{m.maxMark}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={styles.noMarksContainer}>
                  <AlertTriangle size={20} color={appleColors.error} />
                  <Text style={[styles.noMarksText, {color: appleColors.error}]}>No Marks Available</Text>
                </View>
              )}
            </View>

            {/* Apple-Style Footer */}
            <View style={styles.markCardFooter}>
              {/* Category and Credit */}
              <View style={styles.categoryContainer}>
                <View style={[styles.categoryBadge, {backgroundColor: appleColors.info + '15', borderColor: appleColors.info + '30'}]}>
                  <Text style={[styles.categoryBadgeText, {color: appleColors.info}]}>{typeLetter}</Text>
                </View>
                {typeof credit === 'number' && (
                  <>
                    <Text style={styles.categorySeparator}>•</Text>
                    <Text style={styles.creditText}>
                      {credit} Credits
                    </Text>
                  </>
                )}
              </View>

              {/* Total Score */}
              <View style={styles.totalContainer}>
                <Text style={styles.totalLabel}>Total</Text>
                <View style={styles.totalScore}>
                  <Text style={[styles.totalObtained, {color: appleColors.success}]}>{item.total?.obtained ?? 0}</Text>
                  <Text style={styles.totalSeparator}>/</Text>
                  <Text style={[styles.totalMax, {color: appleColors.info}]}>{item.total?.maxMark ?? 0}</Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      </Animated.View>
    );
  }, [courseMap, appleColors, styles]);


  if ((marksQ.isFetching || courseQ.isFetching) && items.length === 0) {
    return (
      <DecorBackground>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <View style={styles.headerContainer}>
          <View>
            <AppHeader title="Marks" onRefresh={onRefresh} edgeOffset={16} />
          </View>
          <View style={styles.lastUpdatedContainer}>
            <Text style={styles.lastUpdatedText}>
              Last updated {toRelativeTime(marksQ.lastUpdated as any)}
            </Text>
          </View>
        </View>
        <View style={styles.loadingContainer}>
          <View style={styles.loadingContent}>
            <Loader size={32} color={appleColors.info} strokeWidth={2.5} />
            <Text style={styles.loadingText}>
              Loading marks data...
            </Text>
          </View>
        </View>
      </DecorBackground>
    );
  }

  if (!items || items.length === 0) {
    return (
      <DecorBackground>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
        <View style={styles.headerContainer}>
          <View>
            <AppHeader title="Marks" onRefresh={onRefresh} edgeOffset={16} />
          </View>
          <View style={styles.lastUpdatedContainer}>
            <Text style={styles.lastUpdatedText}>
              Last updated {toRelativeTime(marksQ.lastUpdated as any)}
            </Text>
          </View>
        </View>
        <View style={styles.emptyContainer}>
          <View style={styles.emptyContent}>
            <View style={styles.emptyIcon}>
              <Award size={48} color={appleColors.systemGray2} />
            </View>
            <Text style={styles.emptyTitle}>
              No Marks Data
            </Text>
            <Text style={styles.emptySubtitle}>
              Your marks information will appear here once available.
              Pull down to refresh.
            </Text>
          </View>
        </View>
      </DecorBackground>
    );
  }

  return (
    <DecorBackground>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {/* Apple-Style Header Section */}
      <Animated.View
        entering={FadeInUp.delay(100)}
        style={styles.headerContainer}
      >
        <AppHeader title="Marks" onRefresh={onRefresh} edgeOffset={16} />
        <View style={styles.lastUpdatedContainer}>
          <Text style={styles.lastUpdatedText}>
            Last updated {toRelativeTime(marksQ.lastUpdated as any)}
          </Text>
        </View>
      </Animated.View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={marksQ.isFetching || courseQ.isFetching} onRefresh={onRefresh} />}>
        {/* Apple-Style Theory Section Header */}
        <Animated.View
          entering={FadeInUp.delay(200)}
          style={styles.sectionHeaderContainer}
        >
          <View style={styles.sectionHeaderContent}>
            <View style={styles.sectionHeaderLeft}>
              <View style={[styles.sectionHeaderIcon, {backgroundColor: appleColors.info + '15'}]}>
                <BookOpen size={18} color={appleColors.info} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={[styles.sectionHeaderTitle, {color: appleColors.info}]}>
                  Theory Courses
                </Text>
                <Text style={styles.sectionHeaderSubtitle}>
                  {theoryItems.length} course{theoryItems.length !== 1 ? 's' : ''} available
                </Text>
              </View>
            </View>

            <View style={[styles.sectionHeaderBadge, {backgroundColor: appleColors.info + '15'}]}>
              <Text style={[styles.sectionHeaderBadgeText, {color: appleColors.info}]}>
                {theoryItems.filter(item => (item.total?.maxMark ?? 0) > 0).length}
              </Text>
            </View>
          </View>
        </Animated.View>
        <FlatList
          data={theoryItems}
          key={`theory-${numColumns}`}
          keyExtractor={(it, idx) => `${it.course}-t-${idx}`}
          renderItem={({item}) => (
            <View
              accessibilityRole="button"
              accessibilityLabel={`Theory marks for ${item.course}: ${item.total?.obtained ?? 0} out of ${item.total?.maxMark ?? 0}`}
              accessibilityHint="Tap to view detailed marks breakdown"
            >
              {renderCard(item)}
            </View>
          )}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
          contentContainerStyle={styles.listContent}
          scrollEnabled={false}
          // Performance optimizations
          removeClippedSubviews={true}
          maxToRenderPerBatch={10}
          updateCellsBatchingPeriod={50}
          initialNumToRender={10}
          windowSize={10}
        />

        {/* Apple-Style Practical Section Header */}
        <Animated.View
          entering={FadeInUp.delay(300)}
          style={[styles.sectionHeaderContainer, {marginTop: APPLE_SPACING.sm}]}
        >
          <View style={styles.sectionHeaderContent}>
            <View style={styles.sectionHeaderLeft}>
              <View style={[styles.sectionHeaderIcon, {backgroundColor: appleColors.success + '15'}]}>
                <Target size={18} color={appleColors.success} />
              </View>
              <View style={styles.sectionHeaderText}>
                <Text style={[styles.sectionHeaderTitle, {color: appleColors.success}]}>
                  Practical Courses
                </Text>
                <Text style={styles.sectionHeaderSubtitle}>
                  {practicalItems.length} course{practicalItems.length !== 1 ? 's' : ''} available
                </Text>
              </View>
            </View>

            <View style={[styles.sectionHeaderBadge, {backgroundColor: appleColors.success + '15'}]}>
              <Text style={[styles.sectionHeaderBadgeText, {color: appleColors.success}]}>
                {practicalItems.filter(item => (item.total?.maxMark ?? 0) > 0).length}
              </Text>
            </View>
          </View>
        </Animated.View>
        <FlatList
          data={practicalItems}
          key={`practical-${numColumns}`}
          keyExtractor={(it, idx) => `${it.course}-p-${idx}`}
          renderItem={({item}) => (
            <View
              accessibilityRole="button"
              accessibilityLabel={`Practical marks for ${item.course}: ${item.total?.obtained ?? 0} out of ${item.total?.maxMark ?? 0}`}
              accessibilityHint="Tap to view detailed marks breakdown"
            >
              {renderCard(item)}
            </View>
          )}
          numColumns={numColumns}
          columnWrapperStyle={numColumns > 1 ? styles.columnWrapper : undefined}
          contentContainerStyle={[styles.listContent, {paddingBottom: APPLE_SPACING.xxxl}]}
          scrollEnabled={false}
          // Performance optimizations
          removeClippedSubviews={true}
          maxToRenderPerBatch={10}
          updateCellsBatchingPeriod={50}
          initialNumToRender={10}
          windowSize={10}
        />
      </ScrollView>

      {/* Apple-Style Snackbar */}
      <Snackbar
        visible={snackVisible}
        onDismiss={() => setSnackVisible(false)}
        duration={3000}
        style={styles.snackbar}
        theme={{
          colors: {
            onSurface: '#FFFFFF',
            surface: 'rgba(28, 28, 30, 0.95)',
            primary: appleColors.systemBlue,
            accent: appleColors.systemBlue,
          },
        }}
        action={{
          label: 'Dismiss',
          onPress: () => setSnackVisible(false),
          textColor: appleColors.systemBlue,
        }}
      >
        <Text style={styles.snackbarText}>{snackMsg}</Text>
      </Snackbar>
    </DecorBackground>
  );
}

// Authentic Apple-style StyleSheet with comprehensive dark mode support
const createStyles = (colors: any, numColumns?: number) => StyleSheet.create({
  // Overall scroll content spacing
  scrollContent: {
    paddingVertical: APPLE_SPACING.sm,
    gap: APPLE_SPACING.lg,
    paddingHorizontal: (numColumns && numColumns > 1) ? 0 : APPLE_SPACING.xl,
  },
  // Header styles with Apple's precise spacing
  headerContainer: {
    paddingHorizontal: APPLE_SPACING.xl,
    paddingTop: APPLE_SPACING.xs,
    paddingBottom: APPLE_SPACING.md,
  },
  
  lastUpdatedContainer: {
    marginTop: APPLE_SPACING.sm,
  },
  
  lastUpdatedText: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelTertiary,
  },
  
  // Section header styles
  sectionHeaderContainer: {
    paddingHorizontal: (numColumns && numColumns > 1) ? APPLE_SPACING.xl : 0,
    marginBottom: APPLE_SPACING.sm,
  },
  
  sectionHeaderContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: APPLE_SPACING.xs,
  },
  
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.sm,
    flex: 1,
  },
  
  sectionHeaderIcon: {
    width: 28,
    height: 28,
    borderRadius: APPLE_RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 0.5,
  },
  
  sectionHeaderText: {
    flex: 1,
  },
  
  sectionHeaderTitle: {
    ...APPLE_TYPOGRAPHY.subhead,
    marginBottom: 2,
  },
  
  sectionHeaderSubtitle: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.labelTertiary,
  },
  
  sectionHeaderBadge: {
    borderRadius: APPLE_RADIUS.sm,
    paddingHorizontal: APPLE_SPACING.xs,
    paddingVertical: 2,
    borderWidth: 0.5,
  },
  
  sectionHeaderBadgeText: {
    ...APPLE_TYPOGRAPHY.caption1,
    fontWeight: '700',
  },
  
  // List styles
  columnWrapper: {
    gap: APPLE_SPACING.md,
    paddingHorizontal: APPLE_SPACING.xl,
  },
  
  listContent: {
    gap: APPLE_SPACING.md,
    paddingHorizontal: 0,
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
  
  // Apple-Style Snackbar styles
  snackbar: {
    backgroundColor: 'rgba(28, 28, 30, 0.95)',
    borderRadius: APPLE_RADIUS.xl,
    marginHorizontal: APPLE_SPACING.lg,
    marginBottom: APPLE_SPACING.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  
  snackbarText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },
  
  // Mark card styles
  markCard: {
    backgroundColor: colors.cardBackground,
    borderRadius: APPLE_RADIUS.xxl, // iOS 17-like larger radius
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardBorder,
    // Softer iOS-style shadow for premium feel
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  
  markCardContent: {
    padding: APPLE_SPACING.md,
    gap: APPLE_SPACING.md,
  },
  
  markCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingBottom: APPLE_SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.separator,
  },
  
  markCardTitleContainer: {
    flex: 1,
    paddingRight: APPLE_SPACING.sm,
  },
  
  markCardTitle: {
    ...APPLE_TYPOGRAPHY.callout,
    color: colors.label,
    fontWeight: '600',
    marginBottom: 2,
  },
  
  markCardCode: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.info,
    fontWeight: '500',
  },
  
  performanceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: APPLE_RADIUS.sm,
    paddingHorizontal: APPLE_SPACING.xs,
    paddingVertical: 2,
    borderWidth: StyleSheet.hairlineWidth,
    gap: APPLE_SPACING.xs,
  },
  
  performanceBadgeText: {
    ...APPLE_TYPOGRAPHY.caption1,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  
  marksSection: {
    minHeight: 48,
  },
  
  marksList: {
    gap: APPLE_SPACING.sm,
  },
  
  markItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.fillSecondary,
    borderRadius: APPLE_RADIUS.sm,
    paddingHorizontal: APPLE_SPACING.md,
    paddingVertical: APPLE_SPACING.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  },
  
  markItemLabel: {
    flex: 1,
    marginRight: APPLE_SPACING.md,
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.labelSecondary,
    fontWeight: '500',
  },
  
  markItemScore: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.systemBackground,
    borderRadius: APPLE_RADIUS.xs,
    paddingHorizontal: APPLE_SPACING.xs,
    paddingVertical: 2,
    gap: APPLE_SPACING.xs,
  },
  
  markItemObtained: {
    ...APPLE_TYPOGRAPHY.caption1,
    fontWeight: '700',
  },
  
  markItemSeparator: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.labelTertiary,
  },
  
  markItemMax: {
    ...APPLE_TYPOGRAPHY.caption1,
    fontWeight: '700',
  },
  
  noMarksContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: APPLE_SPACING.md,
    gap: APPLE_SPACING.sm,
  },
  
  noMarksText: {
    ...APPLE_TYPOGRAPHY.footnote,
    fontWeight: '500',
  },
  
  markCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: APPLE_SPACING.sm,
  },
  
  categoryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.fillTertiary,
    borderRadius: APPLE_RADIUS.sm,
    paddingHorizontal: APPLE_SPACING.xs,
    paddingVertical: 2,
    gap: APPLE_SPACING.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  },
  
  categoryBadge: {
    borderRadius: APPLE_RADIUS.xs,
    paddingHorizontal: APPLE_SPACING.xs,
    paddingVertical: 2,
    borderWidth: StyleSheet.hairlineWidth,
  },
  
  categoryBadgeText: {
    ...APPLE_TYPOGRAPHY.caption2,
    fontWeight: '700',
  },
  
  categorySeparator: {
    ...APPLE_TYPOGRAPHY.caption2,
    color: colors.labelTertiary,
  },
  
  creditText: {
    ...APPLE_TYPOGRAPHY.caption2,
    color: colors.labelSecondary,
    fontWeight: '600',
  },
  
  totalContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.fillTertiary,
    borderRadius: APPLE_RADIUS.sm,
    paddingHorizontal: APPLE_SPACING.xs,
    paddingVertical: 2,
    gap: APPLE_SPACING.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.separator,
  },
  
  totalLabel: {
    ...APPLE_TYPOGRAPHY.caption2,
    color: colors.labelSecondary,
    fontWeight: '600',
  },
  
  totalScore: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.systemBackground,
    borderRadius: APPLE_RADIUS.xs,
    paddingHorizontal: APPLE_SPACING.sm,
    paddingVertical: APPLE_SPACING.xs,
    gap: APPLE_SPACING.xs,
  },
  
  totalObtained: {
    ...APPLE_TYPOGRAPHY.caption2,
    fontWeight: '700',
  },
  
  totalSeparator: {
    ...APPLE_TYPOGRAPHY.caption2,
    color: colors.labelTertiary,
  },
  
  totalMax: {
    ...APPLE_TYPOGRAPHY.caption2,
    fontWeight: '700',
  },
});



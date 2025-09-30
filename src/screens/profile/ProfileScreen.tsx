import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {RefreshControl, ScrollView, View, Pressable, StyleSheet, StatusBar} from 'react-native';
import {Avatar, Divider, List, Text, useTheme, Button, Surface, Chip, Badge, Snackbar} from 'react-native-paper';
import {AppHeader, DecorBackground, GlassCard} from '@components';
import Animated, {FadeInDown, ReduceMotion, FadeInUp, SlideInRight} from 'react-native-reanimated';
import {useAuth} from '@state/auth/AuthContext';
import {useOptimizedUserInfoQuery, useOptimizedRefresh} from '@state/query/optimizedHooks';
import {
  useNetworkState,
  categorizeError,
  getErrorMessage,
  logError,
} from '../../utils';
import {colors, spacing, borderRadius, typography} from '../../theme/designSystem';
import {toRelativeTime} from '@utils/time';
import {getInitials} from '@utils/initialsUtils';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Calendar,
  BookOpen,
  GraduationCap,
  Users,
  Building,
  Hash,
  Edit,
  Share,
  Settings,
  LogOut,
  Sparkles,
  Shield,
  Activity,
  WifiOff,
} from 'lucide-react-native';

// Apple Design System Constants
const getAppleColors = (isDark: boolean = true) => ({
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

type AnyObject = Record<string, any>;

function getField(obj: AnyObject | undefined, keys: string[], fallback?: any) {
  if (!obj) return fallback;
  for (const k of keys) {
    const v = obj[k as keyof AnyObject];
    if (v !== undefined && v !== null && `${v}`.trim() !== '') return v;
  }
  return fallback;
}




export default function ProfileScreen(): React.JSX.Element {
  const theme = useTheme();
  const {logout} = useAuth();
  const userQ = useOptimizedUserInfoQuery();
  const networkState = useNetworkState();
  const { refreshQuery } = useOptimizedRefresh();
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [snackVisible, setSnackVisible] = useState(false);
  const [snackMsg, setSnackMsg] = useState('');
  // Keep relative time text fresh on-screen
  const [relativeNow, setRelativeNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setRelativeNow(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const user = (userQ.data as AnyObject) || null;
  
  // Apple design system
  const appleColors = getAppleColors(true); // Always dark mode
  const styles = createStyles(appleColors);

  // Removed custom LoadingState; rely on query isFetching instead

  // Enhanced refresh handler with offline checks and error handling
  const onRefresh = useCallback(async () => {
    if (!networkState.isConnected) {
      console.log('[Profile] Skipping refresh - offline');
      setSnackMsg('You\'re offline. Connect to the internet to refresh data.');
      setSnackVisible(true);
      return;
    }

    try {
      await refreshQuery('optimized_userInfo', true);
      // Defer: wait a beat so header timestamp and content reflect new data
      try {
        const prev = userQ.lastUpdated as number | undefined;
        const start = Date.now();
        while (userQ.isFetching && (Date.now() - start < 1200)) { await new Promise(r => setTimeout(r, 100)); }
        if (prev === userQ.lastUpdated) { await new Promise(r => setTimeout(r, 150)); }
      } catch {}
      
      // Update timestamp after successful refresh
      if (userQ.lastUpdated) {
        setLastUpdatedAt(userQ.lastUpdated);
      }
    } catch (error) {
      const appError = categorizeError(error, 'ProfileRefresh');
      const errorMessage = getErrorMessage(appError);
      setSnackMsg(errorMessage);
      setSnackVisible(true);
      logError(appError);
    }
  }, [networkState.isConnected, refreshQuery, userQ.lastUpdated]);

  // Set initial timestamp when data loads
  useEffect(() => {
    if (userQ.data && userQ.lastUpdated) {
      setLastUpdatedAt(userQ.lastUpdated);
    }
  }, [userQ.data, userQ.lastUpdated]);

  const name = useMemo(() => String(getField(user ?? undefined, ['name', 'fullName'], 'Student')), [user]);
  const department = useMemo(() => {
    // Prefer explicit department/branch keys; fall back to program/degree if missing
    const dept = getField(user ?? undefined, ['department', 'dept', 'branch', 'departmentName'], undefined);
    if (dept != null && String(dept).trim() !== '') return String(dept);
    const fallback = getField(user ?? undefined, ['program', 'programme', 'course', 'specialization', 'degree'], '-');
    return String(fallback);
  }, [user]);

  const regNo = String(getField(user ?? undefined, ['registrationNumber', 'regNumber', 'regno', 'registerNumber', 'rollNo'], '-'));
  const mobile = String(getField(user ?? undefined, ['mobile', 'mobileNumber', 'phone', 'phoneNumber', 'contact'], '-'));
  const semester = String(getField(user ?? undefined, ['semester', 'sem'], '-'));
  const section = String(getField(user ?? undefined, ['section', 'sec'], '-'));

  const initials = getInitials(name, 'U');

  // Determine online status based on network connectivity
  const isOnline = networkState.isConnected && networkState.isInternetReachable !== false;
  const statusColor = isOnline ? appleColors.success : appleColors.error;
  const StatusIcon = isOnline ? Activity : WifiOff;

  return (
    <DecorBackground>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      {/* Apple-Style Header - Fixed at Top */}
      <Animated.View
        entering={FadeInUp.delay(100)}
        style={styles.headerContainer}
      >
        <View>
          <AppHeader title="Profile" onRefresh={onRefresh} edgeOffset={16} />
        </View>
        <Text style={styles.lastUpdatedText}>
          Last updated {toRelativeTime(lastUpdatedAt)}
        </Text>
      </Animated.View>

      <ScrollView
        refreshControl={<RefreshControl refreshing={userQ.isFetching} onRefresh={onRefresh} />}
        contentContainerStyle={{paddingBottom: 32}}
        showsVerticalScrollIndicator={false}
      >

        {/* Apple-Style Profile Header */}
        <Animated.View
          entering={FadeInDown.delay(200)}
          style={styles.profileHeaderContainer}
        >
          {/* Clean Avatar */}
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {initials}
              </Text>
            </View>

            {/* Minimal Status Indicator */}
            <View style={[styles.statusIndicator, {backgroundColor: statusColor}]} />
          </View>

          {/* Clean Name and Info */}
          <View style={styles.nameContainer}>
            <Text style={styles.nameText}>
              {name}
            </Text>
            <Text style={styles.departmentText}>
              {department}
            </Text>
          </View>
        </Animated.View>

        {/* Apple-Style Info Cards */}
        <View style={styles.cardsContainer}>

          {/* Personal Information Card */}
          <Animated.View entering={FadeInUp.delay(300)}>
            <View style={styles.card}>
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>
                  Personal Information
                </Text>

                {/* Registration Number */}
                <View style={styles.infoRow}>
                  <View style={styles.infoRowLeft}>
                    <View style={styles.infoIcon}>
                      <Hash size={16} color={appleColors.label} />
                    </View>
                    <Text style={styles.infoLabel} numberOfLines={1}>
                      Reg No
                    </Text>
                  </View>
                  <Text style={styles.infoValue} numberOfLines={1}>
                    {regNo}
                  </Text>
                </View>

                {/* Mobile Number */}
                <View style={[styles.infoRow, styles.infoRowLast]}>
                  <View style={styles.infoRowLeft}>
                    <View style={styles.infoIcon}>
                      <Phone size={16} color={appleColors.label} />
                    </View>
                    <Text style={styles.infoLabel} numberOfLines={1}>
                      Mobile Number
                    </Text>
                  </View>
                  <Text style={styles.infoValue} numberOfLines={1}>
                    {mobile}
                  </Text>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Academic Information Card */}
          <Animated.View entering={FadeInUp.delay(400)}>
            <View style={styles.card}>
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>
                  Academic Information
                </Text>

                {/* Semester */}
                <View style={styles.infoRow}>
                  <View style={styles.infoRowLeft}>
                    <View style={styles.infoIcon}>
                      <Calendar size={16} color={appleColors.label} />
                    </View>
                    <Text style={styles.infoLabel} numberOfLines={1}>
                      Semester
                    </Text>
                  </View>
                  <Text style={styles.infoValue} numberOfLines={1}>
                    {semester}
                  </Text>
                </View>

                {/* Section */}
                <View style={[styles.infoRow, styles.infoRowLast]}>
                  <View style={styles.infoRowLeft}>
                    <View style={styles.infoIcon}>
                      <Users size={16} color={appleColors.label} />
                    </View>
                    <Text style={styles.infoLabel} numberOfLines={1}>
                      Section
                    </Text>
                  </View>
                  <Text style={styles.infoValue} numberOfLines={1}>
                    {section}
                  </Text>
                </View>
              </View>
            </View>
          </Animated.View>

          {/* Account Actions Card */}
          <Animated.View entering={FadeInUp.delay(500)}>
            <View style={styles.card}>
              <View style={styles.cardContent}>
                <Text style={styles.cardTitle}>
                  Account Management
                </Text>

                {/* Sign Out Button */}
                <Pressable
                  onPress={logout}
                  style={({pressed}) => [
                    styles.signOutButton,
                    pressed && styles.signOutButtonPressed
                  ]}
                >
                  <LogOut size={20} color={appleColors.error} />
                  <Text style={styles.signOutText}>
                    Sign Out
                  </Text>
                </Pressable>
              </View>
            </View>
          </Animated.View>
        </View>
      </ScrollView>

      {/* Apple-Style Snackbar */}
      <Snackbar
        visible={snackVisible}
        onDismiss={() => setSnackVisible(false)}
        duration={4000}
        style={styles.snackbar}
        action={{
          label: 'Dismiss',
          onPress: () => setSnackVisible(false),
        }}
      >
        {snackMsg}
      </Snackbar>
    </DecorBackground>
  );
}

// Apple Design System Styles
const createStyles = (colors: ReturnType<typeof getAppleColors>) => StyleSheet.create({
  // Header styles
  headerContainer: {
    paddingHorizontal: APPLE_SPACING.lg,
    paddingTop: APPLE_SPACING.sm,
    paddingBottom: APPLE_SPACING.lg,
  },
  lastUpdatedText: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelTertiary,
    marginTop: APPLE_SPACING.xs,
  },

  // Profile header styles
  profileHeaderContainer: {
    paddingHorizontal: APPLE_SPACING.xl,
    marginBottom: APPLE_SPACING.huge,
    alignItems: 'center',
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: APPLE_SPACING.xxl,
  },
  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.fillSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.separator,
  },
  avatarText: {
    ...APPLE_TYPOGRAPHY.title1,
    color: colors.label,
    textAlign: 'center',
  },
  statusIndicator: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.systemBackground,
  },
  nameContainer: {
    alignItems: 'center',
    gap: APPLE_SPACING.sm,
  },
  nameText: {
    ...APPLE_TYPOGRAPHY.title1,
    color: colors.label,
    textAlign: 'center',
  },
  departmentText: {
    ...APPLE_TYPOGRAPHY.body,
    color: colors.labelSecondary,
    textAlign: 'center',
  },

  // Cards container
  cardsContainer: {
    paddingHorizontal: APPLE_SPACING.xl,
    gap: APPLE_SPACING.xl,
  },

  // Card styles
  card: {
    backgroundColor: colors.cardBackground,
    borderRadius: APPLE_RADIUS.lg,
    borderWidth: 1,
    borderColor: colors.cardBorder,
  },
  cardContent: {
    padding: APPLE_SPACING.xl,
  },
  cardTitle: {
    ...APPLE_TYPOGRAPHY.footnote,
    color: colors.labelTertiary,
    marginBottom: APPLE_SPACING.lg,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    fontWeight: '500',
  },

  // Info row styles
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: APPLE_SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.separator,
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: APPLE_SPACING.md,
    flex: 1,
    minWidth: 0,
  },
  infoIcon: {
    width: 32,
    height: 32,
    borderRadius: APPLE_RADIUS.sm,
    backgroundColor: colors.fillSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.separator,
  },
  infoLabel: {
    ...APPLE_TYPOGRAPHY.callout,
    color: colors.label,
    flex: 1,
    fontWeight: '500',
  },
  infoValue: {
    ...APPLE_TYPOGRAPHY.callout,
    color: colors.labelSecondary,
    marginLeft: APPLE_SPACING.md,
    flexShrink: 0,
  },

  // Sign out button styles
  signOutButton: {
    backgroundColor: colors.fillSecondary,
    borderRadius: APPLE_RADIUS.md,
    paddingVertical: APPLE_SPACING.lg,
    paddingHorizontal: APPLE_SPACING.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: APPLE_SPACING.md,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  signOutButtonPressed: {
    backgroundColor: colors.fillTertiary,
    opacity: 0.8,
  },
  signOutText: {
    ...APPLE_TYPOGRAPHY.callout,
    color: colors.error,
    fontWeight: '500',
  },

  // Snackbar styles
  snackbar: {
    backgroundColor: colors.error + '95',
    borderRadius: APPLE_RADIUS.md,
  },
});



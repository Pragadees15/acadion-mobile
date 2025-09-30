import React, {useEffect, useState} from 'react';
import {View, Pressable, ScrollView, StyleSheet} from 'react-native';
import {Text, useTheme} from 'react-native-paper';
import Animated, {FadeInDown, FadeInUp, SlideInRight} from 'react-native-reanimated';
import {
  DrawerContentComponentProps,
} from '@react-navigation/drawer';
import {useAuth} from '@state/auth/AuthContext';
import {AcademiaApi} from '@api/client';
import {useSafeAreaSpacing} from '../utils/safeAreaUtils';
import {getInitials} from '../utils/initialsUtils';
import {
  User,
  LogOut,
  Home,
  BookOpen,
  Calendar,
  Target,
  Award,
  Settings,
  Bell,
  Calculator,
  ChevronRight,
  Sparkles,
} from 'lucide-react-native';

// Premium Apple Design System Constants
const getAppleColors = (isDark: boolean = true) => ({
  // System colors - Apple's official color palette with enhanced contrast
  systemBlue: '#007AFF',
  systemGreen: '#30D158',
  systemIndigo: '#5856D6',
  systemOrange: '#FF9F0A',
  systemPink: '#FF2D92',
  systemPurple: '#AF52DE',
  systemRed: '#FF453A',
  systemTeal: '#64D2FF',
  systemYellow: '#FFD60A',
  
  // Enhanced Gray scale - Apple's precise gray system with better dark mode
  systemGray: isDark ? '#8E8E93' : '#8E8E93',
  systemGray2: isDark ? '#636366' : '#AEAEB2',
  systemGray3: isDark ? '#48484A' : '#C7C7CC',
  systemGray4: isDark ? '#3A3A3C' : '#D1D1D6',
  systemGray5: isDark ? '#2C2C2E' : '#E5E5EA',
  systemGray6: isDark ? '#1C1C1E' : '#F2F2F7',
  
  // Premium Background colors - Apple's layered background system
  systemBackground: isDark ? '#000000' : '#FFFFFF',
  systemBackgroundSecondary: isDark ? '#1C1C1E' : '#F2F2F7',
  systemBackgroundTertiary: isDark ? '#2C2C2E' : '#FFFFFF',
  systemBackgroundElevated: isDark ? '#1C1C1E' : '#FFFFFF',
  systemBackgroundElevatedSecondary: isDark ? '#2C2C2E' : '#F2F2F7',
  
  // Enhanced Label colors - Apple's text hierarchy with better contrast
  label: isDark ? '#FFFFFF' : '#000000',
  labelSecondary: isDark ? '#EBEBF5' : '#3C3C43',
  labelTertiary: isDark ? '#EBEBF599' : '#3C3C4399',
  labelQuaternary: isDark ? '#EBEBF566' : '#3C3C4366',
  
  // Premium Separator and fill colors
  separator: isDark ? '#38383A' : '#3C3C434A',
  separatorOpaque: isDark ? '#38383A' : '#C6C6C8',
  fill: isDark ? '#78788033' : '#78788033',
  fillSecondary: isDark ? '#78788028' : '#78788028',
  fillTertiary: isDark ? '#7878801F' : '#7878801F',
  fillQuaternary: isDark ? '#78788014' : '#78788014',
  
  // Glass morphism colors
  glassBackground: isDark ? 'rgba(28, 28, 30, 0.8)' : 'rgba(255, 255, 255, 0.8)',
  glassBorder: isDark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)',
  
  // Premium accent colors
  accent: isDark ? '#007AFF' : '#007AFF',
  accentSecondary: isDark ? '#64D2FF' : '#64D2FF',
  
  // Card and surface colors
  cardBackground: isDark ? '#1C1C1E' : '#FFFFFF',
  cardBackgroundSecondary: isDark ? '#2C2C2E' : '#F8F9FA',
  cardBorder: isDark ? '#38383A' : '#E5E5EA',
  
  // Status colors with enhanced contrast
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
  massive: 48, // 48pt - hero spacing
};

// Apple's border radius system
const APPLE_RADIUS = {
  xs: 4,    // 4pt - small elements
  sm: 8,    // 8pt - buttons, small cards
  md: 12,   // 12pt - medium cards
  lg: 16,   // 16pt - large cards
  xl: 20,   // 20pt - extra large cards
  xxl: 24,  // 24pt - modal cards
  xxxl: 32, // 32pt - hero elements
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

export default function CustomDrawerContent(
  props: DrawerContentComponentProps,
): React.JSX.Element {
  const theme = useTheme();
  const {cookies, logout} = useAuth();
  const [name, setName] = useState<string>('Student');
  
  // Apple design system
  const appleColors = getAppleColors();
  const {topSpacing, bottomSpacing} = useSafeAreaSpacing();
  const styles = createStyles(appleColors, topSpacing, bottomSpacing);

  useEffect(() => {
    (async () => {
      if (!cookies) return;
      try {
        const res = await AcademiaApi.getUserInfo(cookies);
        if (!res.error && res.userInfo && res.userInfo.name) {
          setName(String(res.userInfo.name));
        }
      } catch {}
    })();
  }, [cookies]);

  // Apple-style menu items organized by category (monochromatic)
  const primaryMenuItems = [
    { key: 'Dashboard', label: 'Dashboard', icon: Home },
    { key: 'Attendance', label: 'Attendance', icon: Target },
    { key: '75% Calculator', label: '75% Calculator', icon: Calculator },
  ];

  const academicMenuItems = [
    { key: 'Courses', label: 'Courses', icon: BookOpen },
    { key: 'Timetable', label: 'Timetable', icon: Calendar },
    { key: 'Calendar', label: 'Calendar', icon: Calendar },
    { key: 'Marks', label: 'Marks', icon: Award },
  ];

  const personalMenuItems = [
    { key: 'Profile', label: 'Profile', icon: User },
    { key: 'Notifications', label: 'Notifications', icon: Bell },
  ];

  const allMenuItems = [...primaryMenuItems, ...academicMenuItems, ...personalMenuItems];

  const renderSectionHeader = (title: string, IconComponent: any) => (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderIcon}>
        <IconComponent size={12} color={appleColors.labelSecondary} />
      </View>
      <Text style={styles.sectionHeaderText}>
        {title}
      </Text>
    </View>
  );

  const renderMenuItem = (item: any, index: number) => {
    const isActive = props.state.routeNames[props.state.index] === item.key;
    
    return (
      <Animated.View
        key={item.key}
        entering={SlideInRight.delay(index * 50)}
      >
        <Pressable
          onPress={() => props.navigation.navigate(item.key)}
          style={({pressed}) => [
            styles.menuItem,
            isActive && styles.menuItemActive,
            pressed && styles.menuItemPressed,
          ]}
        >
          <View style={[
            styles.menuItemIcon,
            isActive && styles.menuItemIconActive,
          ]}>
            <item.icon 
              size={18} 
              color={isActive ? appleColors.label : appleColors.labelSecondary} 
            />
          </View>
          
          <View style={styles.menuItemContent}>
            <Text style={[
              styles.menuItemText,
              isActive && styles.menuItemTextActive,
            ]}>
              {item.label}
            </Text>
          </View>
          
          <ChevronRight 
            size={14} 
            color={isActive ? appleColors.label : appleColors.labelTertiary} 
          />
        </Pressable>
      </Animated.View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Apple-Style Header Section */}
      <Animated.View 
        entering={FadeInDown.delay(100)}
        style={styles.headerSection}
      >
        <View style={styles.headerContent}>
          {/* Apple-Style Avatar */}
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>
              {getInitials(name, '?')}
            </Text>
          </View>
          
      <Text style={styles.userName} numberOfLines={1} ellipsizeMode="tail">
        {name}
      </Text>
          
          <Text style={styles.userRole}>
            Student
          </Text>
        </View>
      </Animated.View>

      {/* Apple-Style Navigation Items */}
      <Animated.View 
        entering={FadeInUp.delay(200)}
        style={styles.navigationSection}
      >
        <ScrollView 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {/* Primary Section */}
          {renderSectionHeader('Primary', Home)}
          {primaryMenuItems.map((item, index) => renderMenuItem(item, index))}
          
          {/* Academic Section */}
          {renderSectionHeader('Academic', BookOpen)}
          {academicMenuItems.map((item, index) => renderMenuItem(item, index + primaryMenuItems.length))}
          
          {/* Personal Section */}
          {renderSectionHeader('Personal', User)}
          {personalMenuItems.map((item, index) => renderMenuItem(item, index + primaryMenuItems.length + academicMenuItems.length))}
        </ScrollView>
      </Animated.View>

      {/* Apple-Style Footer Section */}
      <Animated.View 
        entering={FadeInUp.delay(300)}
        style={styles.footerSection}
      >
        {/* Sign Out Button */}
        <Pressable
          onPress={logout}
          style={({pressed}) => [
            styles.signOutButton,
            pressed && styles.signOutButtonPressed,
          ]}
        >
          <LogOut size={20} color={appleColors.labelSecondary} />
          <Text style={styles.signOutText}>
            Sign Out
          </Text>
        </Pressable>

        {/* Developer Credit */}
        <View style={styles.creditContainer}>
          <Text style={styles.creditText}>
            Developed by Pragadeeswaran K
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

// Apple-style dynamic styles
const createStyles = (colors: any, topSpacing: number, bottomSpacing: number) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.systemBackground,
  },
  
  // Premium Header styles
  headerSection: {
    paddingHorizontal: APPLE_SPACING.xl,
    paddingTop: Math.max(topSpacing + 12, 48),
    paddingBottom: APPLE_SPACING.xxl,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.separator,
    backgroundColor: colors.systemBackground,
  },
  
  headerContent: {
    alignItems: 'center',
    gap: APPLE_SPACING.xs,
  },
  
  avatarContainer: {
    backgroundColor: colors.glassBackground,
    borderRadius: APPLE_RADIUS.full,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.glassBorder,
    marginBottom: APPLE_SPACING.md,
  },
  
  avatarText: {
    ...APPLE_TYPOGRAPHY.title3,
    color: colors.label,
    fontWeight: '600',
  },
  
  userName: {
    ...APPLE_TYPOGRAPHY.headline,
    color: colors.label,
    marginBottom: APPLE_SPACING.xs,
    textAlign: 'center',
  },
  
  userRole: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.labelSecondary,
    textAlign: 'center',
  },
  
  // Navigation styles
  navigationSection: {
    flex: 1,
    paddingTop: APPLE_SPACING.lg,
  },
  
  scrollContent: {
    paddingBottom: APPLE_SPACING.xxl,
  },
  
  // Section header styles
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: APPLE_SPACING.lg,
    paddingVertical: APPLE_SPACING.sm,
    marginTop: APPLE_SPACING.md,
    marginBottom: APPLE_SPACING.xs,
  },
  
  sectionHeaderIcon: {
    backgroundColor: colors.fillSecondary,
    borderRadius: APPLE_RADIUS.sm,
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: APPLE_SPACING.sm,
  },
  
  sectionHeaderText: {
    ...APPLE_TYPOGRAPHY.caption2,
    color: colors.labelSecondary,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  
  // Premium Menu item styles
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: APPLE_SPACING.md,
    paddingHorizontal: APPLE_SPACING.lg,
    marginHorizontal: APPLE_SPACING.md,
    marginVertical: 1,
    borderRadius: APPLE_RADIUS.md,
  },
  
  menuItemActive: {
    backgroundColor: colors.glassBackground,
    borderWidth: 1,
    borderColor: colors.glassBorder,
  },
  
  menuItemPressed: {
    backgroundColor: colors.fillTertiary,
    transform: [{scale: 0.98}],
  },
  
  menuItemIcon: {
    backgroundColor: colors.fillSecondary,
    borderRadius: APPLE_RADIUS.lg,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: APPLE_SPACING.md,
    borderWidth: 1,
    borderColor: colors.separator,
  },
  
  menuItemIconActive: {
    backgroundColor: colors.accent + '20',
    borderColor: colors.accent + '40',
  },
  
  menuItemContent: {
    flex: 1,
  },
  
  menuItemText: {
    ...APPLE_TYPOGRAPHY.subhead,
    color: colors.label,
    fontWeight: '500',
  },
  
  menuItemTextActive: {
    fontWeight: '600',
  },
  
  // Footer styles
  footerSection: {
    paddingHorizontal: APPLE_SPACING.lg,
    paddingTop: APPLE_SPACING.lg,
    paddingBottom: Math.max(bottomSpacing + 12, APPLE_SPACING.xxl),
    borderTopWidth: 0.5,
    borderTopColor: colors.separator,
  },
  
  signOutButton: {
    backgroundColor: colors.glassBackground,
    borderRadius: APPLE_RADIUS.xl,
    paddingVertical: APPLE_SPACING.md,
    paddingHorizontal: APPLE_SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: APPLE_SPACING.sm,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    marginBottom: APPLE_SPACING.lg,
  },
  
  signOutButtonPressed: {
    backgroundColor: colors.fillTertiary,
    transform: [{scale: 0.98}],
  },
  
  signOutText: {
    ...APPLE_TYPOGRAPHY.subhead,
    color: colors.labelSecondary,
    fontWeight: '500',
  },
  
  creditContainer: {
    alignItems: 'center',
  },
  
  creditText: {
    ...APPLE_TYPOGRAPHY.caption2,
    color: colors.labelTertiary,
    textAlign: 'center',
  },
});


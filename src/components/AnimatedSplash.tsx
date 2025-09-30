import React from 'react';
import {StyleSheet, Text as RNText, View, Dimensions} from 'react-native';
import {useTheme} from 'react-native-paper';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withDelay,
  withSpring,
  withSequence,
  withRepeat,
  interpolate,
  Extrapolate,
} from 'react-native-reanimated';
import {Sparkles, Activity} from 'lucide-react-native';

const AnimatedView = Animated.createAnimatedComponent(View);
const AnimatedText = Animated.createAnimatedComponent(RNText);
const {width: screenWidth, height: screenHeight} = Dimensions.get('window');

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

// Apple's typography scale with enhanced weights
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

type AnimatedSplashProps = {
  title?: string;
  subtitle?: string;
};

export default function AnimatedSplash(props: AnimatedSplashProps): React.JSX.Element {
  const theme = useTheme();
  const {title = 'Acadion', subtitle = 'Your Academic Companion'} = props;
  
  // Apple design system
  const appleColors = getAppleColors();
  const styles = createStyles(appleColors);

  // Premium Apple-style animations with sophisticated timing
  const backgroundOpacity = useSharedValue(0);
  const titleOpacity = useSharedValue(0);
  const titleTranslateY = useSharedValue(24);
  const subtitleOpacity = useSharedValue(0);
  const subtitleTranslateY = useSharedValue(16);
  const progressOpacity = useSharedValue(0);
  const progressWidth = useSharedValue(0);

  React.useEffect(() => {
    // Sophisticated Apple-style entrance sequence
    backgroundOpacity.value = withTiming(1, {
      duration: 400,
      easing: Easing.out(Easing.cubic),
    });

    titleOpacity.value = withDelay(200, withTiming(1, {
      duration: 500,
      easing: Easing.out(Easing.cubic),
    }));

    titleTranslateY.value = withDelay(200, withSpring(0, {
      damping: 16,
      stiffness: 120,
    }));

    subtitleOpacity.value = withDelay(350, withTiming(1, {
      duration: 400,
      easing: Easing.out(Easing.cubic),
    }));

    subtitleTranslateY.value = withDelay(350, withSpring(0, {
      damping: 16,
      stiffness: 120,
    }));

    progressOpacity.value = withDelay(450, withTiming(1, {
      duration: 300,
      easing: Easing.out(Easing.cubic),
    }));

    progressWidth.value = withDelay(600, withTiming(1, {
      duration: 1200,
      easing: Easing.bezier(0.25, 0.1, 0.25, 1),
    }));
  }, []);

  // Premium animated styles with sophisticated transforms
  const backgroundAnimatedStyle = useAnimatedStyle(() => ({
    opacity: backgroundOpacity.value,
  }));

  const titleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{translateY: titleTranslateY.value}],
  }));

  const subtitleAnimatedStyle = useAnimatedStyle(() => ({
    opacity: subtitleOpacity.value,
    transform: [{translateY: subtitleTranslateY.value}],
  }));

  const progressAnimatedStyle = useAnimatedStyle(() => ({
    opacity: progressOpacity.value,
  }));

  const progressBarAnimatedStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value * 100}%`,
    opacity: progressWidth.value,
  }));

  

  return (
    <View style={styles.container}>
      {/* Premium Background with Gradient */}
      <AnimatedView style={[styles.backgroundGradient, backgroundAnimatedStyle]} />
      
      {/* Simplified: no floating elements for a cleaner look */}

      <View style={styles.contentContainer}>
        {/* Logo removed for cleaner splash */}

        {/* Premium Title with Enhanced Typography */}
        <AnimatedView style={[styles.titleContainer, titleAnimatedStyle]}>
          <AnimatedText style={styles.title}>{title}</AnimatedText>
          <View style={styles.titleAccent}>
            <Sparkles size={16} color={appleColors.accent} />
          </View>
        </AnimatedView>
        
        {/* Premium Subtitle */}
        <AnimatedView style={[styles.subtitleContainer, subtitleAnimatedStyle]}>
          <AnimatedText style={styles.subtitle}>{subtitle}</AnimatedText>
        </AnimatedView>

        {/* Premium Progress Indicator */}
        <AnimatedView style={[styles.progressContainer, progressAnimatedStyle]}>
          <View style={styles.progressTrack}>
            <AnimatedView style={[styles.progressBar, progressBarAnimatedStyle]} />
          </View>
          
          <View style={styles.loadingIndicator}>
            <Activity size={14} color={appleColors.labelSecondary} />
            <AnimatedText style={styles.loadingText}>
              Loading...
            </AnimatedText>
          </View>
        </AnimatedView>
      </View>
    </View>
  );
}

// Premium Apple-style dynamic styles
const createStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.systemBackground,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  
  // Background
  backgroundGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.systemBackground,
  },
  
  // Floating elements removed for cleaner design
  
  contentContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    maxWidth: 360,
    zIndex: 2,
    paddingHorizontal: APPLE_SPACING.xl,
  },
  
  // Premium Glass Morphism Logo Container
  logoContainer: {
    width: 120,
    height: 120,
    borderRadius: APPLE_RADIUS.xxxl,
    backgroundColor: colors.glassBackground,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.accent,
    shadowOffset: {width: 0, height: 8},
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 8,
    marginBottom: APPLE_SPACING.xxxl,
    overflow: 'hidden',
    position: 'relative',
  },
  
  logoBlur: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: APPLE_RADIUS.xxxl,
  },
  
  logoInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: APPLE_RADIUS.xxxl,
    padding: APPLE_SPACING.md,
  },
  
  logo: {
    width: '76%',
    height: '76%',
    alignSelf: 'center',
  },
  
  // Title
  titleContainer: {
    alignItems: 'center',
    marginBottom: APPLE_SPACING.lg,
    position: 'relative',
  },
  
  title: {
    ...APPLE_TYPOGRAPHY.largeTitle,
    color: colors.label,
    fontWeight: '800',
    letterSpacing: -0.8,
    textAlign: 'center',
    marginBottom: APPLE_SPACING.sm,
  },
  
  titleAccent: {
    position: 'absolute',
    top: -APPLE_SPACING.sm,
    right: -APPLE_SPACING.lg,
    width: 32,
    height: 32,
    borderRadius: APPLE_RADIUS.full,
    backgroundColor: colors.accent + '20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  
  // Subtitle
  subtitleContainer: {
    marginBottom: APPLE_SPACING.xxl,
    paddingHorizontal: APPLE_SPACING.lg,
  },
  
  subtitle: {
    ...APPLE_TYPOGRAPHY.body,
    color: colors.labelSecondary,
    textAlign: 'center',
    lineHeight: 24,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  
  // Premium Progress Styles
  progressContainer: {
    width: '100%',
    alignItems: 'center',
    maxWidth: 260,
    paddingHorizontal: APPLE_SPACING.md,
  },
  
  progressTrack: {
    width: '100%',
    height: 4,
    backgroundColor: colors.fillSecondary,
    borderRadius: APPLE_RADIUS.full,
    overflow: 'hidden',
    marginBottom: APPLE_SPACING.lg,
    borderWidth: 0.5,
    borderColor: colors.separator,
  },
  
  progressBar: {
    height: '100%',
    backgroundColor: colors.accent,
    borderRadius: APPLE_RADIUS.full,
    minWidth: 0,
  },
  
  loadingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: APPLE_SPACING.sm,
    paddingHorizontal: APPLE_SPACING.md,
    paddingVertical: APPLE_SPACING.sm,
    borderRadius: APPLE_RADIUS.lg,
    backgroundColor: colors.glassBackground,
    borderWidth: 1,
    borderColor: colors.glassBorder,
    minWidth: 100,
  },
  
  loadingText: {
    ...APPLE_TYPOGRAPHY.caption1,
    color: colors.labelSecondary,
    fontWeight: '600',
    letterSpacing: 0.2,
    textAlign: 'center',
    flexShrink: 1,
  },
});



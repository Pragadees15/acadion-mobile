import React from 'react';
import {Image, LayoutChangeEvent, Platform, StyleSheet, Text as RNText, View} from 'react-native';
import {useTheme} from 'react-native-paper';
import Svg, {Circle, Defs, RadialGradient, Stop} from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

const AnimatedView = Animated.createAnimatedComponent(View);

type AnimatedSplashProps = {
  title?: string;
  subtitle?: string;
};

export default function AnimatedSplash(props: AnimatedSplashProps): React.JSX.Element {
  const theme = useTheme();
  const {title = 'Academia', subtitle = 'Setting things up...'} = props;

  // Breathing logo animation
  const breath = useSharedValue(0);
  // Pulsing rings
  const ring = useSharedValue(0);
  // Indeterminate progress bar
  const progressTicker = useSharedValue(0);
  const trackWidth = useSharedValue(0);

  React.useEffect(() => {
    breath.value = withRepeat(
      withSequence(
        withTiming(1, {duration: 1400, easing: Easing.inOut(Easing.quad)}),
        withTiming(0, {duration: 1400, easing: Easing.inOut(Easing.quad)})
      ),
      -1,
      false
    );

    ring.value = withRepeat(
      withSequence(
        withTiming(1, {duration: 1400, easing: Easing.out(Easing.cubic)}),
        withTiming(0, {duration: 0})
      ),
      -1,
      false
    );

    progressTicker.value = withRepeat(
      withTiming(1, {duration: 1600, easing: Easing.inOut(Easing.cubic)}),
      -1,
      false
    );
  }, [breath, ring, progressTicker]);

  const scaleStyle = useAnimatedStyle(() => {
    const scale = 1 + breath.value * 0.06; // subtle breathing
    const opacity = 0.92 + breath.value * 0.08;
    return {transform: [{scale}], opacity};
  });

  // Avoid animating elevation/shadow dynamically to prevent platform crashes

  const ring1 = useAnimatedStyle(() => ({
    transform: [{scale: 1 + ring.value * 0.35}],
    opacity: 0.35 - ring.value * 0.35,
  }));
  const ring2 = useAnimatedStyle(() => ({
    transform: [{scale: 1 + Math.max(0, ring.value - 0.25) * 0.6}],
    opacity: Math.max(0, 0.28 - Math.max(0, ring.value - 0.25) * 0.28),
  }));
  const ring3 = useAnimatedStyle(() => ({
    transform: [{scale: 1 + Math.max(0, ring.value - 0.5) * 0.85}],
    opacity: Math.max(0, 0.22 - Math.max(0, ring.value - 0.5) * 0.22),
  }));

  // Progress bar moving segment
  const segmentTranslateX = useDerivedValue(() => {
    const width = trackWidth.value || 0;
    // travels from -30% to 130% of width
    return -0.3 * width + progressTicker.value * 1.6 * width;
  });
  const segmentStyle = useAnimatedStyle(() => ({
    transform: [{translateX: segmentTranslateX.value}],
  }));

  const primary = theme.colors.primary;
  const secondary = theme.colors.secondary ?? '#8b5cf6';

  return (
    <View style={[styles.container, {backgroundColor: theme.colors.background}]}>
      {/* Ambient radial gradient */}
      <View style={styles.backdrop} pointerEvents="none">
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient id="grad" cx="50%" cy="40%" r="60%">
              <Stop offset="0%" stopColor={primary} stopOpacity="0.16" />
              <Stop offset="60%" stopColor={secondary} stopOpacity="0.08" />
              <Stop offset="100%" stopColor={secondary} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="50%" cy="40%" r="50%" fill="url(#grad)" />
        </Svg>
      </View>

      <View style={styles.centerWrap}>
        {/* Pulsing rings behind logo */}
        <AnimatedView style={[styles.ring, ring1]}/>
        <AnimatedView style={[styles.ring, ring2]}/>
        <AnimatedView style={[styles.ring, ring3]}/>

        {/* Logo */}
        <AnimatedView style={[styles.logoWrap, {shadowColor: primary}]}> 
          <AnimatedView style={[scaleStyle]}> 
            <Image
              source={require('../../icon-square.png')}
              resizeMode="contain"
              style={styles.logo}
            />
          </AnimatedView>
        </AnimatedView>

        {/* Title and subtitle */}
        <RNText style={[styles.title, {color: theme.colors.onBackground}]}>{title}</RNText>
        <RNText style={[styles.subtitle, {color: theme.colors.onSurfaceVariant}]}>{subtitle}</RNText>

        {/* Indeterminate progress bar */}
        <View
          style={[styles.progressTrack, {backgroundColor: theme.colors.elevation.level2, borderColor: theme.colors.outlineVariant}]}
          onLayout={(e: LayoutChangeEvent) => {
            trackWidth.value = e.nativeEvent.layout.width;
          }}
        > 
          <AnimatedView
            style={[styles.progressSegment, segmentStyle, {backgroundColor: primary}]}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  centerWrap: {
    width: 260,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ring: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 9999,
    borderWidth: 2,
    borderColor: 'rgba(135, 180, 255, 0.25)',
  },
  logoWrap: {
    width: 120,
    height: 120,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    shadowOffset: {width: 0, height: 8},
  },
  logo: {
    width: 96,
    height: 96,
    borderRadius: 16,
  },
  title: {
    marginTop: 14,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 13,
    fontWeight: '500',
    opacity: 0.8,
  },
  progressTrack: {
    marginTop: 16,
    width: 220,
    height: 6,
    borderRadius: 9999,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
  },
  progressSegment: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: '30%',
    borderRadius: 9999,
    opacity: 0.9,
  },
});



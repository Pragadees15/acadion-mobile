import React from 'react';
import {View, Platform} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  withSequence,
  interpolate,
} from 'react-native-reanimated';
import {useTheme} from 'react-native-paper';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {useSafeAreaSpacing, SAFE_AREA_EDGES} from '../utils/safeAreaUtils';

// Apple Design System Colors - Authentic iOS colors with proper dark mode support
const getAppleColors = () => ({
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
  
  // Gray scale - Apple's precise gray system for dark mode
  systemGray: '#8E8E93',
  systemGray2: '#636366',
  systemGray3: '#48484A',
  systemGray4: '#3A3A3C',
  systemGray5: '#2C2C2E',
  systemGray6: '#1C1C1E',
  
  // Background colors - Apple's layered background system
  systemBackground: '#000000',
  systemBackgroundSecondary: '#1C1C1E',
  systemBackgroundTertiary: '#2C2C2E',
  systemBackgroundElevated: '#1C1C1E',
  systemBackgroundElevatedSecondary: '#2C2C2E',
  
  // Label colors - Apple's text hierarchy
  label: '#FFFFFF',
  labelSecondary: '#EBEBF5',
  labelTertiary: '#EBEBF599',
  labelQuaternary: '#EBEBF566',
  
  // Separator and fill colors
  separator: '#38383A',
  separatorOpaque: '#38383A',
  fill: '#78788033',
  fillSecondary: '#78788028',
  fillTertiary: '#7878801F',
  fillQuaternary: '#78788014',
});

type DecorBackgroundProps = {
  children: React.ReactNode;
};

export default function DecorBackground({children}: DecorBackgroundProps): React.JSX.Element {
  const theme = useTheme();
  const {bottomSpacing} = useSafeAreaSpacing();
  const appleColors = getAppleColors();

  // Subtle animation values for premium feel
  const primaryOrbAnimation = useSharedValue(0);
  const secondaryOrbAnimation = useSharedValue(0);
  const accentOrbAnimation = useSharedValue(0);

  React.useEffect(() => {
    // Gentle, slow animations that don't distract
    primaryOrbAnimation.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 8000 }),
        withTiming(0, { duration: 8000 })
      ),
      -1,
      false
    );

    secondaryOrbAnimation.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 12000 }),
        withTiming(0, { duration: 12000 })
      ),
      -1,
      false
    );

    accentOrbAnimation.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 10000 }),
        withTiming(0, { duration: 10000 })
      ),
      -1,
      false
    );
  }, []);

  // Animated styles for subtle movement
  const primaryOrbStyle = useAnimatedStyle(() => {
    const translateY = interpolate(primaryOrbAnimation.value, [0, 1], [0, -20]);
    const scale = interpolate(primaryOrbAnimation.value, [0, 1], [1, 1.05]);
    return {
      transform: [{ translateY }, { scale }],
    };
  });

  const secondaryOrbStyle = useAnimatedStyle(() => {
    const translateX = interpolate(secondaryOrbAnimation.value, [0, 1], [0, 15]);
    const scale = interpolate(secondaryOrbAnimation.value, [0, 1], [1, 1.03]);
    return {
      transform: [{ translateX }, { scale }],
    };
  });

  const accentOrbStyle = useAnimatedStyle(() => {
    const translateY = interpolate(accentOrbAnimation.value, [0, 1], [0, -15]);
    const translateX = interpolate(accentOrbAnimation.value, [0, 1], [0, 10]);
    return {
      transform: [{ translateY }, { translateX }],
    };
  });

  return (
    <SafeAreaView 
      style={{
        flex: 1, 
        backgroundColor: appleColors.systemBackground,
        paddingBottom: bottomSpacing,
      }}
      edges={SAFE_AREA_EDGES.content}
    >
      {/* Main background with subtle gradient */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: appleColors.systemBackground,
        }}
      />

      {/* Subtle gradient overlay for depth */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: appleColors.systemBackgroundSecondary,
          opacity: 0.1,
        }}
      />
      
      {/* Primary accent orb - subtle blue */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: -150,
            right: -100,
            width: 400,
            height: 400,
            borderRadius: 200,
            backgroundColor: appleColors.systemBlue,
            opacity: 0.02,
          },
          primaryOrbStyle,
        ]}
      />
      
      {/* Secondary accent orb - subtle indigo */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: 100,
            left: -150,
            width: 350,
            height: 350,
            borderRadius: 175,
            backgroundColor: appleColors.systemIndigo,
            opacity: 0.015,
          },
          secondaryOrbStyle,
        ]}
      />
      
      {/* Tertiary accent orb - subtle teal */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            bottom: -120,
            right: -80,
            width: 300,
            height: 300,
            borderRadius: 150,
            backgroundColor: appleColors.systemTeal,
            opacity: 0.01,
          },
          accentOrbStyle,
        ]}
      />
      
      {/* Very subtle accent dots for texture */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 200,
          right: 60,
          width: 4,
          height: 4,
          borderRadius: 2,
          backgroundColor: appleColors.systemGray2,
          opacity: 0.1,
        }}
      />
      
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: 400,
          left: 80,
          width: 3,
          height: 3,
          borderRadius: 1.5,
          backgroundColor: appleColors.systemGray3,
          opacity: 0.08,
        }}
      />
      
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          bottom: 300,
          left: 120,
          width: 2,
          height: 2,
          borderRadius: 1,
          backgroundColor: appleColors.systemGray4,
          opacity: 0.06,
        }}
      />
      
      {children}
    </SafeAreaView>
  );
}



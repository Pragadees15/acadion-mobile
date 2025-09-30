import React from 'react';
import {View, ViewStyle} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  interpolate,
} from 'react-native-reanimated';
import {useTheme} from 'react-native-paper';

interface SkeletonProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

export function Skeleton({
  width = '100%',
  height = 20,
  borderRadius = 4,
  style,
}: SkeletonProps) {
  const theme = useTheme();
  const shimmer = useSharedValue(0);

  React.useEffect(() => {
    shimmer.value = withRepeat(
      withTiming(1, {duration: 1500}),
      -1,
      false
    );
  }, [shimmer]);

  const animatedStyle = useAnimatedStyle(() => {
    const opacity = interpolate(shimmer.value, [0, 0.5, 1], [0.3, 0.7, 0.3]);
    return {
      opacity,
    };
  });

  return (
    <Animated.View
      style={[
        {
          width: width as any,
          height,
          borderRadius,
          backgroundColor: theme.colors.elevation.level2,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

interface CardSkeletonProps {
  numItems?: number;
  itemHeight?: number;
  style?: ViewStyle;
}

export function CardSkeleton({
  numItems = 3,
  itemHeight = 120,
  style,
}: CardSkeletonProps) {
  return (
    <View style={[{gap: 12}, style]}>
      {Array.from({length: numItems}).map((_, index) => (
        <View
          key={index}
          style={{
            padding: 16,
            borderRadius: 12,
            backgroundColor: 'rgba(255,255,255,0.05)',
            borderWidth: 1,
            borderColor: 'rgba(255,255,255,0.08)',
            height: itemHeight,
            gap: 8,
          }}>
          <View style={{flexDirection: 'row', justifyContent: 'space-between'}}>
            <Skeleton width="40%" height={16} />
            <Skeleton width="20%" height={16} />
          </View>
          <Skeleton width="80%" height={14} />
          <Skeleton width="60%" height={14} />
          <View style={{marginTop: 'auto', flexDirection: 'row', justifyContent: 'space-between'}}>
            <Skeleton width="30%" height={12} />
            <Skeleton width="25%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

interface ListSkeletonProps {
  numItems?: number;
  style?: ViewStyle;
}

export function ListSkeleton({numItems = 5, style}: ListSkeletonProps) {
  return (
    <View style={[{gap: 8}, style]}>
      {Array.from({length: numItems}).map((_, index) => (
        <View
          key={index}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            padding: 12,
            gap: 12,
          }}>
          <Skeleton width={40} height={40} borderRadius={20} />
          <View style={{flex: 1, gap: 4}}>
            <Skeleton width="70%" height={16} />
            <Skeleton width="50%" height={12} />
          </View>
          <Skeleton width={60} height={32} borderRadius={16} />
        </View>
      ))}
    </View>
  );
}

interface ProfileSkeletonProps {
  style?: ViewStyle;
}

export function ProfileSkeleton({style}: ProfileSkeletonProps) {
  return (
    <View style={[{alignItems: 'center', gap: 16, padding: 24}, style]}>
      <Skeleton width={96} height={96} borderRadius={16} />
      <View style={{alignItems: 'center', gap: 8}}>
        <Skeleton width={200} height={24} />
        <Skeleton width={150} height={16} />
      </View>
      <View style={{width: '100%', gap: 12, marginTop: 16}}>
        {Array.from({length: 4}).map((_, index) => (
          <View
            key={index}
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}>
            <Skeleton width="40%" height={16} />
            <Skeleton width="45%" height={16} />
          </View>
        ))}
      </View>
    </View>
  );
}

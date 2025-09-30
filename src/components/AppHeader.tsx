import React, {useMemo} from 'react';
import {Text, useTheme} from 'react-native-paper';
import {View, Pressable, Platform} from 'react-native';
import Animated, {
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  withTiming,
  Easing,
  FadeInRight,
  FadeInLeft,
} from 'react-native-reanimated';
import {Menu, RefreshCw, User, Wifi, WifiOff} from 'lucide-react-native';
import {useNavigation, DrawerActions} from '@react-navigation/native';
import {useUserInfoQuery} from '@state/query/hooks';
import {useIsOffline} from '../hooks/useNetworkState';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useSafeAreaSpacing} from '../utils/safeAreaUtils';
import {getInitials} from '../utils/initialsUtils';

type AppHeaderProps = {
  title: string;
  subtitle?: string;
  onRefresh?: () => void;
  avatarLabel?: string;
  edgeOffset?: number; // horizontal padding applied by parent we want to negate
};

export default function AppHeader({
  title,
  subtitle,
  onRefresh,
  avatarLabel,
  edgeOffset = 16,
}: AppHeaderProps): React.JSX.Element {
  const navigation = useNavigation<any>();
  const openDrawer = () => navigation.dispatch(DrawerActions.openDrawer());
  const theme = useTheme();
  const userQ = useUserInfoQuery();
  const isOffline = useIsOffline();
  const {topSpacing} = useSafeAreaSpacing();
  const insets = useSafeAreaInsets();
  const name = useMemo(() => String((userQ.data as any)?.name ?? 'Student'), [userQ.data]);

  const initials = useMemo(() => {
    if (avatarLabel && avatarLabel.trim()) return avatarLabel.trim().slice(0, 2).toUpperCase();
    return getInitials(name, 'S');
  }, [name, avatarLabel]);

  // Apple-style animations
  const menuButtonScale = useSharedValue(1);
  const refreshButtonScale = useSharedValue(1);
  const refreshButtonRotation = useSharedValue(0);
  const avatarScale = useSharedValue(1);

  // Apple-style Menu Button
  const AppleMenuButton = () => {
    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{scale: menuButtonScale.value}],
    }));

    const handlePress = () => {
      menuButtonScale.value = withSpring(0.95, {damping: 15, stiffness: 300}, () => {
        menuButtonScale.value = withSpring(1, {damping: 15, stiffness: 300});
      });
      openDrawer();
    };

    return (
      <Animated.View style={animatedStyle}>
        <Pressable
          onPress={handlePress}
          style={({pressed}) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: pressed ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          })}
        >
          <Menu size={24} color="rgba(255, 255, 255, 0.9)" />
        </Pressable>
      </Animated.View>
    );
  };

  // Apple-style Refresh Button
  const AppleRefreshButton = () => {
    const animatedStyle = useAnimatedStyle(() => ({
      transform: [
        {scale: refreshButtonScale.value},
        {rotate: `${refreshButtonRotation.value}deg`}
      ],
    }));

    const handlePress = () => {
      refreshButtonScale.value = withSpring(0.9, {damping: 15, stiffness: 300}, () => {
        refreshButtonScale.value = withSpring(1, {damping: 15, stiffness: 300});
      });
      refreshButtonRotation.value = withTiming(360, {duration: 600, easing: Easing.linear});
      onRefresh?.();
    };

    return (
      <Animated.View style={animatedStyle}>
        <Pressable
          onPress={handlePress}
          style={({pressed}) => ({
            width: 44,
            height: 44,
            borderRadius: 22,
            backgroundColor: pressed ? 'rgba(255, 255, 255, 0.1)' : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          })}
        >
          <RefreshCw size={22} color="rgba(255, 255, 255, 0.8)" />
        </Pressable>
      </Animated.View>
    );
  };

  // Apple-style Avatar
  const AppleAvatar = () => {
    const animatedStyle = useAnimatedStyle(() => ({
      transform: [{scale: avatarScale.value}],
    }));

    const handlePress = () => {
      avatarScale.value = withSpring(0.95, {damping: 15, stiffness: 300}, () => {
        avatarScale.value = withSpring(1, {damping: 15, stiffness: 300});
      });
      navigation.navigate('Profile');
    };

    return (
      <Animated.View style={animatedStyle}>
        <Pressable
          onPress={handlePress}
          style={({pressed}) => ({
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: pressed ? 'rgba(255, 255, 255, 0.1)' : 'rgba(255, 255, 255, 0.1)',
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.2)',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          })}
        >
          <Text style={{
            color: 'rgba(255, 255, 255, 0.9)',
            fontSize: 16,
            fontWeight: '600',
          }}>
            {initials}
          </Text>
          
          {/* Status indicator */}
          <View style={{
            position: 'absolute',
            bottom: -2,
            right: -2,
            width: 12,
            height: 12,
            borderRadius: 6,
            backgroundColor: isOffline ? '#FF3B30' : '#34C759',
            borderWidth: 2,
            borderColor: theme.colors.surface,
          }} />
        </Pressable>
      </Animated.View>
    );
  };

  // Apple-style Title with Connection Status
  const AppleTitle = () => (
    <View style={{flex: 1, alignItems: 'center', justifyContent: 'center'}}>
      <Text style={{
        color: 'rgba(255, 255, 255, 0.95)',
        fontSize: 17,
        fontWeight: '600',
        textAlign: 'center',
      }} numberOfLines={1}>
        {title}
      </Text>
      {subtitle && (
        <Text style={{
          color: 'rgba(255, 255, 255, 0.6)',
          fontSize: 13,
          fontWeight: '400',
          textAlign: 'center',
          marginTop: 1,
        }} numberOfLines={1}>
          {subtitle}
        </Text>
      )}
      
      {/* Apple-style Connection Status */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 2,
      }}>
        {isOffline ? (
          <WifiOff size={10} color="#FF3B30" />
        ) : (
          <Wifi size={10} color="#34C759" />
        )}
        <Text style={{
          color: isOffline ? '#FF3B30' : '#34C759',
          fontSize: 10,
          fontWeight: '500',
        }}>
          {isOffline ? 'Offline' : 'Online'}
        </Text>
      </View>
    </View>
  );

  return (
    <View style={{
      backgroundColor: 'rgba(0, 0, 0, 0.3)',
      paddingTop: 8,
      paddingBottom: 20,
      marginHorizontal: -edgeOffset,
      paddingHorizontal: edgeOffset,
      marginBottom: 8,
    }}>
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        height: 44,
        paddingHorizontal: 4,
      }}>
        <AppleMenuButton />
        <AppleTitle />
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
          {onRefresh && <AppleRefreshButton />}
          <AppleAvatar />
        </View>
      </View>
    </View>
  );
}



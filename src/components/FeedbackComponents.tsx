import React, {useEffect} from 'react';
import {View, Pressable} from 'react-native';
import {
  Text,
  useTheme,
  Surface,
  Button,
  Portal,
  Modal,
} from 'react-native-paper';
import {
  CheckCircle,
  XCircle,
  AlertCircle,
  Info,
  Wifi,
  WifiOff,
  RefreshCw,
  Loader,
} from 'lucide-react-native';
import Animated, {
  FadeInDown,
  FadeOutUp,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

// Spinning Loader Component using lucide-react-native

// Enhanced Empty State Component
interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  action?: {
    label: string;
    onPress: () => void;
    loading?: boolean;
  };
  style?: any;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  style,
}: EmptyStateProps) {
  const theme = useTheme();

  const defaultIcon = (
    <View
      style={{
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: theme.colors.elevation.level2,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Info size={32} color={theme.colors.onSurface} opacity={0.5} />
    </View>
  );

  return (
    <View
      style={[
        {
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          padding: 32,
          gap: 16,
        },
        style,
      ]}>
      {icon || defaultIcon}
      <View style={{alignItems: 'center', gap: 8}}>
        <Text variant="titleMedium" style={{textAlign: 'center'}}>
          {title}
        </Text>
        {description && (
          <Text
            variant="bodyMedium"
            style={{
              textAlign: 'center',
              opacity: 0.7,
              lineHeight: 20,
              maxWidth: 280,
            }}>
            {description}
          </Text>
        )}
      </View>
      {action && (
        <Button
          mode="contained-tonal"
          onPress={action.onPress}
          loading={action.loading}
          disabled={action.loading}
          style={{marginTop: 8}}>
          {action.label}
        </Button>
      )}
    </View>
  );
}

// Enhanced Status Banner Component
interface StatusBannerProps {
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
  visible: boolean;
  onDismiss?: () => void;
  action?: {
    label: string;
    onPress: () => void;
  };
}

export function StatusBanner({
  type,
  title,
  description,
  visible,
  onDismiss,
  action,
}: StatusBannerProps) {
  const theme = useTheme();

  const getColors = () => {
    switch (type) {
      case 'success':
        return {
          bg: 'rgba(34, 197, 94, 0.1)',
          border: 'rgba(34, 197, 94, 0.3)',
          icon: '#22C55E',
        };
      case 'error':
        return {
          bg: 'rgba(239, 68, 68, 0.1)',
          border: 'rgba(239, 68, 68, 0.3)',
          icon: '#EF4444',
        };
      case 'warning':
        return {
          bg: 'rgba(245, 158, 11, 0.1)',
          border: 'rgba(245, 158, 11, 0.3)',
          icon: '#F59E0B',
        };
      case 'info':
        return {
          bg: 'rgba(59, 130, 246, 0.1)',
          border: 'rgba(59, 130, 246, 0.3)',
          icon: '#3B82F6',
        };
    }
  };

  const getIcon = () => {
    const colors = getColors();
    const size = 20;

    switch (type) {
      case 'success':
        return <CheckCircle size={size} color={colors.icon} />;
      case 'error':
        return <XCircle size={size} color={colors.icon} />;
      case 'warning':
        return <AlertCircle size={size} color={colors.icon} />;
      case 'info':
        return <Info size={size} color={colors.icon} />;
    }
  };

  if (!visible) return null;

  const colors = getColors();

  return (
    <Animated.View
      entering={FadeInDown.springify()}
      exiting={FadeOutUp.springify()}>
      <Surface
        style={{
          borderRadius: 12,
          padding: 12,
          backgroundColor: colors.bg,
          borderWidth: 1,
          borderColor: colors.border,
          marginHorizontal: 16,
          marginVertical: 8,
        }}
        elevation={1}>
        <View style={{flexDirection: 'row', alignItems: 'flex-start', gap: 12}}>
          {getIcon()}
          <View style={{flex: 1, gap: 4}}>
            <Text variant="bodyMedium" style={{fontWeight: '600'}}>
              {title}
            </Text>
            {description && (
              <Text variant="bodySmall" style={{opacity: 0.8}}>
                {description}
              </Text>
            )}
          </View>
          <View style={{flexDirection: 'row', gap: 8}}>
            {action && (
              <Button
                mode="text"
                compact
                onPress={action.onPress}
                textColor={colors.icon}>
                {action.label}
              </Button>
            )}
            {onDismiss && (
              <Pressable
                onPress={onDismiss}
                style={{padding: 4}}>
                <XCircle size={16} color={theme.colors.onSurface} opacity={0.6} />
              </Pressable>
            )}
          </View>
        </View>
      </Surface>
    </Animated.View>
  );
}

// Enhanced Connection Status Component
interface ConnectionStatusProps {
  isOnline: boolean;
  onRetry?: () => void;
  style?: any;
}

export function ConnectionStatus({
  isOnline,
  onRetry,
  style,
}: ConnectionStatusProps) {
  const theme = useTheme();
  const scale = useSharedValue(1);

  React.useEffect(() => {
    if (!isOnline) {
      scale.value = withSpring(1.05, {}, () => {
        scale.value = withSpring(1);
      });
    }
  }, [isOnline, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{scale: scale.value}],
  }));

  if (isOnline) return null;

  return (
    <Animated.View style={[animatedStyle, style]}>
      <Surface
        style={{
          borderRadius: 12,
          padding: 12,
          backgroundColor: 'rgba(239, 68, 68, 0.1)',
          borderWidth: 1,
          borderColor: 'rgba(239, 68, 68, 0.3)',
          marginHorizontal: 16,
          marginVertical: 8,
        }}
        elevation={2}>
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
          <WifiOff size={20} color="#EF4444" />
          <View style={{flex: 1}}>
            <Text variant="bodyMedium" style={{fontWeight: '600'}}>
              No Internet Connection
            </Text>
            <Text variant="bodySmall" style={{opacity: 0.8}}>
              Please check your connection and try again
            </Text>
          </View>
          {onRetry && (
            <Button
              mode="text"
              compact
              onPress={onRetry}
              textColor="#EF4444"
              icon={() => <RefreshCw size={16} color="#EF4444" />}>
              Retry
            </Button>
          )}
        </View>
      </Surface>
    </Animated.View>
  );
}

// Loading Overlay Component
interface LoadingOverlayProps {
  visible: boolean;
  message?: string;
  transparent?: boolean;
}

export function LoadingOverlay({
  visible,
  message = 'Loading...',
  transparent = false,
}: LoadingOverlayProps) {
  const theme = useTheme();

  return (
    <Portal>
      <Modal
        visible={visible}
        dismissable={false}
        contentContainerStyle={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: transparent
            ? 'rgba(0, 0, 0, 0.3)'
            : 'rgba(0, 0, 0, 0.7)',
        }}>
        <Surface
          style={{
            borderRadius: 16,
            padding: 24,
            alignItems: 'center',
            gap: 16,
            minWidth: 200,
          }}
          elevation={4}>
          <Loader size={32} color={theme.colors.primary} strokeWidth={2.5} />
          <Text variant="bodyMedium" style={{textAlign: 'center'}}>
            {message}
          </Text>
        </Surface>
      </Modal>
    </Portal>
  );
}

// Pull to Refresh Indicator
interface PullToRefreshProps {
  refreshing: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
}

export function PullToRefresh({
  refreshing,
  onRefresh,
  children,
}: PullToRefreshProps) {
  const theme = useTheme();
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0);

  React.useEffect(() => {
    if (refreshing) {
      translateY.value = withTiming(0);
      opacity.value = withTiming(1);
    } else {
      translateY.value = withTiming(-50);
      opacity.value = withTiming(0);
    }
  }, [refreshing, translateY, opacity]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{translateY: translateY.value}],
    opacity: opacity.value,
  }));

  return (
    <View style={{flex: 1}}>
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            zIndex: 1,
            alignItems: 'center',
            paddingVertical: 16,
            backgroundColor: theme.colors.elevation.level1,
          },
          animatedStyle,
        ]}>
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
          <Loader size={16} color={theme.colors.primary} strokeWidth={2} />
          <Text variant="bodySmall">Refreshing...</Text>
        </View>
      </Animated.View>
      {children}
    </View>
  );
}

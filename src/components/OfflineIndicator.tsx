import React from 'react';
import { View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useIsOffline } from '../hooks/useNetworkState';

type OfflineIndicatorProps = {
  style?: any;
  compact?: boolean;
};

export function OfflineIndicator({ style, compact = false }: OfflineIndicatorProps): React.JSX.Element | null {
  const isOffline = useIsOffline();
  const theme = useTheme();

  if (!isOffline) return null;

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: theme.colors.errorContainer,
          paddingHorizontal: compact ? 8 : 12,
          paddingVertical: compact ? 4 : 8,
          borderRadius: 8,
          gap: 6,
        },
        style,
      ]}
    >
      <Icon
        name="wifi-off"
        size={compact ? 14 : 16}
        color={theme.colors.onErrorContainer}
      />
      <Text
        variant={compact ? 'labelSmall' : 'labelMedium'}
        style={{ color: theme.colors.onErrorContainer }}
      >
        {compact ? 'Offline' : 'You are offline - showing cached data'}
      </Text>
    </View>
  );
}

export default OfflineIndicator;

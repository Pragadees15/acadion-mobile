import React from 'react';
import {Platform, ViewStyle} from 'react-native';
import {Card, useTheme} from 'react-native-paper';

type GlassCardProps = {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  elevated?: boolean;
};

export default function GlassCard({children, style, elevated = true}: GlassCardProps): React.JSX.Element {
  const theme = useTheme();
  const baseBg = theme.dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.7)';
  const border = theme.dark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.06)';
  const shadow: ViewStyle = elevated
    ? Platform.select({
        ios: {
          shadowColor: '#000',
          shadowOffset: {width: 0, height: 8},
          shadowOpacity: 0.2,
          shadowRadius: 16,
        },
        android: {elevation: 3},
        default: {},
      }) as ViewStyle
    : {};
  return (
    <Card
      mode={elevated ? 'elevated' : 'outlined'}
      style={[
        {
          borderRadius: 20,
          backgroundColor: baseBg,
          borderWidth: elevated ? 0 : 1,
          borderColor: border,
          overflow: 'hidden',
        },
        shadow,
        style,
      ]}
      contentStyle={{padding: 14}}
    >
      <Card.Content>{children}</Card.Content>
    </Card>
  );
}



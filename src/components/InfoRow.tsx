import React from 'react';
import {View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';

export type InfoRowProps = {
  label: string;
  value: string | number;
  lines?: number;
};

export default function InfoRow({label, value, lines = 1}: InfoRowProps): React.JSX.Element {
  const theme = useTheme();
  return (
    <View>
      <Text variant="labelSmall" style={{opacity: 0.65, letterSpacing: 0.3}}>{label}</Text>
      <Text numberOfLines={lines} style={{marginTop: 2, fontWeight: '600'}}>{String(value)}</Text>
    </View>
  );
}



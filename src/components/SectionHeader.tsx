import React from 'react';
import {View} from 'react-native';
import {Text, useTheme} from 'react-native-paper';

type SectionHeaderProps = {
  title: string;
  right?: React.ReactNode;
  style?: any;
};

export default function SectionHeader({title, right, style}: SectionHeaderProps): React.JSX.Element {
  const theme = useTheme();
  return (
    <View style={[{flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8}, style]}>
      <Text variant="titleLarge" numberOfLines={1} style={{color: theme.colors.primary, flex: 1}}>
        {title}
      </Text>
      {right}
    </View>
  );
}



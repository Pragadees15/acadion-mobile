import React from 'react';
import {StyleProp, ViewStyle} from 'react-native';
import Animated, {FadeInDown, ReduceMotion} from 'react-native-reanimated';

type AnimatedListItemProps = {
  children: React.ReactNode;
  index?: number;
  delayPerItemMs?: number;
  style?: StyleProp<ViewStyle>;
  disableEnter?: boolean;
};

export default function AnimatedListItem({
  children,
  index = 0,
  delayPerItemMs = 60,
  style,
  disableEnter = false,
}: AnimatedListItemProps): React.JSX.Element {
  const delay = Math.max(0, Math.floor(index)) * Math.max(0, delayPerItemMs);

  return (
    <Animated.View
      entering={disableEnter ? undefined : FadeInDown.springify().reduceMotion(ReduceMotion.Always).delay(delay)}
      style={style}
    >
      {children}
    </Animated.View>
  );
}



import type { ReactNode } from 'react';
import { Pressable, type ViewProps } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type AnimatedProps,
} from 'react-native-reanimated';

type PressScaleProps = {
  label: string;
  onPress: () => void;
  style?: AnimatedProps<ViewProps>['style'];
  children: ReactNode;
};

/** Кнопка, которая при нажатии чуть уменьшается целиком и остаётся непрозрачной. */
export function PressScale({ label, onPress, style, children }: PressScaleProps) {
  const scale = useSharedValue(1);
  const scaleStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={() => scale.set(withTiming(0.97, { duration: 80 }))}
      onPressOut={() => scale.set(withTiming(1, { duration: 150 }))}>
      <Animated.View style={[style, scaleStyle]}>{children}</Animated.View>
    </Pressable>
  );
}

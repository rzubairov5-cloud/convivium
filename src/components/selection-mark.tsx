import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { BorderWidth, Colors, Radius, Spacing } from '@/constants/theme';

const CHECK_SIZE = 24;
const FADE_MS = 200;

/** Кружок с галочкой на фото в сетке. Плавно появляется вместе с режимом выбора. */
export function SelectionMark({ isShown, isSelected }: { isShown: boolean; isSelected: boolean }) {
  const opacity = useSharedValue(isShown ? 1 : 0);
  useEffect(() => {
    opacity.set(withTiming(isShown ? 1 : 0, { duration: FADE_MS }));
  }, [isShown, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.container, isSelected && styles.dim, style]}>
      <View style={[styles.check, isSelected && styles.checked]}>
        {isSelected && (
          <SymbolView
            name={{ ios: 'checkmark', android: 'check', web: 'check' }}
            size={14}
            tintColor={Colors.onAccent}
          />
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    padding: Spacing.one,
  },
  dim: {
    backgroundColor: Colors.dim,
  },
  check: {
    width: CHECK_SIZE,
    height: CHECK_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.full,
    borderWidth: BorderWidth,
    borderColor: Colors.text,
    backgroundColor: Colors.dim,
  },
  checked: {
    borderColor: Colors.accent,
    backgroundColor: Colors.accent,
  },
});

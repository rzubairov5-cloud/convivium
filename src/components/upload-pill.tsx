import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Colors, Radius, Spacing } from '@/constants/theme';
import type { PhotoUploads } from '@/hooks/use-photo-uploads';

/** Маленькая плашка «Uploading 3 of 10» над кнопками. Плавно появляется и исчезает. */
export function UploadPill({ progress }: { progress: PhotoUploads['progress'] }) {
  const isVisible = progress !== null;
  // Последнюю надпись помним, чтобы она не пропала раньше самой плашки.
  const [last, setLast] = useState(progress);
  if (progress && progress !== last) setLast(progress);

  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.set(withTiming(isVisible ? 1 : 0, { duration: 200 }));
  }, [isVisible, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      pointerEvents="none"
      aria-hidden={!isVisible}
      accessibilityElementsHidden={!isVisible}
      importantForAccessibility={isVisible ? 'auto' : 'no-hide-descendants'}
      style={[styles.pill, style]}>
      <ThemedText type="small" accessibilityLiveRegion="polite" style={styles.text}>
        {last ? `Uploading ${last.current} of ${last.total}` : ''}
      </ThemedText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: {
    // Лежит поверх ленты, поэтому кнопки при появлении плашки не прыгают.
    position: 'absolute',
    bottom: '100%',
    marginBottom: Spacing.four,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
    borderRadius: Radius.full,
    borderWidth: BorderWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  text: {
    // Цифры одной ширины, чтобы плашка не дёргалась.
    fontVariant: ['tabular-nums'],
  },
});

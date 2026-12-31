import { SymbolView } from 'expo-symbols';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { ProgressRing } from '@/components/progress-ring';
import { Colors, Radius } from '@/constants/theme';
import type { Upload } from '@/hooks/use-photo-uploads';

/** За сколько уходит затемнение с загруженного фото. */
const FADE_MS = 300;

/** Затемнение поверх фото в сетке: круг прогресса, а при неудаче значок ошибки. */
export function UploadOverlay({ upload }: { upload: Upload }) {
  const { status, percent } = upload;
  const isDone = status === 'done';
  const opacity = useSharedValue(isDone ? 0 : 1);

  useEffect(() => {
    opacity.set(withTiming(isDone ? 0 : 1, { duration: FADE_MS }));
  }, [isDone, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.dim, style]}>
      {status === 'failed' ? (
        <View style={styles.failed}>
          <SymbolView
            name={{ ios: 'exclamationmark', android: 'priority_high', web: 'priority_high' }}
            size={22}
            tintColor={Colors.onAccent}
          />
        </View>
      ) : (
        // Когда фото загрузилось, круг исчезает сразу, а затемнение уходит плавно.
        !isDone && <ProgressRing percent={percent} />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dim: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.dim,
  },
  failed: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.danger,
  },
});

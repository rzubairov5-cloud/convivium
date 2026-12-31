import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Colors } from '@/constants/theme';
import type { Photo } from '@/lib/photos';

const DURATION_MS = 300;

type DeletedPhotoProps = {
  photo: Photo;
  isPrivate: boolean;
  height: number;
  /** Сдвиг списка под этим фото: соседнее фото приезжает вместе с ним. */
  listX: SharedValue<number>;
  /** null, пока фото удаляется. Потом 1, если на его место встаёт следующее, или -1, если предыдущее. */
  direction: 1 | -1 | null;
  onDone: (id: string) => void;
};

/**
 * Копия удаляемого фото поверх списка. Пока она закрывает экран, список под ней
 * незаметно меняется, а потом копия уезжает вбок, как при обычном листании.
 */
export function DeletedPhoto({
  photo,
  isPrivate,
  height,
  listX,
  direction,
  onDone,
}: DeletedPhotoProps) {
  const { width } = useWindowDimensions();
  const [isShown, setIsShown] = useState(false);
  const x = useSharedValue(0);
  const { id } = photo;

  useEffect(() => {
    if (direction === null) return;
    listX.set(direction * width);
    listX.set(withTiming(0, { duration: DURATION_MS }));
    x.set(
      withTiming(-direction * width, { duration: DURATION_MS }, () => {
        scheduleOnRN(onDone, id);
      })
    );
    // Если просмотр закрыли или экран повернули посреди анимации, список остаётся на месте.
    return () => listX.set(0);
  }, [direction, width, listX, x, onDone, id]);

  const slideStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <Animated.View
      style={[
        StyleSheet.absoluteFill,
        // Пока копия не нарисовалась, сквозь неё видно само фото, и ничего не мигает.
        (isShown || direction !== null) && styles.opaque,
        slideStyle,
      ]}>
      <Image
        source={{ uri: photo.url, cacheKey: photo.storage_path }}
        cachePolicy={isPrivate ? 'memory' : 'disk'}
        contentFit="contain"
        onDisplay={() => setIsShown(true)}
        style={{ width, height }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  opaque: {
    backgroundColor: Colors.background,
  },
});

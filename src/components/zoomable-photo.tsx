import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import {
  GestureDetector,
  useExclusiveGestures,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { Photo } from '@/lib/photos';

const MAX_SCALE = 5;
/** Во столько раз приближает двойной тап. */
const DOUBLE_TAP_SCALE = 2.5;
/** Почти не приближенное фото возвращаем к обычному размеру. */
const MIN_ZOOMED_SCALE = 1.05;
const DURATION_MS = 250;
/** Столько ждём второй тап. Одиночный тап срабатывает только после этого. */
const DOUBLE_TAP_DELAY_MS = 250;

type ZoomablePhotoProps = {
  photo: Photo;
  width: number;
  height: number;
  isPrivate: boolean;
  label: string;
  /** Это фото сейчас на экране и его можно трогать. Когда false, зум сбрасывается. */
  isActive: boolean;
  isZoomed: boolean;
  onZoomChange: (id: string, isZoomed: boolean) => void;
  /** Одиночный тап по фото. */
  onTap: () => void;
};

/** Фото, которое можно приблизить двумя пальцами или двойным тапом и двигать. */
export function ZoomablePhoto({
  photo,
  width,
  height,
  isPrivate,
  label,
  isActive,
  isZoomed,
  onZoomChange,
  onTap,
}: ZoomablePhotoProps) {
  const { id } = photo;
  const scale = useSharedValue(1);
  // Сдвиг фото от центра экрана.
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  // Где всё было в начале жеста двумя пальцами.
  const pinch = useSharedValue({ scale: 1, x: 0, y: 0, focalX: 0, focalY: 0 });
  // Размер самого фото без чёрных полей, чтобы его нельзя было утащить за край.
  const [ratio, setRatio] = useState<number | null>(null);
  const photoWidth = ratio ? Math.min(width, height * ratio) : width;
  const photoHeight = ratio ? Math.min(height, width / ratio) : height;

  function limitX(value: number, atScale: number) {
    'worklet';
    const max = Math.max(0, (photoWidth * atScale - width) / 2);
    return Math.min(Math.max(value, -max), max);
  }
  function limitY(value: number, atScale: number) {
    'worklet';
    const max = Math.max(0, (photoHeight * atScale - height) / 2);
    return Math.min(Math.max(value, -max), max);
  }

  // Фото удаляют, пролистали или экран повернули: возвращаем обычный размер.
  useEffect(() => {
    return () => {
      scale.set(withTiming(1, { duration: DURATION_MS }));
      x.set(withTiming(0, { duration: DURATION_MS }));
      y.set(withTiming(0, { duration: DURATION_MS }));
      onZoomChange(id, false);
    };
  }, [isActive, width, height, id, scale, x, y, onZoomChange]);

  const pinchGesture = usePinchGesture({
    enabled: isActive,
    onActivate: (event) => {
      'worklet';
      cancelAnimation(x);
      cancelAnimation(y);
      pinch.set({
        scale: scale.get(),
        x: x.get(),
        y: y.get(),
        focalX: event.focalX - width / 2,
        focalY: event.focalY - height / 2,
      });
      // Сразу выключаем листание, чтобы фото не уехало вбок посреди жеста.
      scheduleOnRN(onZoomChange, id, true);
    },
    onUpdate: (event) => {
      'worklet';
      // Когда один палец отпустили, точка между пальцами прыгает к оставшемуся.
      if (event.numberOfPointers < 2) return;
      const start = pinch.get();
      const next = Math.min(Math.max(start.scale * event.scale, 1), MAX_SCALE);
      // Точка фото, которая была между пальцами, остаётся между ними.
      const grow = next / start.scale;
      const focalX = event.focalX - width / 2;
      const focalY = event.focalY - height / 2;
      scale.set(next);
      x.set(limitX(focalX - (start.focalX - start.x) * grow, next));
      y.set(limitY(focalY - (start.focalY - start.y) * grow, next));
    },
    onDeactivate: () => {
      'worklet';
      if (scale.get() >= MIN_ZOOMED_SCALE) return;
      scale.set(withTiming(1, { duration: DURATION_MS }));
      x.set(withTiming(0, { duration: DURATION_MS }));
      y.set(withTiming(0, { duration: DURATION_MS }));
      scheduleOnRN(onZoomChange, id, false);
    },
  });

  const panGesture = usePanGesture({
    // Без зума свайпы достаются листанию и закрытию.
    enabled: isActive && isZoomed,
    onActivate: () => {
      'worklet';
      cancelAnimation(x);
      cancelAnimation(y);
    },
    onUpdate: (event) => {
      'worklet';
      // Двумя пальцами фото двигает жест зума.
      if (event.numberOfPointers > 1) return;
      x.set(limitX(x.get() + event.changeX, scale.get()));
      y.set(limitY(y.get() + event.changeY, scale.get()));
    },
    onDeactivate: (event) => {
      'worklet';
      if (event.canceled || scale.get() < MIN_ZOOMED_SCALE) return;
      const maxX = limitX(Infinity, scale.get());
      const maxY = limitY(Infinity, scale.get());
      // После быстрого движения фото плавно докатывается.
      x.set(withDecay({ velocity: event.velocityX, clamp: [-maxX, maxX] }));
      y.set(withDecay({ velocity: event.velocityY, clamp: [-maxY, maxY] }));
    },
  });

  const doubleTap = useTapGesture({
    enabled: isActive,
    numberOfTaps: 2,
    maxDelay: DOUBLE_TAP_DELAY_MS,
    maxDistance: 20,
    onActivate: (event) => {
      'worklet';
      const next = scale.get() >= MIN_ZOOMED_SCALE ? 1 : DOUBLE_TAP_SCALE;
      // Приближаем то место, по которому тапнули.
      const toX = limitX((event.x - width / 2) * (1 - next), next);
      const toY = limitY((event.y - height / 2) * (1 - next), next);
      scale.set(withTiming(next, { duration: DURATION_MS }));
      x.set(withTiming(toX, { duration: DURATION_MS }));
      y.set(withTiming(toY, { duration: DURATION_MS }));
      scheduleOnRN(onZoomChange, id, next > 1);
    },
  });

  const singleTap = useTapGesture({
    enabled: isActive,
    maxDistance: 10,
    onActivate: () => {
      'worklet';
      scheduleOnRN(onTap);
    },
  });

  // Одиночный тап ждёт, не окажется ли он двойным.
  const taps = useExclusiveGestures(doubleTap, singleTap);
  const gesture = useSimultaneousGestures(pinchGesture, panGesture, taps);
  const zoomStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));

  const source = { uri: photo.url, cacheKey: photo.storage_path };
  // Приватные фото держим только в памяти и не записываем на диск телефона.
  const cachePolicy = isPrivate ? 'memory' : 'disk';
  return (
    <GestureDetector gesture={gesture} touchAction={isZoomed ? 'none' : 'pan-x'}>
      {/* Жесты ловит неподвижная рамка, а двигается и растёт только фото внутри неё. */}
      <Animated.View collapsable={false} style={[styles.frame, { width, height }]}>
        <Animated.View
          // Иначе браузер на компьютере сам начинает перетаскивать картинку мышью.
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, zoomStyle]}>
          <Image
            source={source}
            cachePolicy={cachePolicy}
            contentFit="contain"
            accessibilityLabel={label}
            onLoad={({ source: size }) => {
              if (size.width > 0 && size.height > 0) setRatio(size.width / size.height);
            }}
            style={StyleSheet.absoluteFill}
          />
          {/* Обычное фото уменьшено под экран. При зуме кладём поверх полное, чтобы было чётко. */}
          {isZoomed && (
            <Image
              source={source}
              cachePolicy={cachePolicy}
              contentFit="contain"
              allowDownscaling={false}
              accessible={false}
              style={StyleSheet.absoluteFill}
            />
          )}
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // Приближенное фото не должно вылезать на соседние.
  frame: {
    overflow: 'hidden',
  },
});

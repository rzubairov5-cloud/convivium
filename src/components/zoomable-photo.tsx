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
  useDerivedValue,
  useSharedValue,
  withDecay,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { PhotoFlight } from '@/hooks/use-photo-flight';
import { getRatio, rememberRatio } from '@/lib/photo-ratio';
import type { Photo } from '@/lib/photos';

const MAX_SCALE = 5;
/** Мельче этого фото пальцами не сжать. */
const MIN_SCALE = 0.2;
/** Если отпустить фото меньше этого размера, просмотр закроется. */
const CLOSE_SCALE = 0.8;
/** На таком уменьшении фото полностью отрывается от центра и идёт за пальцами. */
const FREE_MOVE_SHRINK = 0.15;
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
  /** Это фото сейчас на экране: из миниатюры вырастает и в неё улетает именно оно. */
  isCurrent: boolean;
  flight: PhotoFlight;
  onDisplay: () => void;
  isZoomed: boolean;
  onZoomChange: (id: string, isZoomed: boolean) => void;
  /** Одиночный тап по фото. */
  onTap: () => void;
};

/**
 * Фото, которое можно приблизить двумя пальцами или двойным тапом и двигать.
 * Если сжать его пальцами, просмотр закроется.
 */
export function ZoomablePhoto({
  photo,
  width,
  height,
  isPrivate,
  label,
  isActive,
  isCurrent,
  flight,
  onDisplay,
  isZoomed,
  onZoomChange,
  onTap,
}: ZoomablePhotoProps) {
  const { id, storage_path: path } = photo;
  const { progress, target, shrink, prepare, flyAway } = flight;
  const scale = useSharedValue(1);
  // Сдвиг фото от центра экрана.
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  // Где всё было в начале жеста двумя пальцами.
  const pinch = useSharedValue({ scale: 1, x: 0, y: 0, focalX: 0, focalY: 0 });
  // Размер самого фото без чёрных полей, чтобы его нельзя было утащить за край.
  const [ratio, setRatio] = useState(() => getRatio(path));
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
      shrink.set(withTiming(0, { duration: DURATION_MS }));
      onZoomChange(id, false);
    };
  }, [isActive, width, height, id, scale, x, y, shrink, onZoomChange]);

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
      scheduleOnRN(prepare);
    },
    onUpdate: (event) => {
      'worklet';
      // Когда один палец отпустили, точка между пальцами прыгает к оставшемуся.
      if (event.numberOfPointers < 2) return;
      const start = pinch.get();
      const next = Math.min(Math.max(start.scale * event.scale, MIN_SCALE), MAX_SCALE);
      // Точка фото, которая была между пальцами, остаётся между ними.
      const grow = next / start.scale;
      const focalX = event.focalX - width / 2;
      const focalY = event.focalY - height / 2;
      const toX = focalX - (start.focalX - start.x) * grow;
      const toY = focalY - (start.focalY - start.y) * grow;
      // Большое фото держится за края экрана, а уменьшенное постепенно отпускаем за пальцами.
      const freedom = Math.min(Math.max((1 - next) / FREE_MOVE_SHRINK, 0), 1);
      const nearX = limitX(toX, next);
      const nearY = limitY(toY, next);
      scale.set(next);
      x.set(nearX + (toX - nearX) * freedom);
      y.set(nearY + (toY - nearY) * freedom);
      shrink.set(Math.max(0, 1 - next));
    },
    onDeactivate: (event) => {
      'worklet';
      if (scale.get() >= MIN_ZOOMED_SCALE) return;
      if (!event.canceled && scale.get() < CLOSE_SCALE) {
        flyAway();
        return;
      }
      shrink.set(withTiming(0, { duration: DURATION_MS }));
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
      if (event.numberOfPointers > 1 || scale.get() < 1) return;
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

  // Рамка вокруг фото и само фото внутри неё. Обычно у них один масштаб. В полёте рамка
  // превращается в квадрат миниатюры, а фото внутри не сплющивается, а обрезается по краям.
  const place = useDerivedValue(() => {
    const now = scale.get();
    const part = isCurrent ? progress.get() : 0;
    const rect = target.get();
    if (part === 0 || !rect) {
      return { x: x.get(), y: y.get(), scaleX: now, scaleY: now, image: now, opacity: 1 - part };
    }
    const toScaleX = rect.width / photoWidth;
    const toScaleY = rect.height / photoHeight;
    const mix = (from: number, to: number) => from + (to - from) * part;
    return {
      x: mix(x.get(), rect.x + rect.width / 2 - width / 2),
      y: mix(y.get(), rect.y + rect.height / 2 - height / 2),
      scaleX: mix(now, toScaleX),
      scaleY: mix(now, toScaleY),
      image: mix(now, Math.max(toScaleX, toScaleY)),
      opacity: 1,
    };
  });
  const frameStyle = useAnimatedStyle(() => {
    const { opacity, scaleX, scaleY, ...at } = place.get();
    return {
      opacity,
      transform: [{ translateX: at.x }, { translateY: at.y }, { scaleX }, { scaleY }],
    };
  });
  const imageStyle = useAnimatedStyle(() => {
    const { image, scaleX, scaleY } = place.get();
    return { transform: [{ scaleX: image / scaleX }, { scaleY: image / scaleY }] };
  });

  const source = { uri: photo.url, cacheKey: path };
  // Приватные фото держим только в памяти и не записываем на диск телефона.
  const cachePolicy = isPrivate ? 'memory' : 'disk';
  return (
    <GestureDetector gesture={gesture} touchAction={isZoomed ? 'none' : 'pan-x'}>
      {/* Жесты ловит неподвижная рамка, а двигается и растёт только фото внутри неё. */}
      <Animated.View collapsable={false} style={[styles.frame, { width, height }]}>
        <Animated.View
          // Иначе браузер на компьютере сам начинает перетаскивать картинку мышью.
          pointerEvents="none"
          style={[
            styles.photo,
            {
              width: photoWidth,
              height: photoHeight,
              left: (width - photoWidth) / 2,
              top: (height - photoHeight) / 2,
            },
            frameStyle,
          ]}>
          <Animated.View style={[StyleSheet.absoluteFill, imageStyle]}>
            <Image
              source={source}
              cachePolicy={cachePolicy}
              contentFit="contain"
              accessibilityLabel={label}
              onLoad={({ source: size }) => {
                rememberRatio(path, size);
                setRatio(getRatio(path));
              }}
              onDisplay={() => {
                if (isCurrent) onDisplay();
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
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  // Приближенное фото не должно вылезать на соседние.
  frame: {
    overflow: 'hidden',
  },
  photo: {
    position: 'absolute',
    overflow: 'hidden',
  },
});

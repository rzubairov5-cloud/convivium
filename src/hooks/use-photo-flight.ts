import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  Easing,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import type { ThumbnailRect, Thumbnails } from '@/hooks/use-thumbnail-refs';
import { getRatio } from '@/lib/photo-ratio';
import type { Photo } from '@/lib/photos';

const DURATION_MS = 280;
const EASING = Easing.out(Easing.cubic);
/** Если фото за это время не нарисовалось, просто плавно показываем просмотр. */
const DISPLAY_TIMEOUT_MS = 300;

type Options = {
  /** Фото, которое сейчас на экране. */
  photo: Photo | undefined;
  thumbnails: RefObject<Thumbnails | null>;
  onShowPhoto: (id: string) => void;
  /** Фото долетело до миниатюры, просмотр можно убирать. */
  onLanded: () => void;
};

export type PhotoFlight = {
  /** Где фото: 1 — на месте миниатюры, 0 — на весь экран. От него зависят и фон, и панели. */
  progress: SharedValue<number>;
  /** Место миниатюры. null — лететь некуда, тогда фото просто появляется и исчезает. */
  target: SharedValue<ThumbnailRect | null>;
  /** Насколько фото сжали пальцами: 0 — обычный размер, 0.5 — половина. */
  shrink: SharedValue<number>;
  /** Измеряет миниатюру заранее, в начале жеста. */
  prepare: () => void;
  /** Отправляет фото в миниатюру. Можно вызывать прямо из жеста, на UI-потоке. */
  flyAway: () => void;
  /** Фото нарисовалось: начинаем растить его из миниатюры. */
  open: () => void;
  /** Закрывает просмотр по кнопке. */
  close: () => void;
  isClosing: boolean;
};

/** Полёт фото из миниатюры на весь экран и обратно. */
export function usePhotoFlight({
  photo,
  thumbnails,
  onShowPhoto,
  onLanded,
}: Options): PhotoFlight {
  const progress = useSharedValue(1);
  const target = useSharedValue<ThumbnailRect | null>(null);
  const shrink = useSharedValue(0);
  const [isClosing, setIsClosing] = useState(false);
  const isOpened = useRef(false);

  const id = photo?.id;
  const path = photo?.storage_path;

  const measure = useCallback(
    (onDone?: () => void) => {
      const finish = (rect: ThumbnailRect | null) => {
        // Без пропорций фото не понять, как вписать его в квадрат миниатюры.
        target.set(path && getRatio(path) ? rect : null);
        onDone?.();
      };
      if (id && thumbnails.current) thumbnails.current.measure(id, finish);
      else finish(null);
    },
    [id, path, thumbnails, target]
  );
  const prepare = useCallback(() => measure(), [measure]);

  const start = useCallback(() => {
    if (isOpened.current || !id) return;
    isOpened.current = true;
    onShowPhoto(id);
    progress.set(withTiming(0, { duration: DURATION_MS, easing: EASING }));
  }, [id, onShowPhoto, progress]);

  const open = useCallback(() => {
    if (!isOpened.current) measure(start);
  }, [measure, start]);

  useEffect(() => {
    if (isOpened.current) return;
    const timer = setTimeout(() => {
      if (isOpened.current) return;
      target.set(null);
      start();
    }, DISPLAY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [start, target]);

  // Фото пролистали: сетка под просмотром прокручивается к нему и прячет уже его миниатюру.
  useEffect(() => {
    if (!isOpened.current || !id) return;
    thumbnails.current?.reveal(id);
    onShowPhoto(id);
  }, [id, thumbnails, onShowPhoto]);

  function flyAway() {
    'worklet';
    scheduleOnRN(setIsClosing, true);
    progress.set(
      withTiming(1, { duration: DURATION_MS, easing: EASING }, (isFinished) => {
        if (isFinished) scheduleOnRN(onLanded);
      })
    );
  }

  return {
    progress,
    target,
    shrink,
    prepare,
    flyAway,
    open,
    close: () => {
      if (!isClosing) measure(flyAway);
    },
    isClosing,
  };
}

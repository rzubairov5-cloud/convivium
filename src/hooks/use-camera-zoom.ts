import type { AvailableLenses, CameraType } from 'expo-camera';
import * as Device from 'expo-device';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import {
  clampZoom,
  defaultZoom,
  toCameraProps,
  zoomPresets,
  type Phone,
} from '@/lib/camera-zoom';

const ANIMATION_MS = 300;

/** Зум нашей камеры: кнопки, жест двумя пальцами и сброс при смене камеры. */
export function useCameraZoom() {
  const [lenses, setLenses] = useState<string[]>([]);
  const phone: Phone = { os: Platform.OS, modelId: Device.modelId, lenses };

  const [facing, setFacing] = useState<CameraType>('back');
  const [zoom, setZoom] = useState(() => defaultZoom('back', phone));
  // Меняется, когда зум нужно передать камере заново, хотя само число прежнее.
  const [isNudged, setIsNudged] = useState(false);

  const frame = useRef<number | null>(null);
  const pinchStart = useRef(zoom);

  function stop() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
  }
  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  /** Плавно переходит к нужному зуму. */
  function zoomTo(target: number) {
    stop();
    const from = zoom;
    const startedAt = performance.now();
    const step = () => {
      const progress = Math.min((performance.now() - startedAt) / ANIMATION_MS, 1);
      const eased = 1 - (1 - progress) ** 3;
      // Умножаем, а не прибавляем: так скорость приближения на глаз одинаковая.
      setZoom(progress < 1 ? from * (target / from) ** eased : target);
      frame.current = progress < 1 ? requestAnimationFrame(step) : null;
    };
    frame.current = requestAnimationFrame(step);
  }

  function startPinch() {
    stop();
    pinchStart.current = zoom;
  }

  function pinch(scale: number) {
    setZoom(clampZoom(pinchStart.current * scale, facing, phone));
  }

  function flip() {
    stop();
    const next = facing === 'back' ? 'front' : 'back';
    setFacing(next);
    setZoom(defaultZoom(next, phone));
  }

  /**
   * После запуска и смены объектива iOS сбрасывает зум на самый широкий кадр, а expo-camera
   * его не возвращает. Незаметно меняем число, чтобы она поставила зум ещё раз.
   */
  function reapply() {
    setIsNudged((value) => !value);
  }

  function handleLenses({ lenses: found }: AvailableLenses) {
    // Список приходит только для включённой камеры, поэтому копим объективы обеих.
    const types = found.map((lens) => lens.deviceType);
    setLenses((known) =>
      types.every((type) => known.includes(type)) ? known : [...new Set([...known, ...types])]
    );
    reapply();
  }

  const cameraProps = toCameraProps(zoom, facing, phone);

  return {
    facing,
    zoom,
    presets: zoomPresets(phone),
    cameraProps: {
      ...cameraProps,
      zoom: Platform.OS === 'ios' && isNudged ? cameraProps.zoom + 1e-6 : cameraProps.zoom,
    },
    zoomTo,
    startPinch,
    pinch,
    flip,
    reapply,
    handleLenses,
  };
}

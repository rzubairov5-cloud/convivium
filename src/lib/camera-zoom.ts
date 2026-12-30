import type { CameraType } from 'expo-camera';

/**
 * Зум считаем так же, как системная камера: 1 — обычный кадр, 0.5 — широкий, 2 — вдвое ближе.
 * У фронтальной камеры 1 — самый широкий кадр, а по умолчанию он чуть приближен.
 */
export const FRONT_WIDE = 1;
export const FRONT_DEFAULT = 1.3;

const ULTRA_WIDE = 0.5;
const MAX_BACK = 10;
const MAX_FRONT = 5;

/**
 * Во сколько раз камера умеет приближать. expo-camera принимает зум как долю от этого числа,
 * но само число не сообщает (expo/expo#54320), поэтому здесь оценка. От неё зависит, насколько
 * точно 1x и 2x совпадают с системной камерой. Плавность от неё не зависит.
 */
const IPHONE_MAX_FACTOR = 123.75;
const ANDROID_MAX_FACTOR = 8;

/**
 * У камеры из нескольких объективов отсчёт идёт от 0.5x, поэтому обычный кадр — это приближение
 * вдвое. Крошечный запас нужен, чтобы на 1x точно включался основной объектив, а не широкий.
 */
const MULTI_LENS_START = ULTRA_WIDE;
const MAIN_LENS_MARGIN = 1.005;

/** Камеры iPhone, которые сами переключаются между широким и обычным объективом. */
const MULTI_LENS = ['AVCaptureDeviceTypeBuiltInTripleCamera', 'AVCaptureDeviceTypeBuiltInDualWideCamera'];
const TELEPHOTO = 'AVCaptureDeviceTypeBuiltInTelephotoCamera';

export type Phone = {
  os: string;
  /** Модель вроде «iPhone16,1», на Android её нет. */
  modelId: string | null;
  /** Объективы задней камеры, которые нашлись на этом телефоне. */
  lenses: string[];
};

const findMultiLens = ({ lenses }: Phone) => MULTI_LENS.find((type) => lenses.includes(type));

/** «iPhone16,1» → [16, 1] */
function iPhoneModel({ modelId }: Phone): [number, number] {
  const match = /^iPhone(\d+),(\d+)$/.exec(modelId ?? '');
  return match ? [Number(match[1]), Number(match[2])] : [0, 0];
}

/** 2x есть у телефонов с телеобъективом и у моделей с основной камерой 48 Мп (iPhone 15 и новее). */
function hasTwoX(phone: Phone) {
  const [major, minor] = iPhoneModel(phone);
  return phone.lenses.includes(TELEPHOTO) || major >= 16 || (major === 15 && minor >= 4);
}

/** Кнопки зума для задней камеры: только то, что есть на этом телефоне. */
export function zoomPresets(phone: Phone): number[] {
  if (phone.os !== 'ios') return [];
  return [...(findMultiLens(phone) ? [ULTRA_WIDE] : []), 1, ...(hasTwoX(phone) ? [2] : [])];
}

export function defaultZoom(facing: CameraType, phone: Phone) {
  return facing === 'front' && phone.os === 'ios' ? FRONT_DEFAULT : 1;
}

export function clampZoom(zoom: number, facing: CameraType, phone: Phone) {
  const min = facing === 'back' && phone.os === 'ios' && findMultiLens(phone) ? ULTRA_WIDE : 1;
  return Math.min(Math.max(zoom, min), facing === 'back' ? MAX_BACK : MAX_FRONT);
}

/** Переводит наш зум в настройки expo-camera: какой объектив взять и какую долю зума поставить. */
export function toCameraProps(
  zoom: number,
  facing: CameraType,
  phone: Phone
): { selectedLens?: string; zoom: number } {
  if (phone.os === 'android') return { zoom: zoom > 1 ? Math.min(zoom / ANDROID_MAX_FACTOR, 1) : 0 };
  if (phone.os !== 'ios') return { zoom: 0 };

  const share = (factor: number) => Math.max(0, Math.log(factor) / Math.log(IPHONE_MAX_FACTOR));

  // Весь зум задней камеры идёт на одной камере: объективы iOS переключает сама и плавно.
  const multiLens = facing === 'back' ? findMultiLens(phone) : undefined;
  if (multiLens) {
    const margin = zoom >= 1 ? MAIN_LENS_MARGIN : 1;
    return { selectedLens: multiLens, zoom: share((zoom / MULTI_LENS_START) * margin) };
  }
  return { zoom: share(zoom) };
}

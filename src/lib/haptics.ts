import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const { AndroidHaptics, ImpactFeedbackStyle } = Haptics;

/** Когда вибрируем. У Android для каждого случая есть своя системная вибрация. */
const ANDROID = {
  capture: AndroidHaptics.Virtual_Key,
  select: AndroidHaptics.Long_Press,
  delete: AndroidHaptics.Confirm,
} as const;

/** Лёгкая вибрация. Если телефон её не умеет или она выключена в настройках, ничего не случится. */
export function vibrate(reason: keyof typeof ANDROID) {
  if (Platform.OS === 'web') return;
  const done =
    Platform.OS === 'android'
      ? Haptics.performAndroidHapticsAsync(ANDROID[reason])
      : Haptics.impactAsync(ImpactFeedbackStyle.Light);
  done.catch((e) => console.warn('vibrate:', e));
}

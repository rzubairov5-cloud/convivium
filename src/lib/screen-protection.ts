import * as ScreenCapture from 'expo-screen-capture';
import { Platform } from 'react-native';

/** Насколько сильно размывать превью в переключателе приложений: от 0 до 1. */
const BLUR_INTENSITY = 1;

// Два приватных альбома могут открыться один за другим. Считаем, сколько экранов просят
// защиту, чтобы закрытие первого не сняло её со второго.
let blurUsers = 0;

/** Запрещает скриншоты и запись экрана, на iPhone ещё и размывает превью приложения. */
export async function protectScreen(key: string) {
  // Браузер не умеет запрещать скриншоты.
  if (Platform.OS === 'web') return;

  await ScreenCapture.preventScreenCaptureAsync(key);
  // На Android превью скрывает уже предыдущая команда.
  if (Platform.OS === 'ios') {
    blurUsers += 1;
    try {
      await ScreenCapture.enableAppSwitcherProtectionAsync(BLUR_INTENSITY);
    } catch (e) {
      blurUsers -= 1;
      await ScreenCapture.allowScreenCaptureAsync(key);
      throw e;
    }
  }
}

/** Снимает защиту. Вызывать только после успешного protectScreen с тем же ключом. */
export async function unprotectScreen(key: string) {
  if (Platform.OS === 'web') return;

  await ScreenCapture.allowScreenCaptureAsync(key);
  if (Platform.OS === 'ios') {
    blurUsers -= 1;
    if (blurUsers === 0) await ScreenCapture.disableAppSwitcherProtectionAsync();
  }
}

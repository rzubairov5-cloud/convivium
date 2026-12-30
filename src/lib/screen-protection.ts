import * as ScreenCapture from 'expo-screen-capture';
import { AppState, Platform } from 'react-native';

/** Насколько сильно размывать превью в переключателе приложений: от 0 до 1. */
const BLUR_INTENSITY = 1;
/** Если за это время iPhone не сделал приложение неактивным, то уже и не сделает. */
const OPENING_MS = 3000;
/** Сколько ждать после возвращения в активное состояние, прежде чем снова включить размытие. */
const SETTLE_MS = 500;

// Два приватных альбома могут открыться один за другим. Считаем, сколько экранов просят
// защиту, чтобы закрытие первого не сняло её со второго.
let blurUsers = 0;
// Сколько системных окон (галерея, камера, запрос доступа) открывается прямо сейчас.
let blurPauses = 0;
let isBlurOn = false;

/** Включает или выключает размытие, если это нужно. */
async function updateBlur() {
  const shouldBeOn = blurUsers > 0 && blurPauses === 0;
  if (shouldBeOn === isBlurOn) return;
  isBlurOn = shouldBeOn;
  try {
    if (shouldBeOn) await ScreenCapture.enableAppSwitcherProtectionAsync(BLUR_INTENSITY);
    else await ScreenCapture.disableAppSwitcherProtectionAsync();
  } catch (e) {
    isBlurOn = !shouldBeOn;
    throw e;
  }
}

/** Запрещает скриншоты и запись экрана, на iPhone ещё и размывает превью приложения. */
export async function protectScreen(key: string) {
  // Браузер не умеет запрещать скриншоты.
  if (Platform.OS === 'web') return;

  await ScreenCapture.preventScreenCaptureAsync(key);
  // На Android превью скрывает уже предыдущая команда.
  if (Platform.OS === 'ios') {
    blurUsers += 1;
    try {
      await updateBlur();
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
    await updateBlur();
  }
}

/**
 * Открывает системное окно (галерею, камеру, запрос доступа) без размытия.
 *
 * Пока такое окно открывается, iPhone на пару секунд делает приложение неактивным, точно так же,
 * как при переходе в переключатель приложений. Поэтому размытие выключаем только на это время.
 * Конца выбора не ждём: после закрытия галереи телефон ещё может долго готовить фото, а альбом
 * уже виден. Запрет скриншотов здесь не меняется.
 */
export async function withoutAppSwitcherBlur<T>(open: () => Promise<T>): Promise<T> {
  if (Platform.OS !== 'ios' || blurUsers === 0) return open();

  blurPauses += 1;
  await updateBlur().catch((e) => console.warn('pause blur:', e));

  let isPaused = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const resumeIn = (ms: number) => {
    clearTimeout(timer);
    if (isPaused) timer = setTimeout(resume, ms);
  };
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') resumeIn(SETTLE_MS);
    else clearTimeout(timer);
  });
  function resume() {
    isPaused = false;
    subscription.remove();
    blurPauses -= 1;
    updateBlur().catch((e) => console.warn('resume blur:', e));
  }

  resumeIn(OPENING_MS);
  try {
    return await open();
  } finally {
    // Окно закрыли раньше срока. Если приложение ещё неактивно, дождёмся события выше.
    if (AppState.currentState === 'active') resumeIn(SETTLE_MS);
  }
}

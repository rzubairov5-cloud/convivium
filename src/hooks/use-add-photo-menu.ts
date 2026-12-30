import { useCallback, useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

const RISE = { duration: 250, dampingRatio: 0.75 };
const FALL = { duration: 180 };
/** Второй пункт меню начинает двигаться чуть позже первого. */
const STAGGER_MS = 50;

/**
 * Открытие и закрытие меню Add Photo. Все числа идут от 0 (закрыто) до 1 (открыто),
 * поэтому анимацию можно развернуть на полпути, если нажать кнопку ещё раз.
 */
export function useAddPhotoMenu() {
  const [isOpen, setIsOpen] = useState(false);
  /** Цвет и надпись главной кнопки, затемнение фона. */
  const main = useSharedValue(0);
  const library = useSharedValue(0);
  const camera = useSharedValue(0);

  const open = useCallback(() => {
    setIsOpen(true);
    main.set(withTiming(1, { duration: 250 }));
    library.set(withSpring(1, RISE));
    camera.set(withDelay(STAGGER_MS, withSpring(1, RISE)));
  }, [main, library, camera]);

  const close = useCallback(() => {
    setIsOpen(false);
    main.set(withTiming(0, { duration: 250 }));
    camera.set(withTiming(0, FALL));
    library.set(withDelay(STAGGER_MS, withTiming(0, FALL)));
  }, [main, library, camera]);

  // Кнопка «Назад» на Android закрывает меню, а не альбом.
  useEffect(() => {
    if (!isOpen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [isOpen, close]);

  return { isOpen, open, close, main, library, camera };
}

export type AddPhotoMenuState = ReturnType<typeof useAddPhotoMenu>;

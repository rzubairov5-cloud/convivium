import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';

import { protectScreen, unprotectScreen } from '@/lib/screen-protection';

/** Ждём, пока закончится анимация ухода с экрана, и только потом снимаем защиту. */
const RELEASE_DELAY_MS = 500;

/** Браузер не умеет запрещать скриншоты, поэтому приватное там не показываем. */
const IS_SUPPORTED = Platform.OS !== 'web';

type Protection = 'pending' | 'ready' | 'failed' | 'unsupported';

let nextKey = 0;

/**
 * Держит защиту включённой, пока экран открыт.
 * Содержимое нужно показывать только при статусе «ready».
 */
export function useScreenProtection(isEnabled: boolean): Protection {
  const [status, setStatus] = useState<Protection>(IS_SUPPORTED ? 'pending' : 'unsupported');

  useFocusEffect(
    useCallback(() => {
      if (!isEnabled || !IS_SUPPORTED) return;

      const key = `private-album-${nextKey++}`;
      let isActive = true;
      const protection = protectScreen(key).then(
        () => {
          if (isActive) setStatus('ready');
          return true;
        },
        (e) => {
          console.warn('protectScreen:', e);
          if (isActive) setStatus('failed');
          return false;
        }
      );

      return () => {
        isActive = false;
        setTimeout(async () => {
          try {
            // Если экран закрыли сразу, сначала дожидаемся включения, потом выключаем.
            if (await protection) await unprotectScreen(key);
          } catch (e) {
            console.warn('unprotectScreen:', e);
          }
        }, RELEASE_DELAY_MS);
      };
    }, [isEnabled])
  );

  return isEnabled ? status : 'ready';
}

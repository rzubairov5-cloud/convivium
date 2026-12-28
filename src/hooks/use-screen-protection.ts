import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { protectScreen, unprotectScreen } from '@/lib/screen-protection';

/** Ждём, пока закончится анимация ухода с экрана, и только потом снимаем защиту. */
const RELEASE_DELAY_MS = 500;

let nextKey = 0;

/**
 * Держит защиту включённой, пока экран открыт.
 * Содержимое нужно показывать только при статусе «ready».
 */
export function useScreenProtection(isEnabled: boolean): 'pending' | 'ready' | 'failed' {
  const [status, setStatus] = useState<'pending' | 'ready' | 'failed'>('pending');

  useFocusEffect(
    useCallback(() => {
      if (!isEnabled) return;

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

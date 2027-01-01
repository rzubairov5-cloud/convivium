import { Camera } from 'expo-camera';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { getMyAlbumList, type Album } from '@/lib/albums';
import { getLastAlbumId } from '@/lib/last-album';
import { withoutAppSwitcherBlur } from '@/lib/screen-protection';

/** Почему камера не открылась. */
export type CameraProblem = { kind: 'no-albums' | 'no-access' } | { kind: 'error'; text: string };

export type QuickCameraState = ReturnType<typeof useQuickCamera>;

/** Кнопка камеры внизу: узнаёт, в какие альбомы можно снимать, и открывает камеру. */
export function useQuickCamera() {
  const [isOpening, setIsOpening] = useState(false);
  const [session, setSession] = useState<{ albums: Album[]; albumId: string } | null>(null);
  const [problem, setProblem] = useState<CameraProblem | null>(null);
  // Пока камера готовилась, человек мог уйти на другой экран.
  const isFocused = useRef(false);

  const close = useCallback(() => setSession(null), []);
  const closeProblem = useCallback(() => setProblem(null), []);

  // Если поверх вкладок открылся другой экран, защита от скриншотов снимается: закрываем камеру.
  useFocusEffect(
    useCallback(() => {
      isFocused.current = true;
      return () => {
        isFocused.current = false;
        setSession(null);
        setProblem(null);
      };
    }, [])
  );

  async function prepare(): Promise<CameraProblem | null> {
    const albums = await getMyAlbumList();
    if (albums.length === 0) return { kind: 'no-albums' };

    const permission = await withoutAppSwitcherBlur(() => Camera.requestCameraPermissionsAsync());
    if (!permission.granted) return { kind: 'no-access' };

    // Последний альбом могли удалить. Тогда берём самый новый.
    const lastId = getLastAlbumId();
    const album = albums.find(({ id }) => id === lastId) ?? albums[0];
    if (isFocused.current) setSession({ albums, albumId: album.id });
    return null;
  }

  async function open() {
    if (isOpening) return;
    setIsOpening(true);
    try {
      const found = await prepare();
      if (isFocused.current) setProblem(found);
    } catch (e) {
      console.warn('quickCamera:', e);
      const text = e instanceof Error ? e.message : "Couldn't open the camera.";
      if (isFocused.current) setProblem({ kind: 'error', text });
    }
    setIsOpening(false);
  }

  return {
    isOpening,
    session,
    problem,
    open,
    close,
    closeProblem,
    selectAlbum: (albumId: string) => setSession((now) => now && { ...now, albumId }),
  };
}

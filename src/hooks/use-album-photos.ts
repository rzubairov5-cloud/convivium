import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { mergePhotos } from '@/lib/merge-photos';
import { getPhotos, watchNewPhotos, type Photo } from '@/lib/photos';

/** Фото альбома: загружает список и сам добавляет новые, когда их присылают друзья. */
export function useAlbumPhotos(albumId: string) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const addPhotos = useCallback((incoming: Photo[]) => {
    setPhotos((current) => mergePhotos(current, incoming));
  }, []);

  useEffect(() => {
    let isActive = true;

    async function load() {
      try {
        const loaded = await getPhotos(albumId);
        if (!isActive) return;
        addPhotos(loaded);
        setError(null);
      } catch (e) {
        console.warn('getPhotos:', e);
        if (isActive) setError("Couldn't load photos. Check your connection.");
      }
      if (isActive) setIsLoading(false);
    }

    load();
    const stopWatching = watchNewPhotos(albumId, {
      onPhoto: (photo) => {
        if (isActive) addPhotos([photo]);
      },
      // Догружаем то, что могло прийти, пока связь устанавливалась.
      onConnected: load,
    });
    // Пока приложение свёрнуто, телефон рвёт связь, поэтому при возвращении обновляем список.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });

    return () => {
      isActive = false;
      stopWatching();
      appState.remove();
    };
  }, [albumId, addPhotos]);

  return { photos, isLoading, error, addPhotos };
}

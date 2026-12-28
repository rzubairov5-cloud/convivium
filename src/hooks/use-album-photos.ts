import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { Album } from '@/lib/albums';
import { mergePhotos } from '@/lib/merge-photos';
import { getPhotos, PRIVATE_URL_REFRESH_MS, watchPhotos, type Photo } from '@/lib/photos';

/** Фото альбома: загружает список и сам следит за новыми и удалёнными. */
export function useAlbumPhotos(album: Album) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Список с сервера может прийти с опозданием. Помним, что добавили и удалили за это
  // время, чтобы старый ответ не спрятал новое фото и не вернул удалённое.
  const loadsInProgress = useRef(new Set<Set<string>>());
  const removedIds = useRef(new Set<string>());

  const addPhoto = useCallback((photo: Photo) => {
    if (removedIds.current.has(photo.id)) return;
    loadsInProgress.current.forEach((added) => added.add(photo.id));
    setPhotos((current) => mergePhotos(current, [photo]));
  }, []);

  const removePhoto = useCallback((id: string) => {
    removedIds.current.add(id);
    setPhotos((current) => current.filter((photo) => photo.id !== id));
  }, []);

  useEffect(() => {
    let isActive = true;
    const loads = loadsInProgress.current;

    async function load() {
      const addedMeanwhile = new Set<string>();
      loads.add(addedMeanwhile);
      try {
        const loaded = await getPhotos(album);
        if (!isActive) return;
        setPhotos((current) =>
          mergePhotos(
            current.filter((photo) => addedMeanwhile.has(photo.id)),
            loaded.filter((photo) => !removedIds.current.has(photo.id))
          )
        );
        setError(null);
      } catch (e) {
        console.warn('getPhotos:', e);
        if (isActive) setError("Couldn't load photos. Check your connection.");
      } finally {
        loads.delete(addedMeanwhile);
      }
      if (isActive) setIsLoading(false);
    }

    load();
    const stopWatching = watchPhotos(album, {
      onAdded: (photo) => {
        if (isActive) addPhoto(photo);
      },
      onRemoved: (id) => {
        if (isActive) removePhoto(id);
      },
      // Догружаем то, что могло прийти, пока связь устанавливалась.
      onConnected: load,
    });
    // Пока приложение свёрнуто, телефон рвёт связь, поэтому при возвращении обновляем список.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    const refresh = album.is_private ? setInterval(load, PRIVATE_URL_REFRESH_MS) : undefined;

    return () => {
      isActive = false;
      clearInterval(refresh);
      stopWatching();
      appState.remove();
    };
  }, [album, addPhoto, removePhoto]);

  return { photos, isLoading, error, addPhoto, removePhoto };
}

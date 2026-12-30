import { useEffect, useRef, useState } from 'react';

import type { Album } from '@/lib/albums';
import { newPhotoName, uploadPhoto, type Photo } from '@/lib/photos';

/** Дольше одно фото не ждём: иначе при плохой связи загрузка зависла бы навсегда. */
const UPLOAD_TIMEOUT_MS = 60 * 1000;

/** Фото, которое ждёт загрузки или не загрузилось. */
export type PendingPhoto = { name: string; uri: string };

export type PhotoUploads = {
  /** Какое по счёту фото загружается. null, если загрузки сейчас нет. */
  progress: { current: number; total: number } | null;
  failed: PendingPhoto[];
  add: (uris: string[]) => void;
  retry: (photos: PendingPhoto[]) => void;
  /** Не загружать оставшиеся фото. То, что уже отправляется, может успеть загрузиться. */
  cancel: () => void;
};

function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Upload timed out')), UPLOAD_TIMEOUT_MS);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

/** Загружает фото по очереди. Неудачные запоминает, чтобы их можно было отправить ещё раз. */
export function usePhotoUploads(album: Album, onUploaded: (photo: Photo) => void): PhotoUploads {
  const [progress, setProgress] = useState<PhotoUploads['progress']>(null);
  const [failed, setFailed] = useState<PendingPhoto[]>([]);
  // Метка текущей загрузки. Если её убрать, загрузка остановится.
  const currentRun = useRef<object | null>(null);

  useEffect(
    () => () => {
      currentRun.current = null;
    },
    []
  );

  async function run(photos: PendingPhoto[]) {
    // Защита от двойного нажатия.
    if (currentRun.current || photos.length === 0) return;
    const thisRun = {};
    currentRun.current = thisRun;

    const names = new Set(photos.map((photo) => photo.name));
    setFailed((current) => current.filter((photo) => !names.has(photo.name)));

    // По одному, чтобы не занять всю память телефона большими фото.
    for (const [index, photo] of photos.entries()) {
      setProgress({ current: index + 1, total: photos.length });
      try {
        const uploaded = await withTimeout(uploadPhoto(album, photo.uri, photo.name));
        if (currentRun.current !== thisRun) return;
        onUploaded(uploaded);
      } catch (e) {
        console.warn('uploadPhoto:', e);
        if (currentRun.current !== thisRun) return;
        // Одна ошибка не мешает остальным: запоминаем фото и идём дальше.
        setFailed((current) => [...current, photo]);
      }
    }
    currentRun.current = null;
    setProgress(null);
  }

  return {
    progress,
    failed,
    add: (uris) => run(uris.map((uri) => ({ uri, name: newPhotoName() }))),
    retry: run,
    cancel: () => {
      currentRun.current = null;
      setProgress(null);
    },
  };
}

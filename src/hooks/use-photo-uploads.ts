import { useEffect, useEffectEvent, useRef, useState } from 'react';

import type { Album } from '@/lib/albums';
import {
  addPendingUploads,
  forgetPendingUpload,
  getPendingUploads,
} from '@/lib/pending-uploads';
import { newPhotoName, uploadPhoto, type Photo } from '@/lib/photos';

/** Дольше одно фото не ждём: иначе при плохой связи загрузка зависла бы навсегда. */
const UPLOAD_TIMEOUT_MS = 60 * 1000;

/** Фото, которое ждёт очереди, загружается, только что загрузилось или не загрузилось. */
export type Upload = {
  name: string;
  uri: string;
  status: 'waiting' | 'uploading' | 'done' | 'failed';
  /** Сколько процентов именно этого фото готово. */
  percent: number;
};

export type PhotoUploads = {
  /** Все фото, выбранные с открытия альбома, по порядку, вместе с уже загруженными. */
  uploads: Upload[];
  /** Для плашки «Uploading 3 of 10». null, если загрузки сейчас нет. */
  progress: { current: number; total: number } | null;
  add: (uris: string[]) => void;
  /** Ставит неудачные фото обратно в очередь. */
  retry: (uploads: Upload[]) => void;
  /** Убирает неудачные фото из сетки и их временные копии с телефона. */
  remove: (uploads: Upload[]) => void;
  /** Останавливает загрузку. Оставшиеся фото загрузятся, когда альбом откроют снова. */
  cancel: () => void;
};

/** Перестаёт ждать, как только вышло время, даже если зависла не сама отправка файла. */
function orAborted<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('Upload timed out')));
    promise.then(resolve, reject);
  });
}

type QueuedPhoto = Pick<Upload, 'name' | 'uri'>;

const toUpload = ({ name, uri }: QueuedPhoto): Upload => ({
  name,
  uri,
  status: 'waiting',
  percent: 0,
});

/**
 * Очередь загрузки. Добавлять новые фото и повторять неудачные можно в любой момент.
 * Всё, что не загрузилось в прошлый раз, пробует загрузиться снова при открытии альбома.
 */
export function usePhotoUploads(album: Album, onUploaded: (photo: Photo) => void): PhotoUploads {
  const [uploads, setUploads] = useState<Upload[]>(() =>
    getPendingUploads(album.id).map(toUpload)
  );
  const [progress, setProgress] = useState<PhotoUploads['progress']>(null);
  const queue = useRef<QueuedPhoto[]>([]);
  // Имена фото, которые ждут или загружаются: защита от двойного нажатия на повтор.
  const active = useRef(new Set<string>());
  // Для «3 of 10»: какое фото по счёту и какие фото участвуют в этой загрузке.
  const started = useRef(0);
  const counted = useRef(new Set<string>());
  // Метка текущей загрузки. Если её убрать, загрузка остановится.
  const currentRun = useRef<object | null>(null);
  // Отправка, которая идёт прямо сейчас: при выходе из альбома её нужно прервать.
  const currentAttempt = useRef<AbortController | null>(null);

  const resume = useEffectEvent(() => enqueue(getPendingUploads(album.id)));
  const cancelOnLeave = useEffectEvent(cancel);
  useEffect(() => {
    resume();
    return () => cancelOnLeave();
  }, []);

  function update(name: string, change: Partial<Upload>) {
    setUploads((all) =>
      all.map((upload) => (upload.name === name ? { ...upload, ...change } : upload))
    );
  }

  async function uploadOne({ name, uri }: QueuedPhoto, isCurrent: () => boolean) {
    const attempt = new AbortController();
    currentAttempt.current = attempt;
    const timer = setTimeout(() => attempt.abort(), UPLOAD_TIMEOUT_MS);
    let shown = 0;
    const onProgress = (fraction: number) => {
      const percent = Math.floor(fraction * 100);
      if (percent === shown || !isCurrent() || attempt.signal.aborted) return;
      shown = percent;
      update(name, { percent });
    };

    update(name, { status: 'uploading', percent: 0 });
    try {
      const photo = await orAborted(
        uploadPhoto(album, { uri, name }, { onProgress, signal: attempt.signal }),
        attempt.signal
      );
      // Фото уже в альбоме, временная копия на телефоне больше не нужна.
      forgetPendingUpload({ name, uri });
      if (!isCurrent()) return;
      onUploaded(photo);
      // Из списка не убираем: по нему сетка помнит, в каком порядке выбирали фото.
      update(name, { status: 'done', percent: 100 });
    } catch (e) {
      // Из альбома вышли: фото осталось в списке незагруженных и попробует ещё раз потом.
      if (!isCurrent()) return;
      console.warn('uploadPhoto:', e);
      // Одна ошибка не мешает остальным: на фото появится значок ошибки.
      update(name, { status: 'failed' });
    } finally {
      clearTimeout(timer);
    }
  }

  async function run() {
    const thisRun = {};
    currentRun.current = thisRun;
    const isCurrent = () => currentRun.current === thisRun;

    // По одному, чтобы не занять всю память телефона большими фото.
    for (let photo = queue.current.shift(); photo; photo = queue.current.shift()) {
      started.current += 1;
      setProgress({ current: started.current, total: counted.current.size });
      await uploadOne(photo, isCurrent);
      if (!isCurrent()) return;
      active.current.delete(photo.name);
    }
    stop();
  }

  function stop() {
    currentRun.current = null;
    started.current = 0;
    counted.current.clear();
    setProgress(null);
  }

  function cancel() {
    queue.current = [];
    active.current.clear();
    stop();
    // Иначе старая и новая загрузка одного фото могли бы идти одновременно.
    currentAttempt.current?.abort();
  }

  function enqueue(photos: QueuedPhoto[]) {
    const fresh = photos.filter(({ name }) => !active.current.has(name));
    if (fresh.length === 0) return;
    for (const { name } of fresh) {
      active.current.add(name);
      // Повтор неудачного фото не увеличивает общее число: оно уже посчитано.
      if (counted.current.has(name)) started.current -= 1;
      counted.current.add(name);
    }
    queue.current.push(...fresh);

    if (currentRun.current) {
      const total = counted.current.size;
      setProgress((now) => now && { ...now, total });
    } else {
      run();
    }
  }

  return {
    uploads,
    progress,
    add: (uris) => {
      const photos = uris.map((uri) => ({ uri, name: newPhotoName() }));
      // Фото сразу появляются в сетке, ещё до начала загрузки.
      setUploads((all) => [...all, ...photos.map(toUpload)]);
      // Запоминаем до начала загрузки: приложение могут закрыть в любой момент.
      addPendingUploads(album.id, photos);
      enqueue(photos);
    },
    retry: (failed) => {
      const photos = failed.filter(({ name }) => !active.current.has(name));
      for (const { name } of photos) update(name, { status: 'waiting', percent: 0 });
      enqueue(photos);
    },
    remove: (failed) => {
      // Если фото уже снова загружается, убирать его поздно.
      const photos = failed.filter(({ name }) => !active.current.has(name));
      const names = new Set(photos.map(({ name }) => name));
      setUploads((all) => all.filter(({ name }) => !names.has(name)));
      photos.forEach(forgetPendingUpload);
    },
    cancel,
  };
}

import type { Photo } from '@/lib/photos';

type UploadLike = { name: string; status: string };

/** Клетка сетки: готовое фото, загружаемое фото или то и другое, пока одно сменяет другое. */
export type Tile<U> = { key: string; photo?: Photo; upload?: U };

/** Имя файла не меняется от выбора фото до ленты, поэтому по нему узнаём одно и то же фото. */
const fileName = (photo: Photo) => photo.storage_path.slice(photo.storage_path.lastIndexOf('/') + 1);

/** Неудачные фото, которые видны в сетке. Те, что всё-таки попали в альбом, не считаются. */
export function findFailed<U extends UploadLike>(photos: Photo[], uploads: U[]): U[] {
  const readyNames = new Set(photos.map(fileName));
  return uploads.filter(({ name, status }) => status === 'failed' && !readyNames.has(name));
}

/**
 * Собирает сетку: сверху загружаемые фото, под ними готовые.
 * Позже загруженное фото в ленте стоит выше, поэтому очередь переворачиваем. Тогда фото
 * после загрузки остаётся на том же месте. Неудачное фото, которое обогнали следующие,
 * тоже не двигается: оно стоит сразу под тем, кто его обогнал.
 */
export function buildTiles<U extends UploadLike>(photos: Photo[], uploads: U[]): Tile<U>[] {
  const uploadByName = new Map(uploads.map((upload) => [upload.name, upload]));
  const readyNames = new Set(photos.map(fileName));

  const top: Tile<U>[] = [];
  const under = new Map<string, Tile<U>[]>();
  // Идём от последнего выбранного фото к первому и помним, кто из них уже в ленте.
  let overtakenBy: string | null = null;
  for (const upload of [...uploads].reverse()) {
    const { name, status } = upload;
    if (readyNames.has(name)) {
      overtakenBy = name;
      continue;
    }
    // Загруженное фото, которого уже нет в ленте, успели удалить.
    if (status === 'done') continue;
    const tile = { key: name, upload };
    if (overtakenBy === null) top.push(tile);
    else under.set(overtakenBy, [...(under.get(overtakenBy) ?? []), tile]);
  }

  const ready = photos.flatMap((photo): Tile<U>[] => {
    const key = fileName(photo);
    const upload = uploadByName.get(key);
    // Фото уже в альбоме, просто ответ сервера потерялся: повторять нечего.
    const shown = upload?.status === 'failed' ? undefined : upload;
    return [{ key, photo, upload: shown }, ...(under.get(key) ?? [])];
  });
  return [...top, ...ready];
}

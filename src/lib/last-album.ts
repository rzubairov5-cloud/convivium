import '@/lib/local-storage';

const STORAGE_KEY = 'lastAlbumId';

/** Запоминает альбом, который открыли последним: в него снимает кнопка камеры внизу. */
export function rememberLastAlbum(id: string) {
  localStorage.setItem(STORAGE_KEY, id);
}

export function getLastAlbumId(): string | null {
  return localStorage.getItem(STORAGE_KEY);
}

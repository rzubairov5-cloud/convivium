import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/** Одна и та же папка на iPhone может быть записана и с /private, и без него. */
const normalize = (uri: string) => uri.replace('file:///private/', 'file:///');
/** Камера и галерея записывают один и тот же путь чуть по-разному, File приводит его к общему виду. */
const pathOf = (uri: string) => normalize(new File(uri).uri);

/** Папки, куда камера, галерея и сжатие кладут временные копии. */
const PHOTO_FOLDERS = ['Camera', 'ImagePicker', 'ImageManipulator'];
/** На iPhone галерея может положить копию прямо во временную папку, под случайным именем. */
const LOOSE_PHOTO = /^([0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}|partyalbum-.+)\.(jpe?g|png|heic|heif|webp|gif|bmp|tiff?|dng)$/i;
/** Начало адреса, который отсчитывается от временной папки. */
const IN_CACHE = 'cache:';

/**
 * Адрес для записи в память телефона. После обновления приложения iPhone меняет путь к его
 * папкам, поэтому запоминаем только часть пути внутри временной папки.
 */
export function toStoredUri(uri: string): string {
  const cache = normalize(Paths.cache.uri);
  const file = pathOf(uri);
  return file.startsWith(cache) ? IN_CACHE + file.slice(cache.length).replace(/^\/+/, '') : uri;
}

export function fromStoredUri(stored: string): string {
  if (!stored.startsWith(IN_CACHE)) return stored;
  return `${Paths.cache.uri.replace(/\/+$/, '')}/${stored.slice(IN_CACHE.length)}`;
}

export function tempFileExists(uri: string): boolean {
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

/** Удаляет все временные копии фото, кроме перечисленных. Другие временные файлы не трогает. */
export function deleteOtherTempPhotos(keep: string[]) {
  // Имена копий случайные и не повторяются, поэтому хватает сравнить только их.
  const kept = new Set(keep.map((uri) => new File(uri).name));
  const files = Paths.cache
    .list()
    .filter((item) => item instanceof File && LOOSE_PHOTO.test(item.name));
  for (const name of PHOTO_FOLDERS) {
    const folder = new Directory(Paths.cache, name);
    if (folder.exists) files.push(...folder.list().filter((item) => item instanceof File));
  }
  for (const { uri, name } of files) {
    if (!kept.has(name)) deleteTempFile(uri);
  }
}

/**
 * Удаляет временный снимок с телефона. Камера и галерея кладут копии во временную папку
 * приложения, и без этого фото приватного альбома оставались бы там.
 * Файлы вне временной папки, например оригиналы из галереи, не трогает.
 */
export function deleteTempFile(uri: string) {
  // В браузере файлов нет, снимок живёт только в памяти страницы.
  if (Platform.OS === 'web') return;
  try {
    if (!pathOf(uri).startsWith(normalize(Paths.cache.uri))) return;
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (e) {
    console.warn('deleteTempFile:', e);
  }
}

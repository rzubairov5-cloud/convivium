import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/** Одна и та же папка на iPhone может быть записана и с /private, и без него. */
const normalize = (uri: string) => uri.replace('file:///private/', 'file:///');

/**
 * Удаляет временный снимок с телефона. Камера и галерея кладут копии во временную папку
 * приложения, и без этого фото приватного альбома оставались бы там.
 * Файлы вне временной папки, например оригиналы из галереи, не трогает.
 */
export function deleteTempFile(uri: string) {
  // В браузере файлов нет, снимок живёт только в памяти страницы.
  if (Platform.OS === 'web') return;
  if (!normalize(uri).startsWith(normalize(Paths.cache.uri))) return;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch (e) {
    console.warn('deleteTempFile:', e);
  }
}

import { File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';

import type { Photo } from '@/lib/photos';

/** Сохраняет фото в галерею телефона. Возвращает false, если человек не дал доступ. */
export async function savePhoto(photo: Photo): Promise<boolean> {
  // true — просим только право добавлять фото, саму галерею приложение не видит.
  const permission = await requestPermissionsAsync(true);
  if (!permission.granted) return false;

  const target = new File(Paths.cache, `partyalbum-${photo.id}.jpg`);
  if (target.exists) target.delete();
  const file = await File.downloadFileAsync(photo.url, target);
  try {
    await Asset.create(file.uri);
  } finally {
    if (file.exists) file.delete();
  }
  return true;
}

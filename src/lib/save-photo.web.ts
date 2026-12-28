import type { Photo } from '@/lib/photos';

/** В браузере галереи нет, поэтому фото скачивается как обычный файл. */
export async function savePhoto(photo: Photo): Promise<boolean> {
  const response = await fetch(photo.url);
  if (!response.ok) throw new Error(`Download failed: ${response.status}`);
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = `partyalbum-${photo.id}.jpg`;
  link.click();
  URL.revokeObjectURL(url);
  return true;
}

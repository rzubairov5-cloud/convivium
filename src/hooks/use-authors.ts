import { useEffect, useState } from 'react';

import type { Photo } from '@/lib/photos';
import { getAuthors, type Author } from '@/lib/profile';

/** Имена и аватарки авторов фото. Пока они загружаются, фото видно и без них. */
export function useAuthors(photos: Photo[]): ReadonlyMap<string, Author> {
  const [authors, setAuthors] = useState<ReadonlyMap<string, Author>>(new Map());
  // Строка вместо списка: запрос повторяется, только когда появился новый автор.
  const ids = [...new Set(photos.flatMap(({ uploaded_by }) => uploaded_by ?? []))].sort().join();

  useEffect(() => {
    if (!ids) return;
    let isActive = true;
    getAuthors(ids.split(',')).then(
      (result) => {
        if (isActive) setAuthors(result);
      },
      (e) => console.warn('getAuthors:', e)
    );
    return () => {
      isActive = false;
    };
  }, [ids]);

  return authors;
}

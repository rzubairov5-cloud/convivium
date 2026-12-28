import { ensureSignedIn } from '@/lib/session';
import { supabase } from '@/lib/supabase';

/** Добавляет человека в альбом по коду и возвращает id альбома. */
export async function joinAlbum(code: string): Promise<string> {
  await ensureSignedIn();

  // В album_members нельзя писать напрямую: база сама проверяет код и добавляет участника.
  const { data, error } = await supabase.rpc('join_album', { code });
  if (error) {
    // P0001 — понятная ошибка из нашей функции, например «No album found with this code».
    if (error.code === 'P0001') throw new Error(error.message);
    console.warn('joinAlbum:', error.code, error.message);
    throw new Error("Couldn't join the album. Check your connection and try again.");
  }
  return data as string;
}

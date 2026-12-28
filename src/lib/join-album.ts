import { supabase } from '@/lib/supabase';

/** Если человек ещё не вошёл, создаёт ему гостевой аккаунт без почты и пароля. */
async function ensureSignedIn() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return;

  const { error } = await supabase.auth.signInAnonymously();
  if (error) {
    console.warn('signInAnonymously:', error.code, error.message);
    if (error.code === 'over_request_rate_limit') {
      throw new Error('Too many attempts. Please try again later.');
    }
    throw new Error("Couldn't sign you in as a guest. Check your connection and try again.");
  }
}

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

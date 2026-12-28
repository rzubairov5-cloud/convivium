import { supabase } from '@/lib/supabase';

export type Album = {
  id: string;
  title: string;
  invite_code: string;
  is_private: boolean;
};

/** Создаёт альбом. Код для входа придумывает база. */
export async function createAlbum(title: string, isPrivate: boolean): Promise<Album> {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) {
    throw new Error('Sign in to create an album.');
  }

  const { data, error } = await supabase
    .from('albums')
    .insert({ title: title.trim(), is_private: isPrivate })
    .select('id, title, invite_code, is_private')
    .single<Album>();

  if (error) {
    console.warn('createAlbum:', error.code, error.message);
    throw new Error("Couldn't create the album. Check your connection and try again.");
  }
  return data;
}

/** Возвращает альбом или null, если его нет или нет доступа. */
export async function getAlbum(id: string): Promise<Album | null> {
  const { data, error } = await supabase
    .from('albums')
    .select('id, title, invite_code, is_private')
    .eq('id', id)
    .maybeSingle<Album>();

  if (error) {
    console.warn('getAlbum:', error.code, error.message);
    throw new Error("Couldn't load the album.");
  }
  return data;
}

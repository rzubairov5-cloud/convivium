import { deleteAlbumFiles } from '@/lib/photos';
import { ensureSignedIn, getUserId } from '@/lib/session';
import { supabase } from '@/lib/supabase';

export type Album = {
  id: string;
  title: string;
  invite_code: string;
  is_private: boolean;
  /** null, если создатель удалил аккаунт. */
  created_by: string | null;
};

const COLUMNS = 'id, title, invite_code, is_private, created_by';

/** Создаёт альбом. Код для входа придумывает база. */
export async function createAlbum(title: string, isPrivate: boolean): Promise<Album> {
  await ensureSignedIn();

  const { data, error } = await supabase
    .from('albums')
    .insert({ title: title.trim(), is_private: isPrivate })
    .select(COLUMNS)
    .single<Album>();

  if (error) {
    console.warn('createAlbum:', error.code, error.message);
    throw new Error("Couldn't create the album. Check your connection and try again.");
  }
  return data;
}

/** Все альбомы человека: свои и те, куда он вошёл. Чужие база не отдаёт. */
export async function getMyAlbums(): Promise<Album[]> {
  // Кто ещё не входил, у того альбомов нет: базу можно не спрашивать.
  if (!(await getUserId())) return [];

  const { data, error } = await supabase
    .from('albums')
    .select(COLUMNS)
    .order('created_at', { ascending: false });

  if (error) {
    console.warn('getMyAlbums:', error.code, error.message);
    throw new Error("Couldn't load your albums. Check your connection.");
  }
  return data as Album[];
}

/** Возвращает альбом или null, если его нет или нет доступа. */
export async function getAlbum(id: string): Promise<Album | null> {
  const { data, error } = await supabase
    .from('albums')
    .select(COLUMNS)
    .eq('id', id)
    .maybeSingle<Album>();

  if (error) {
    console.warn('getAlbum:', error.code, error.message);
    throw new Error("Couldn't load the album.");
  }
  return data;
}

/** Удаляет альбом у всех. База разрешает это только создателю. */
export async function deleteAlbum(id: string) {
  // Сначала файлы: после удаления альбома доступа к ним уже не будет.
  await deleteAlbumFiles(id);

  // Записи о фото и участниках база удаляет сама вместе с альбомом.
  const { data, error } = await supabase.from('albums').delete().eq('id', id).select('id');
  if (error) throw error;
  // Ничего не удалилось: либо альбома уже нет, и это нормально, либо не хватило прав.
  if (data.length === 0 && (await getAlbum(id))) throw new Error('The album was not deleted');
}

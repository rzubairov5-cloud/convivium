import { deleteAlbumFiles, getCoverUrls } from '@/lib/photos';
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

/** Альбом для списка на главном экране. */
export type AlbumSummary = Album & {
  photoCount: number;
  /** Все участники, кроме создателя. */
  guestCount: number;
  /** Последнее фото. null, если фото нет или альбом приватный. */
  cover: { path: string; url: string } | null;
};

const COLUMNS = 'id, title, invite_code, is_private, created_by';
const SUMMARY_COLUMNS = `${COLUMNS}, photo_count:photos(count), member_count:album_members(count), cover:photos(storage_path)`;

type SummaryRow = Album & {
  photo_count: { count: number }[];
  member_count: { count: number }[];
  cover: { storage_path: string }[];
};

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
export async function getMyAlbums(): Promise<AlbumSummary[]> {
  // Кто ещё не входил, у того альбомов нет: базу можно не спрашивать.
  if (!(await getUserId())) return [];

  const { data, error } = await supabase
    .from('albums')
    .select(SUMMARY_COLUMNS)
    .order('created_at', { ascending: false })
    // Из фото каждого альбома берём только последнее.
    .order('created_at', { referencedTable: 'cover', ascending: false })
    .limit(1, { referencedTable: 'cover' })
    .overrideTypes<SummaryRow[], { merge: false }>();

  if (error) {
    console.warn('getMyAlbums:', error.code, error.message);
    throw new Error("Couldn't load your albums. Check your connection.");
  }

  // На главном экране скриншоты разрешены, поэтому фото приватных альбомов здесь не показываем.
  const coverPath = (row: SummaryRow) => (row.is_private ? undefined : row.cover[0]?.storage_path);
  const urls = await getCoverUrls(data.flatMap((row) => coverPath(row) ?? [])).catch((e) => {
    // Список важнее обложек: покажем его без них.
    console.warn('getCoverUrls:', e);
    return new Map<string, string>();
  });

  return data.map((row) => {
    const { photo_count, member_count, cover, ...album } = row;
    const path = coverPath(row);
    const url = path && urls.get(path);
    const members = member_count[0]?.count ?? 0;
    return {
      ...album,
      photoCount: photo_count[0]?.count ?? 0,
      // Создатель тоже записан участником, если не удалил аккаунт.
      guestCount: Math.max(0, album.created_by ? members - 1 : members),
      cover: path && url ? { path, url } : null,
    };
  });
}

/** Те же альбомы без обложек и чисел, сначала новые: для выбора, куда снимать. */
export async function getMyAlbumList(): Promise<Album[]> {
  if (!(await getUserId())) return [];

  const { data, error } = await supabase
    .from('albums')
    .select(COLUMNS)
    .order('created_at', { ascending: false })
    .overrideTypes<Album[], { merge: false }>();

  if (error) {
    console.warn('getMyAlbumList:', error.code, error.message);
    throw new Error("Couldn't load your albums. Check your connection.");
  }
  return data;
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

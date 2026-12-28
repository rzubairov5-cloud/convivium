import { preparePhoto } from '@/lib/prepare-photo';
import { supabase } from '@/lib/supabase';

const BUCKET = 'photos';
/** Бакет закрытый, поэтому на каждое фото берём временную ссылку на 6 часов. */
const URL_LIFETIME_SECONDS = 6 * 60 * 60;

type PhotoRow = {
  id: string;
  storage_path: string;
  created_at: string;
};

export type Photo = PhotoRow & { url: string };

async function addUrls(rows: PhotoRow[]): Promise<Photo[]> {
  if (rows.length === 0) return [];
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(
    rows.map((row) => row.storage_path),
    URL_LIFETIME_SECONDS
  );
  if (error) throw error;

  const urls = new Map(data.map((item) => [item.path, item.signedUrl]));
  return rows.flatMap((row) => {
    const url = urls.get(row.storage_path);
    return url ? [{ ...row, url }] : [];
  });
}

export async function getPhotos(albumId: string): Promise<Photo[]> {
  const { data, error } = await supabase
    .from('photos')
    .select('id, storage_path, created_at')
    .eq('album_id', albumId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return addUrls(data as PhotoRow[]);
}

/** Сжимает фото, кладёт файл в Storage и добавляет запись в таблицу photos. */
export async function uploadPhoto(albumId: string, uri: string): Promise<Photo> {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) throw new Error('Not signed in');

  const file = await preparePhoto(uri);
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
  // Правила базы пускают только в папку «альбом / автор».
  const path = `${albumId}/${auth.session.user.id}/${name}`;

  const upload = await supabase.storage
    .from(BUCKET)
    .upload(path, file, { contentType: 'image/jpeg' });
  if (upload.error) throw upload.error;

  const { data, error } = await supabase
    .from('photos')
    .insert({ album_id: albumId, storage_path: path })
    .select('id, storage_path, created_at')
    .single<PhotoRow>();
  if (error) {
    // Запись не создалась: убираем файл, чтобы он не лежал в хранилище зря.
    await supabase.storage.from(BUCKET).remove([path]);
    throw error;
  }

  const [photo] = await addUrls([data]);
  if (!photo) throw new Error('No URL for the uploaded photo');
  return photo;
}

let channelNumber = 0;

/** Следит за новыми фото альбома. Возвращает функцию, которая прекращает слежение. */
export function watchNewPhotos(
  albumId: string,
  handlers: { onPhoto: (photo: Photo) => void; onConnected: () => void }
): () => void {
  const channel = supabase
    .channel(`album-photos-${albumId}-${channelNumber++}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'photos', filter: `album_id=eq.${albumId}` },
      async ({ new: row }) => {
        try {
          const [photo] = await addUrls([row as PhotoRow]);
          if (photo) handlers.onPhoto(photo);
        } catch (e) {
          console.warn('watchNewPhotos:', e);
        }
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') handlers.onConnected();
    });

  return () => {
    supabase.removeChannel(channel);
  };
}

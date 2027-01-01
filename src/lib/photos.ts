import { preparePhoto } from '@/lib/prepare-photo';
import { getUserId } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { uploadFile, UploadError } from '@/lib/upload-file';

const BUCKET = 'photos';
/** Бакет закрытый, поэтому на каждое фото берём временную ссылку (signed URL). */
const URL_LIFETIME_SECONDS = 6 * 60 * 60;
/** В приватном альбоме ссылка живёт 5 минут: если она утечёт, то быстро перестанет работать. */
const PRIVATE_URL_LIFETIME_SECONDS = 5 * 60;
/** Как часто обновлять ссылки приватного альбома, чтобы они не успели устареть. */
export const PRIVATE_URL_REFRESH_MS = 4 * 60 * 1000;

type AlbumRef = { id: string; is_private: boolean };

type PhotoRow = {
  id: string;
  storage_path: string;
  created_at: string;
  /** null, если автор удалил аккаунт. */
  uploaded_by: string | null;
};

const COLUMNS = 'id, storage_path, created_at, uploaded_by';

export type Photo = PhotoRow & { url: string };

async function addUrls(rows: PhotoRow[], album: Pick<AlbumRef, 'is_private'>): Promise<Photo[]> {
  if (rows.length === 0) return [];
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(
    rows.map((row) => row.storage_path),
    album.is_private ? PRIVATE_URL_LIFETIME_SECONDS : URL_LIFETIME_SECONDS
  );
  if (error) throw error;

  const urls = new Map(data.map((item) => [item.path, item.signedUrl]));
  return rows.flatMap((row) => {
    const url = urls.get(row.storage_path);
    return url ? [{ ...row, url }] : [];
  });
}

/** Ссылки на обложки альбомов по путям файлов. Для приватных альбомов не использовать. */
export async function getCoverUrls(paths: string[]): Promise<Map<string, string>> {
  if (paths.length === 0) return new Map();
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrls(paths, URL_LIFETIME_SECONDS);
  if (error) throw error;
  return new Map(
    data.flatMap(({ path, signedUrl }) => (path && signedUrl ? [[path, signedUrl]] : []))
  );
}

export async function getPhotos(album: AlbumRef): Promise<Photo[]> {
  const { data, error } = await supabase
    .from('photos')
    .select(COLUMNS)
    .eq('album_id', album.id)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return addUrls(data as PhotoRow[], album);
}

/**
 * Последние фото, которые загрузил сам человек, из всех его обычных альбомов.
 * Фото приватных альбомов не отдаёт: в профиле скриншоты разрешены.
 */
export async function getMyPhotos(limit: number): Promise<Photo[]> {
  const userId = await getUserId();
  if (!userId) return [];

  const { data, error } = await supabase
    .from('photos')
    .select(`${COLUMNS}, album:albums!inner(is_private)`)
    .eq('uploaded_by', userId)
    .eq('album.is_private', false)
    .order('created_at', { ascending: false })
    .limit(limit)
    .overrideTypes<(PhotoRow & { album: { is_private: boolean } })[], { merge: false }>();
  if (error) throw error;
  return addUrls(
    data.map(({ album, ...row }) => row),
    { is_private: false }
  );
}

/** Имя для файла нового фото. При повторной загрузке имя то же, поэтому копий не будет. */
export function newPhotoName(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
}

type UploadPhotoOptions = {
  /** Получает долю готовой работы над этим фото: от 0 до 1. */
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
};

/** Доля отправки файла. Остаток приходится на ответ сервера и запись в базе. */
const FILE_SHARE = 0.95;

/**
 * Сжимает фото, кладёт файл в Storage и добавляет запись в таблицу photos.
 * Можно повторить с тем же name: уже сделанные шаги второй раз не выполняются.
 */
export async function uploadPhoto(
  album: AlbumRef,
  { uri, name }: { uri: string; name: string },
  { onProgress, signal }: UploadPhotoOptions
): Promise<Photo> {
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) throw new Error('Not signed in');

  const file = await preparePhoto(uri);
  // Правила базы пускают только в папку «альбом / автор».
  const path = `${album.id}/${auth.session.user.id}/${name}`;

  try {
    await uploadFile({
      bucket: BUCKET,
      path,
      file,
      contentType: 'image/jpeg',
      onProgress: (sent) => onProgress(sent * FILE_SHARE),
      signal,
    });
  } catch (e) {
    // 409: файл уже загружен прошлой попыткой, просто ответ до телефона не дошёл.
    if (!(e instanceof UploadError && e.status === 409)) throw e;
  }

  const [photo] = await addUrls([await insertPhotoRow(album.id, path)], album);
  if (!photo) throw new Error('No URL for the uploaded photo');
  onProgress(1);
  return photo;
}

async function insertPhotoRow(albumId: string, path: string): Promise<PhotoRow> {
  const { data, error, status } = await supabase
    .from('photos')
    .insert({ album_id: albumId, storage_path: path })
    .select(COLUMNS)
    .single<PhotoRow>();
  if (!error) return data;

  // 23505: запись уже создана прошлой попыткой, берём её.
  if (error.code === '23505') {
    const existing = await supabase
      .from('photos')
      .select(COLUMNS)
      .eq('storage_path', path)
      .single<PhotoRow>();
    if (existing.error) throw existing.error;
    return existing.data;
  }

  // База точно отказала: убираем файл, чтобы он не лежал в хранилище зря. А если пропала
  // связь, запись могла и создаться, поэтому файл не трогаем: он пригодится при повторе.
  if (status >= 400 && status < 500) await supabase.storage.from(BUCKET).remove([path]);
  throw error;
}

/** Удаляет фото у всех: сначала сам файл, потом запись о нём. */
export async function deletePhoto(photo: Photo) {
  await deletePhotos([photo], () => {});
}

/** Удаляем частями: все id идут в адрес запроса, а он не может быть слишком длинным. */
const PHOTOS_PER_DELETE = 50;

/** Удаляет фото из альбома. После каждой удалённой части вызывает onDeleted с их id. */
export async function deletePhotos(photos: Photo[], onDeleted: (ids: string[]) => void) {
  for (let i = 0; i < photos.length; i += PHOTOS_PER_DELETE) {
    const part = photos.slice(i, i + PHOTOS_PER_DELETE);
    const ids = part.map(({ id }) => id);

    const files = await supabase.storage
      .from(BUCKET)
      .remove(part.map(({ storage_path }) => storage_path));
    if (files.error) throw files.error;

    const { error } = await supabase.from('photos').delete().in('id', ids);
    if (error) throw error;
    onDeleted(ids);
  }
}

/** Больше файлов за один запрос Supabase не показывает и не удаляет. */
const MAX_FILES_PER_REQUEST = 1000;

/** Пути файлов в папке и во всех папках внутри неё. */
async function listFiles(folder: string): Promise<string[]> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .list(folder, { limit: MAX_FILES_PER_REQUEST });
  if (error) throw error;

  const paths: string[] = [];
  for (const item of data) {
    const path = `${folder}/${item.name}`;
    // У папок нет id, он есть только у файлов.
    if (item.id === null) paths.push(...(await listFiles(path)));
    else paths.push(path);
  }
  return paths;
}

/** Удаляет из хранилища все файлы альбома: и создателя, и друзей. */
export async function deleteAlbumFiles(albumId: string) {
  for (;;) {
    // Каждый раз спрашиваем список заново, пока папка альбома не опустеет.
    const paths = (await listFiles(albumId)).slice(0, MAX_FILES_PER_REQUEST);
    if (paths.length === 0) return;

    const { data, error } = await supabase.storage.from(BUCKET).remove(paths);
    if (error) throw error;
    // Если прав не хватило, Supabase не сообщает об ошибке, а просто ничего не удаляет.
    if (data.length === 0) throw new Error('No files were deleted');
  }
}

let channelNumber = 0;

/** Следит за новыми и удалёнными фото альбома. Возвращает функцию, которая прекращает слежение. */
export function watchPhotos(
  album: AlbumRef,
  handlers: {
    onAdded: (photo: Photo) => void;
    onRemoved: (id: string) => void;
    onConnected: () => void;
  }
): () => void {
  const channel = supabase
    .channel(`album-photos-${album.id}-${channelNumber++}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'photos', filter: `album_id=eq.${album.id}` },
      async ({ new: row }) => {
        try {
          const [photo] = await addUrls([row as PhotoRow], album);
          if (photo) handlers.onAdded(photo);
        } catch (e) {
          console.warn('watchPhotos:', e);
        }
      }
    )
    // Об удалении Supabase сообщает только id фото, без альбома, поэтому фильтра здесь нет.
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'photos' }, ({ old }) => {
      if (old.id) handlers.onRemoved(old.id);
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') handlers.onConnected();
    });

  return () => {
    supabase.removeChannel(channel);
  };
}

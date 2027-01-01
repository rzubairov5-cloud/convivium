import { newPhotoName } from '@/lib/photos';
import { preparePhoto } from '@/lib/prepare-photo';
import { ensureSignedIn, getUserId } from '@/lib/session';
import { supabase } from '@/lib/supabase';

const BUCKET = 'avatars';
const URL_LIFETIME_SECONDS = 6 * 60 * 60;
/** Аватарка показывается маленьким кругом, большая картинка не нужна. */
const AVATAR_SIDE = 512;
/** Столько же разрешает база. */
export const MAX_NAME_LENGTH = 40;

export type Profile = {
  /** null, если человек ещё не назвал себя. */
  name: string | null;
  avatar: { path: string; url: string } | null;
};

type ProfileRow = { name: string; avatar_path: string | null };

async function getMyRow(userId: string): Promise<ProfileRow | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('name, avatar_path')
    .eq('user_id', userId)
    .maybeSingle<ProfileRow>();
  if (error) {
    console.warn('getMyProfile:', error.code, error.message);
    throw new Error("Couldn't load your profile. Check your connection.");
  }
  return data;
}

export async function getMyProfile(): Promise<Profile> {
  const userId = await getUserId();
  const row = userId ? await getMyRow(userId) : null;
  if (!row) return { name: null, avatar: null };

  const path = row.avatar_path;
  if (!path) return { name: row.name, avatar: null };
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, URL_LIFETIME_SECONDS);
  // Имя важнее картинки: без неё покажем первую букву.
  if (error) console.warn('avatar url:', error.message);
  return { name: row.name, avatar: data ? { path, url: data.signedUrl } : null };
}

/**
 * Сохраняет имя и аватарку. avatar: адрес нового фото на телефоне, null — убрать,
 * undefined — оставить прежнюю.
 */
export async function saveMyProfile(name: string, avatar: string | null | undefined) {
  await ensureSignedIn();
  const userId = await getUserId();
  if (!userId) throw new Error("Couldn't sign you in as a guest. Please try again.");

  const files = supabase.storage.from(BUCKET);
  const oldPath = (await getMyRow(userId))?.avatar_path ?? null;
  let path = avatar === undefined ? oldPath : null;
  try {
    if (avatar) {
      const file = await preparePhoto(avatar, AVATAR_SIDE);
      // Каждый раз новое имя, иначе телефон показывал бы старую картинку из памяти.
      path = `${userId}/${newPhotoName()}`;
      const { error } = await files.upload(path, file, { contentType: 'image/jpeg' });
      if (error) throw error;
    }
    const { error } = await supabase
      .from('profiles')
      .upsert({ name: name.trim(), avatar_path: path }, { onConflict: 'user_id' });
    if (error) throw error;
  } catch (e) {
    console.warn('saveMyProfile:', e);
    throw new Error("Couldn't save your profile. Check your connection and try again.");
  }

  if (oldPath && oldPath !== path) {
    // Профиль уже сохранён. Если старый файл не удалился, человеку это не мешает.
    const { error } = await files.remove([oldPath]);
    if (error) console.warn('remove avatar:', error.message);
  }
}

export type Author = Omit<Profile, 'name'> & { name: string };

/** Имена и аватарки людей по их id. Кто ещё не назвал себя, того в ответе нет. */
export async function getAuthors(userIds: string[]): Promise<Map<string, Author>> {
  if (userIds.length === 0) return new Map();
  const { data, error } = await supabase
    .from('profiles')
    .select('user_id, name, avatar_path')
    .in('user_id', userIds)
    .overrideTypes<(ProfileRow & { user_id: string })[], { merge: false }>();
  if (error) throw error;

  const paths = data.flatMap(({ avatar_path }) => avatar_path ?? []);
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const signed = await supabase.storage.from(BUCKET).createSignedUrls(paths, URL_LIFETIME_SECONDS);
    // Имя важнее картинки: без неё покажем первую букву.
    if (signed.error) console.warn('avatar urls:', signed.error.message);
    signed.data?.forEach(({ path, signedUrl }) => {
      if (path && signedUrl) urls.set(path, signedUrl);
    });
  }
  return new Map(
    data.map(({ user_id, name, avatar_path: path }) => {
      const url = path && urls.get(path);
      return [user_id, { name, avatar: path && url ? { path, url } : null }];
    })
  );
}

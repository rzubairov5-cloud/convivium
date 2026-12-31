import '@/lib/local-storage';

import { Platform } from 'react-native';

import {
  deleteOtherTempPhotos,
  deleteTempFile,
  fromStoredUri,
  tempFileExists,
  toStoredUri,
} from '@/lib/temp-file';

const STORAGE_KEY = 'pendingUploads';
/** Дольше суток незагруженные фото не храним, чтобы они не занимали память телефона. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Фото, которое выбрали, но которого ещё нет в альбоме. */
type PendingUpload = {
  name: string;
  uri: string;
  albumId: string;
  addedAt: number;
};

// В браузере временная копия живёт до перезагрузки страницы, поэтому записывать список незачем.
const isSaved = Platform.OS !== 'web';

let pending: PendingUpload[] | null = null;

function read(): PendingUpload[] {
  if (!isSaved) return [];
  try {
    const saved: PendingUpload[] = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return saved.map((item) => ({ ...item, uri: fromStoredUri(item.uri) }));
  } catch (e) {
    console.warn('pendingUploads:', e);
    return [];
  }
}

function getAll(): PendingUpload[] {
  pending ??= read();
  return pending;
}

function save(next: PendingUpload[]) {
  pending = next;
  if (!isSaved) return;
  const stored = next.map((item) => ({ ...item, uri: toStoredUri(item.uri) }));
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
}

/** Незагруженные фото альбома в том порядке, в каком их выбрали. */
export function getPendingUploads(albumId: string): PendingUpload[] {
  return getAll().filter((item) => item.albumId === albumId);
}

export function addPendingUploads(albumId: string, photos: { name: string; uri: string }[]) {
  const addedAt = Date.now();
  save([...getAll(), ...photos.map(({ name, uri }) => ({ name, uri, albumId, addedAt }))]);
}

/** Фото загрузилось или больше не нужно: забываем его и удаляем временную копию. */
export function forgetPendingUpload({ name, uri }: { name: string; uri: string }) {
  save(getAll().filter((item) => item.name !== name));
  deleteTempFile(uri);
}

/** Альбом удалили, загружать его фото больше некуда. */
export function forgetAlbumUploads(albumId: string) {
  getPendingUploads(albumId).forEach(forgetPendingUpload);
}

let isCleaned = false;

/**
 * Уборка при старте приложения. Забывает незагруженные фото старше суток и удаляет все
 * временные копии, которые не ждут загрузки. Вызывать до открытия экранов: позже среди
 * копий может быть снимок, с которым человек как раз работает.
 */
export function cleanUpTempPhotos() {
  if (!isSaved || isCleaned) return;
  isCleaned = true;
  try {
    const now = Date.now();
    const fresh = getAll().filter(
      ({ uri, addedAt }) => now - addedAt < MAX_AGE_MS && tempFileExists(uri)
    );
    save(fresh);
    deleteOtherTempPhotos(fresh.map(({ uri }) => uri));
  } catch (e) {
    // Уборка не должна мешать приложению открыться.
    console.warn('cleanUpTempPhotos:', e);
  }
}

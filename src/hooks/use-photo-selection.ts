import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler } from 'react-native';

import { vibrate } from '@/lib/haptics';
import { deletePhotos, type Photo } from '@/lib/photos';
import { savePhoto } from '@/lib/save-photo';

/** Сколько времени видно сообщение об итоге. */
const NOTICE_MS = 6000;

type Notice = { text: string; isError: boolean };

const photosText = (count: number) => `${count} photo${count === 1 ? '' : 's'}`;

type Options = {
  photos: Photo[];
  canDelete: (photo: Photo) => boolean;
  onDeleted: (id: string) => void;
};

/** Выбор нескольких фото в сетке: что отмечено, сохранение и удаление отмеченных. */
export function usePhotoSelection({ photos, canDelete, onDeleted }: Options) {
  /** null — обычный режим, набор id — режим выбора. */
  const [ids, setIds] = useState<ReadonlySet<string> | null>(null);
  const [saving, setSaving] = useState<{ current: number; total: number } | null>(null);
  /** Что удаляем. Запоминаем при вопросе, чтобы числа в нём не менялись на глазах. */
  const [deletion, setDeletion] = useState<{ targets: Photo[]; keptCount: number } | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  // Номер действия. Если человек нажал Cancel, старое действие больше ничего не меняет.
  const run = useRef(0);

  const isActive = ids !== null;
  // Выбранное фото мог удалить кто-то другой, поэтому сверяемся со списком.
  const selected = ids ? photos.filter((photo) => ids.has(photo.id)) : [];

  const cancel = useCallback(() => {
    run.current++;
    setIds(null);
    setSaving(null);
    setIsConfirming(false);
    setIsDeleting(false);
    setNotice(null);
  }, []);

  // Кнопка «Назад» на Android выключает выбор, а не закрывает альбом.
  useEffect(() => {
    if (!isActive) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      cancel();
      return true;
    });
    return () => subscription.remove();
  }, [isActive, cancel]);

  useEffect(() => {
    if (!notice || notice.isError) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  function start(photo: Photo) {
    vibrate('select');
    setNotice(null);
    setIds(new Set([photo.id]));
  }

  function toggle(photo: Photo) {
    // Пока фото сохраняются, выбор не меняем.
    if (!ids || saving) return;
    setNotice(null);
    const next = new Set(ids);
    if (!next.delete(photo.id)) next.add(photo.id);
    // Сняли последнюю отметку: выбирать больше нечего, режим выключается сам.
    if (photos.some(({ id }) => next.has(id))) setIds(next);
    else cancel();
  }

  async function save() {
    const token = ++run.current;
    const targets = selected;
    const failed = new Set<string>();
    setNotice(null);
    for (const [i, photo] of targets.entries()) {
      setSaving({ current: i + 1, total: targets.length });
      let isAllowed = true;
      try {
        isAllowed = await savePhoto(photo);
      } catch (e) {
        console.warn('savePhoto:', e);
        failed.add(photo.id);
      }
      if (run.current !== token) return;
      if (!isAllowed) {
        setSaving(null);
        setNotice({ text: 'Photos access is off. Turn it on in Settings.', isError: true });
        return;
      }
    }
    setSaving(null);
    if (failed.size > 0) {
      // Оставляем отмеченными только неудачные, чтобы повторить одним нажатием.
      setIds(failed);
      setNotice({
        text: `Couldn't save ${photosText(failed.size)}. Please try again.`,
        isError: true,
      });
    } else {
      setIds(null);
      setNotice({ text: `${photosText(targets.length)} saved.`, isError: false });
    }
  }

  function askDelete() {
    const targets = selected.filter(canDelete);
    if (targets.length === 0) {
      setNotice({ text: 'You can only delete your own photos.', isError: true });
      return;
    }
    setNotice(null);
    setDeletion({ targets, keptCount: selected.length - targets.length });
    setIsConfirming(true);
  }

  async function confirmDelete() {
    if (!deletion) return;
    const token = ++run.current;
    const { targets, keptCount } = deletion;
    setIsDeleting(true);
    let isDone = true;
    try {
      await deletePhotos(targets, (deletedIds) => deletedIds.forEach(onDeleted));
    } catch (e) {
      console.warn('deletePhotos:', e);
      isDone = false;
    }
    if (run.current !== token) return;
    setIsDeleting(false);
    setIsConfirming(false);
    if (!isDone) {
      setNotice({ text: "Couldn't delete the photos. Please try again.", isError: true });
      return;
    }
    setIds(null);
    if (keptCount > 0) {
      setNotice({
        text: `${photosText(targets.length)} deleted. ${photosText(keptCount)} from other people ${
          keptCount === 1 ? 'was' : 'were'
        } kept.`,
        isError: false,
      });
    }
  }

  return {
    ids,
    isActive,
    count: selected.length,
    saving,
    notice,
    deletion,
    isConfirming,
    isDeleting,
    start,
    toggle,
    cancel,
    save,
    askDelete,
    confirmDelete,
    closeConfirm: () => setIsConfirming(false),
  };
}

export type PhotoSelection = ReturnType<typeof usePhotoSelection>;

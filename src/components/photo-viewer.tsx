import { useCallback, useEffect, useState } from 'react';
import { Modal, StyleSheet, useWindowDimensions } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { PhotoPager } from '@/components/photo-pager';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { deletePhoto, type Photo } from '@/lib/photos';
import { savePhoto } from '@/lib/save-photo';

/** На таком расстоянии от начала свайпа вниз кнопки и счётчик исчезают полностью. */
const CONTROLS_FADE_DISTANCE = 100;

type PhotoViewerProps = {
  /** Все фото альбома в том же порядке, что в ленте. */
  photos: Photo[];
  initialPhotoId: string;
  isPrivate: boolean;
  canDelete: (photo: Photo) => boolean;
  onDeleted: (id: string) => void;
  onClose: () => void;
};

/** Фото на весь экран с листанием. */
export function PhotoViewer({
  photos: albumPhotos,
  initialPhotoId,
  isPrivate,
  canDelete,
  onDeleted,
  onClose,
}: PhotoViewerProps) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // Насколько фото оттянули вниз. От этого числа зависят и фото, и кнопки, и фон.
  const offsetY = useSharedValue(0);
  const controlsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      offsetY.get(),
      [0, CONTROLS_FADE_DISTANCE],
      [1, 0],
      Extrapolation.CLAMP
    ),
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: interpolate(offsetY.get(), [0, height * 0.6], [1, 0], Extrapolation.CLAMP),
  }));

  // Запоминаем список при открытии: новые фото друзей не сдвигают то, что человек смотрит.
  const [ids] = useState(() => albumPhotos.map((photo) => photo.id));
  const byId = new Map(albumPhotos.map((photo) => [photo.id, photo]));
  const photos = ids.flatMap((id) => byId.get(id) ?? []);

  const [current, setCurrent] = useState(() => ({
    id: initialPhotoId,
    index: Math.max(0, ids.indexOf(initialPhotoId)),
  }));
  // Текущее фото могли удалить: тогда на его месте показываем следующее.
  const foundIndex = photos.findIndex((photo) => photo.id === current.id);
  const index = foundIndex >= 0 ? foundIndex : Math.min(current.index, photos.length - 1);
  const photo = photos.at(index);
  if (photo && (photo.id !== current.id || index !== current.index)) {
    setCurrent({ id: photo.id, index });
  }

  // У всех состояний есть id фото, чтобы после листания они не достались соседнему.
  const [saves, setSaves] = useState<Record<string, 'saving' | 'saved' | undefined>>({});
  const [deletion, setDeletion] = useState<{ id: string; isRunning: boolean } | null>(null);
  // Копия удаляемого фото: она уезжает вбок, когда фото уже нет в списке.
  const [leaving, setLeaving] = useState<Photo | null>(null);
  const forgetLeaving = useCallback(
    (id: string) => setLeaving((now) => (now?.id === id ? null : now)),
    [setLeaving]
  );
  const [failure, setFailure] = useState<{ id: string; text: string } | null>(null);
  const saveState = photo && saves[photo.id];
  const isConfirming = photo !== undefined && deletion?.id === photo.id;
  const isDeleting = isConfirming && deletion.isRunning;
  const error = failure?.id === photo?.id ? failure?.text : undefined;

  // Удалили последнее фото: показывать больше нечего.
  const isEmpty = photo === undefined;
  useEffect(() => {
    if (isEmpty) onClose();
  }, [isEmpty, onClose]);
  if (!photo) return null;

  let direction: 1 | -1 | null = null;
  if (leaving && !byId.has(leaving.id)) {
    direction = ids.indexOf(photo.id) > ids.indexOf(leaving.id) ? 1 : -1;
  }

  async function handleSave(target: Photo) {
    const { id } = target;
    setSaves((all) => ({ ...all, [id]: 'saving' }));
    setFailure(null);
    try {
      const isSaved = await savePhoto(target);
      setSaves((all) => ({ ...all, [id]: isSaved ? 'saved' : undefined }));
      if (!isSaved) setFailure({ id, text: 'Photos access is off. Turn it on in Settings.' });
    } catch (e) {
      console.warn('savePhoto:', e);
      setSaves((all) => ({ ...all, [id]: undefined }));
      setFailure({ id, text: "Couldn't save the photo. Please try again." });
    }
  }

  async function handleDelete(target: Photo) {
    setDeletion({ id: target.id, isRunning: true });
    setLeaving(target);
    setFailure(null);
    try {
      await deletePhoto(target);
      onDeleted(target.id);
    } catch (e) {
      console.warn('deletePhoto:', e);
      setLeaving(null);
      setFailure({ id: target.id, text: "Couldn't delete the photo. Please try again." });
    }
    setDeletion(null);
  }

  return (
    <Modal
      visible
      // Сквозь прозрачный фон при свайпе вниз видно ленту.
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => {
        if (!isDeleting) onClose();
      }}>
      {/* На Android у Modal своё окно, без этой обёртки жесты в нём не работают. */}
      <GestureHandlerRootView
        style={[
          styles.screen,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.three },
        ]}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} />
        <Animated.View style={controlsStyle}>
          <ThemedText style={styles.counter}>{`${index + 1} / ${photos.length}`}</ThemedText>
        </Animated.View>
        <PhotoPager
          photos={photos}
          index={index}
          isPrivate={isPrivate}
          isLocked={isConfirming || leaving !== null}
          offsetY={offsetY}
          deleted={leaving && { photo: leaving, direction }}
          onDeletedGone={forgetLeaving}
          onChangeIndex={(next) => setCurrent({ id: photos[next].id, index: next })}
          onClose={onClose}
        />
        <Animated.View style={[styles.actions, controlsStyle]}>
          {error && (
            <ThemedText accessibilityRole="alert" style={styles.error}>
              {error}
            </ThemedText>
          )}
          {!isConfirming ? (
            <>
              {/* Из приватного альбома сохранять фото нельзя. */}
              {!isPrivate && (
                <Button
                  title={saveState === 'saved' ? 'Saved' : 'Save to Photos'}
                  onPress={() => handleSave(photo)}
                  loading={saveState === 'saving'}
                  disabled={saveState === 'saved'}
                />
              )}
              {canDelete(photo) && (
                <Button
                  variant="danger"
                  title="Delete"
                  onPress={() => {
                    setFailure(null);
                    setDeletion({ id: photo.id, isRunning: false });
                  }}
                  disabled={saveState === 'saving'}
                />
              )}
              <Button variant="secondary" title="Close" onPress={onClose} />
            </>
          ) : (
            <>
              <ThemedText style={styles.question}>
                {"Delete this photo for everyone? This can't be undone."}
              </ThemedText>
              <Button
                variant="danger"
                title="Yes, delete"
                onPress={() => handleDelete(photo)}
                loading={isDeleting}
              />
              <Button
                variant="secondary"
                title="Cancel"
                onPress={() => setDeletion(null)}
                disabled={isDeleting}
              />
            </>
          )}
        </Animated.View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  backdrop: {
    // Фото всегда на чёрном, даже в светлой теме.
    backgroundColor: '#000000',
  },
  counter: {
    color: '#ffffff',
    textAlign: 'center',
    paddingBottom: Spacing.two,
    // Цифры одной ширины, чтобы счётчик не дёргался при листании.
    fontVariant: ['tabular-nums'],
  },
  actions: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  question: {
    color: '#ffffff',
    textAlign: 'center',
  },
  error: {
    color: '#FF6B60',
    textAlign: 'center',
  },
});

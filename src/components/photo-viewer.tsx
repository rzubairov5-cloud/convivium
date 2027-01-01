import { BlurTargetView } from 'expo-blur';
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from 'react';
import { Modal, StyleSheet, useWindowDimensions, type View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { DeletePhotosSheet } from '@/components/delete-photos-sheet';
import { PhotoPager } from '@/components/photo-pager';
import { ViewerBottomBar, ViewerTopBar } from '@/components/viewer-bars';
import { Colors } from '@/constants/theme';
import { useAuthors } from '@/hooks/use-authors';
import { usePhotoFlight } from '@/hooks/use-photo-flight';
import type { Thumbnails } from '@/hooks/use-thumbnail-refs';
import { deletePhoto, type Photo } from '@/lib/photos';
import { savePhoto } from '@/lib/save-photo';

/** На таком расстоянии от начала свайпа вниз панели исчезают полностью. */
const CONTROLS_FADE_DISTANCE = 100;
/** За сколько панели появляются и исчезают. */
const CONTROLS_FADE_MS = 200;
/** Когда фото сжали на столько, панели исчезают… */
const CONTROLS_FADE_SHRINK = 0.15;
/** …а на столько — становится прозрачным фон. */
const BACKDROP_FADE_SHRINK = 0.6;

type PhotoViewerProps = {
  /** Все фото в том же порядке, что в ленте. */
  photos: Photo[];
  initialPhotoId: string;
  /** Сетка, из которой открыли фото: из неё оно вырастает и туда же улетает. */
  thumbnails: RefObject<Thumbnails | null>;
  /** Сообщает, какое фото сейчас в просмотре, чтобы сетка спрятала его миниатюру. */
  onShowPhoto: (id: string) => void;
  isPrivate: boolean;
  canDelete: (photo: Photo) => boolean;
  onDeleted: (id: string) => void;
  onClose: () => void;
};

/** Фото на весь экран с листанием. */
export function PhotoViewer({
  photos: albumPhotos,
  initialPhotoId,
  thumbnails,
  onShowPhoto,
  isPrivate,
  canDelete,
  onDeleted,
  onClose,
}: PhotoViewerProps) {
  const { height } = useWindowDimensions();
  // Насколько фото оттянули вниз. От этого числа зависят и фото, и кнопки, и фон.
  const offsetY = useSharedValue(0);
  /** 1 — панели видны, 0 — спрятаны. */
  const controls = useSharedValue(1);
  const [current, setCurrent] = useState(() => ({
    id: initialPhotoId,
    index: Math.max(
      0,
      albumPhotos.findIndex((photo) => photo.id === initialPhotoId)
    ),
  }));
  const flight = usePhotoFlight({
    photo: albumPhotos.find(({ id }) => id === current.id),
    thumbnails,
    onShowPhoto,
    onLanded: onClose,
  });
  const { progress, shrink } = flight;
  const blurTarget = useRef<ComponentRef<typeof View>>(null);

  const controlsStyle = useAnimatedStyle(() => ({
    opacity:
      controls.get() *
      (1 - progress.get()) *
      interpolate(shrink.get(), [0, CONTROLS_FADE_SHRINK], [1, 0], Extrapolation.CLAMP) *
      interpolate(offsetY.get(), [0, CONTROLS_FADE_DISTANCE], [1, 0], Extrapolation.CLAMP),
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity:
      (1 - progress.get()) *
      interpolate(shrink.get(), [0, BACKDROP_FADE_SHRINK], [1, 0], Extrapolation.CLAMP) *
      interpolate(offsetY.get(), [0, height * 0.6], [1, 0], Extrapolation.CLAMP),
  }));

  // Запоминаем список при открытии: новые фото друзей не сдвигают то, что человек смотрит.
  const [ids] = useState(() => albumPhotos.map((photo) => photo.id));
  const byId = new Map(albumPhotos.map((photo) => [photo.id, photo]));
  const photos = ids.flatMap((id) => byId.get(id) ?? []);

  // Текущее фото могли удалить: тогда на его месте показываем следующее.
  const foundIndex = photos.findIndex((photo) => photo.id === current.id);
  const index = foundIndex >= 0 ? foundIndex : Math.min(current.index, photos.length - 1);
  const photo = photos.at(index);
  if (photo && (photo.id !== current.id || index !== current.index)) {
    setCurrent({ id: photo.id, index });
  }

  const authors = useAuthors(albumPhotos);

  const [areControlsOn, setAreControlsOn] = useState(true);
  const [zoomedId, setZoomedId] = useState<string | null>(null);
  // При зуме панели прячутся сами, но их можно вернуть тапом.
  const [areControlsOnInZoom, setAreControlsOnInZoom] = useState(false);
  const isZoomed = photo !== undefined && zoomedId === photo.id;
  const areControlsShown = isZoomed ? areControlsOnInZoom : areControlsOn;
  const handleZoomChange = useCallback((id: string, isOn: boolean) => {
    setZoomedId((now) => (isOn ? id : now === id ? null : now));
    setAreControlsOnInZoom(false);
  }, []);
  function toggleControls() {
    if (isZoomed) setAreControlsOnInZoom((isOn) => !isOn);
    else setAreControlsOn((isOn) => !isOn);
  }
  useEffect(() => {
    controls.set(withTiming(areControlsShown ? 1 : 0, { duration: CONTROLS_FADE_MS }));
  }, [areControlsShown, controls]);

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
      // Появление и закрытие рисует сам полёт фото.
      animationType="none"
      onRequestClose={() => {
        if (isDeleting) return;
        // Кнопка «Назад» на Android сначала закрывает лист с вопросом.
        if (isConfirming) setDeletion(null);
        else flight.close();
      }}>
      {/* На Android у Modal своё окно, без этой обёртки жесты в нём не работают. */}
      <GestureHandlerRootView style={styles.screen}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdropStyle]} />
        <BlurTargetView
          ref={blurTarget}
          // Пока фото улетает, трогать его уже нельзя.
          pointerEvents={flight.isClosing ? 'none' : 'auto'}
          style={styles.screen}>
          <PhotoPager
            photos={photos}
            index={index}
            isPrivate={isPrivate}
            isLocked={isConfirming || leaving !== null}
            offsetY={offsetY}
            flight={flight}
            onDisplay={flight.open}
            deleted={leaving && { photo: leaving, direction }}
            onDeletedGone={forgetLeaving}
            onChangeIndex={(next) => setCurrent({ id: photos[next].id, index: next })}
            zoomedId={zoomedId}
            onZoomChange={handleZoomChange}
            onTap={toggleControls}
          />
        </BlurTargetView>
        <ViewerTopBar
          style={controlsStyle}
          isShown={areControlsShown && !flight.isClosing}
          blurTarget={blurTarget}
          counter={`${index + 1} / ${photos.length}`}
          author={photo.uploaded_by ? authors.get(photo.uploaded_by) : undefined}
          onClose={flight.close}
        />
        <ViewerBottomBar
          style={controlsStyle}
          isShown={areControlsShown && !flight.isClosing}
          blurTarget={blurTarget}
          error={error}
          // Из приватного альбома сохранять фото нельзя.
          onSave={isPrivate ? undefined : () => handleSave(photo)}
          saveState={saveState}
          onDelete={
            canDelete(photo)
              ? () => {
                  setFailure(null);
                  setDeletion({ id: photo.id, isRunning: false });
                }
              : undefined
          }
        />
        <DeletePhotosSheet
          isOpen={isConfirming}
          isDeleting={isDeleting}
          count={1}
          onDelete={() => handleDelete(photo)}
          onClose={() => setDeletion(null)}
        />
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  backdrop: {
    backgroundColor: Colors.background,
  },
});

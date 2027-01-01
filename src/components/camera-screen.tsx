import { CameraView, type FlashMode } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePinchGesture,
} from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { CameraAlbumPill, CameraAlbumSheet } from '@/components/camera-album';
import { IconButton } from '@/components/icon-button';
import { PhotoPreview } from '@/components/photo-preview';
import { ThemedText } from '@/components/themed-text';
import { ZoomButtons } from '@/components/zoom-buttons';
import { BorderWidth, Colors, ControlHeight, Radius, Spacing } from '@/constants/theme';
import { useCameraZoom } from '@/hooks/use-camera-zoom';
import { FRONT_DEFAULT, FRONT_WIDE } from '@/lib/camera-zoom';
import type { Album } from '@/lib/albums';
import { vibrate } from '@/lib/haptics';
import { largestPictureSize } from '@/lib/picture-size';
import { deleteTempFile } from '@/lib/temp-file';

/** Режимы вспышки по кругу: авто → включена → выключена. */
const FLASH = {
  auto: {
    next: 'on',
    label: 'Flash: auto',
    icon: { ios: 'bolt.badge.automatic.fill', android: 'flash_auto', web: 'flash_auto' },
  },
  on: {
    next: 'off',
    label: 'Flash: on',
    icon: { ios: 'bolt.fill', android: 'flash_on', web: 'flash_on' },
  },
  off: {
    next: 'auto',
    label: 'Flash: off',
    icon: { ios: 'bolt.slash.fill', android: 'flash_off', web: 'flash_off' },
  },
} as const satisfies Record<Extract<FlashMode, 'auto' | 'on' | 'off'>, unknown>;

/** Кадр 4:3, как у системной камеры: expo-camera обрезает снимок по форме окошка камеры. */
const FRAME_RATIO = 4 / 3;
/** Место под верхние кнопки. */
const TOP_BAR = ControlHeight.medium + Spacing.two * 2;

type CameraScreenProps = {
  /** Если камеру открыли не из альбома: куда пойдёт снимок и из чего выбрать. */
  target?: { album: Album; albums: Album[]; onSelect: (id: string) => void };
  onUpload: (uri: string) => void;
  onClose: () => void;
};

/**
 * Наша камера на весь экран. Это окно поверх альбома или вкладок, а не отдельный экран: экран
 * под ним остаётся открытым, поэтому запрет скриншотов приватного альбома действует и здесь.
 */
export function CameraScreen({ target, onUpload, onClose }: CameraScreenProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const camera = useRef<CameraView>(null);
  const [pictureSize, setPictureSize] = useState<string>();
  const {
    facing,
    zoom,
    presets,
    cameraProps,
    zoomTo,
    startPinch,
    pinch,
    flip,
    reapply,
    handleLenses,
  } = useCameraZoom();
  const [flash, setFlash] = useState<keyof typeof FLASH>('auto');
  const [isReady, setIsReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isChoosingAlbum, setIsChoosingAlbum] = useState(false);

  // Снимок, который ещё никуда не отправили. Если камеру закроют, его нужно удалить.
  const unusedUri = useRef<string | null>(null);
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
      if (unusedUri.current) deleteTempFile(unusedUri.current);
    };
  }, []);

  async function handleReady() {
    setIsReady(true);
    reapply();
    // В браузере размер снимка задаёт сама веб-камера.
    if (Platform.OS === 'web') return;
    try {
      const sizes = await camera.current?.getAvailablePictureSizesAsync();
      if (sizes && isOpen.current) setPictureSize(largestPictureSize(sizes));
    } catch (e) {
      // Не страшно: останется размер по умолчанию.
      console.warn('pictureSizes:', e);
    }
  }

  async function capture() {
    if (!camera.current || isCapturing) return;
    vibrate('capture');
    setIsCapturing(true);
    setError(null);
    try {
      const { uri, ...photo } = await camera.current.takePictureAsync({ quality: 1, exif: __DEV__ });
      if (__DEV__) {
        // По этим числам подбираем IPHONE_MAX_FACTOR. В готовом приложении этого лога нет.
        const { LensModel, FocalLenIn35mmFilm, DigitalZoomRatio } = photo.exif ?? {};
        console.log(
          'camera photo:',
          JSON.stringify({
            facing,
            button: zoom,
            zoom: cameraProps.zoom,
            size: `${photo.width}x${photo.height}`,
            LensModel,
            FocalLenIn35mmFilm,
            DigitalZoomRatio,
          })
        );
      }
      if (!isOpen.current) {
        // Пока снимок сохранялся, камеру закрыли.
        deleteTempFile(uri);
        return;
      }
      unusedUri.current = uri;
      setPhotoUri(uri);
    } catch (e) {
      console.warn('takePicture:', e);
      setError("Couldn't take the photo. Please try again.");
    }
    setIsCapturing(false);
  }

  function retake() {
    if (unusedUri.current) deleteTempFile(unusedUri.current);
    unusedUri.current = null;
    // Камера запускается заново, до этого снимать нельзя.
    setIsReady(false);
    setPhotoUri(null);
  }

  function upload() {
    const uri = unusedUri.current;
    // Защита от двойного нажатия: снимок уже отдали.
    if (!uri) return;
    unusedUri.current = null;
    onUpload(uri);
    onClose();
  }

  const pinchGesture = usePinchGesture({
    onActivate: () => {
      'worklet';
      scheduleOnRN(startPinch);
    },
    onUpdate: (event) => {
      'worklet';
      scheduleOnRN(pinch, event.scale);
    },
  });

  function goBack() {
    if (isChoosingAlbum) setIsChoosingAlbum(false);
    else if (photoUri) retake();
    else onClose();
  }

  const isFrontWide = zoom < (FRONT_WIDE + FRONT_DEFAULT) / 2;

  const frameWidth = Math.min(width, height / FRAME_RATIO);
  const frame = {
    width: frameWidth,
    height: frameWidth * FRAME_RATIO,
    // На коротком экране поднимаем кадр, чтобы он поместился целиком.
    top: Math.min(insets.top + TOP_BAR, height - frameWidth * FRAME_RATIO),
  };

  // У фронтальной камеры на Android вспышки обычно нет, а iPhone подсвечивает лицо экраном.
  const hasFlash = facing === 'back' || Platform.OS === 'ios';

  return (
    <Modal
      visible
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      // Кнопка «Назад» на Android: закрывает список альбомов, с превью возвращает к съёмке.
      onRequestClose={goBack}>
      {/* На Android у Modal своё окно, без этой обёртки жесты в нём не работают. */}
      <GestureHandlerRootView style={styles.screen}>
        {photoUri ? (
          <PhotoPreview uri={photoUri} onRetake={retake} onUpload={upload} />
        ) : (
          <>
            <GestureDetector gesture={pinchGesture}>
              <View style={StyleSheet.absoluteFill}>
                <CameraView
                  ref={camera}
                  style={[styles.frame, frame]}
                  pictureSize={pictureSize}
                  facing={facing}
                  {...cameraProps}
                  onAvailableLensesChanged={handleLenses}
                  flash={hasFlash ? flash : 'off'}
                  // Селфи сохраняем таким, каким человек видит себя на экране.
                  mirror={facing === 'front'}
                  // Если телефон держат боком, фото получится горизонтальным.
                  responsiveOrientationWhenOrientationLocked
                  onCameraReady={handleReady}
                  onMountError={({ message }) => {
                    console.warn('camera:', message);
                    setError("Couldn't start the camera. Close it and try again.");
                  }}
                />
              </View>
            </GestureDetector>
            <View style={[styles.top, { top: insets.top + Spacing.two }]}>
              <IconButton
                icon={{ ios: 'xmark', android: 'close', web: 'close' }}
                label="Close camera"
                onPress={onClose}
              />
              {target && target.albums.length > 1 && (
                <CameraAlbumPill
                  title={target.album.title}
                  // Пока снимок сохраняется, менять альбом поздно.
                  disabled={isCapturing}
                  onPress={() => setIsChoosingAlbum(true)}
                />
              )}
              {hasFlash ? (
                <IconButton
                  icon={FLASH[flash].icon}
                  label={FLASH[flash].label}
                  isActive={flash === 'on'}
                  onPress={() => setFlash(FLASH[flash].next)}
                />
              ) : (
                // Пустое место справа держит плашку альбома по центру.
                <View style={styles.side} />
              )}
            </View>
            <View style={[styles.bottom, { bottom: insets.bottom + Spacing.four }]}>
              {error && (
                <ThemedText
                  accessibilityRole="alert"
                  type="small"
                  themeColor="danger"
                  style={styles.error}>
                  {error}
                </ThemedText>
              )}
              {facing === 'back' && presets.length > 1 && (
                <ZoomButtons presets={presets} zoom={zoom} onSelect={zoomTo} />
              )}
              {facing === 'front' && Platform.OS === 'ios' && (
                <View style={styles.frontZoom}>
                  <IconButton
                    icon={
                      isFrontWide
                        ? {
                            ios: 'arrow.down.right.and.arrow.up.left',
                            android: 'close_fullscreen',
                            web: 'close_fullscreen',
                          }
                        : {
                            ios: 'arrow.up.left.and.arrow.down.right',
                            android: 'open_in_full',
                            web: 'open_in_full',
                          }
                    }
                    label={isFrontWide ? 'Use standard view' : 'Use wide view'}
                    onPress={() => zoomTo(isFrontWide ? FRONT_DEFAULT : FRONT_WIDE)}
                  />
                </View>
              )}
              <View style={styles.controls}>
                {/* Пустое место слева держит кнопку съёмки ровно по центру. */}
                <View style={styles.side} />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Take photo"
                  accessibilityState={{ disabled: !isReady || isCapturing, busy: isCapturing }}
                  disabled={!isReady || isCapturing}
                  onPress={capture}
                  style={({ pressed }) => [
                    styles.shutter,
                    (!isReady || isCapturing) && styles.shutterDisabled,
                    pressed && styles.shutterPressed,
                  ]}>
                  <View style={styles.shutterInside} />
                </Pressable>
                <View style={styles.side}>
                  <IconButton
                    icon={{
                      ios: 'arrow.triangle.2.circlepath.camera.fill',
                      android: 'cameraswitch',
                      web: 'cameraswitch',
                    }}
                    label={facing === 'back' ? 'Use front camera' : 'Use back camera'}
                    onPress={flip}
                    disabled={isCapturing}
                  />
                </View>
              </View>
            </View>
            {target && (
              <CameraAlbumSheet
                isOpen={isChoosingAlbum}
                albums={target.albums}
                selectedId={target.album.id}
                onSelect={target.onSelect}
                onClose={() => setIsChoosingAlbum(false)}
              />
            )}
          </>
        )}
      </GestureHandlerRootView>
    </Modal>
  );
}

const SHUTTER_SIZE = 80;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  frame: {
    position: 'absolute',
    alignSelf: 'center',
  },
  top: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    gap: Spacing.three,
  },
  frontZoom: {
    alignSelf: 'center',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  side: {
    width: ControlHeight.medium,
  },
  shutter: {
    width: SHUTTER_SIZE,
    height: SHUTTER_SIZE,
    borderRadius: SHUTTER_SIZE / 2,
    borderWidth: 4,
    borderColor: Colors.text,
    padding: Spacing.one,
  },
  shutterInside: {
    flex: 1,
    borderRadius: SHUTTER_SIZE / 2,
    backgroundColor: Colors.accent,
  },
  shutterDisabled: {
    opacity: 0.5,
  },
  shutterPressed: {
    transform: [{ scale: 0.92 }],
  },
  error: {
    alignSelf: 'center',
    maxWidth: 320,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.medium,
    overflow: 'hidden',
    textAlign: 'center',
    borderWidth: BorderWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
});

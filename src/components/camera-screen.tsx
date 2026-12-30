import { CameraView, type CameraType, type FlashMode } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { PhotoPreview } from '@/components/photo-preview';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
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

type CameraScreenProps = {
  onUpload: (uri: string) => void;
  onClose: () => void;
};

/**
 * Наша камера на весь экран. Это окно поверх альбома, а не отдельный экран: альбом под ним
 * остаётся открытым, поэтому запрет скриншотов приватного альбома действует и здесь.
 */
export function CameraScreen({ onUpload, onClose }: CameraScreenProps) {
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [facing, setFacing] = useState<CameraType>('back');
  const [flash, setFlash] = useState<keyof typeof FLASH>('auto');
  const [isReady, setIsReady] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  async function capture() {
    if (!camera.current || isCapturing) return;
    setIsCapturing(true);
    setError(null);
    try {
      const { uri } = await camera.current.takePictureAsync({ quality: 0.9 });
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

  // У фронтальной камеры на Android вспышки обычно нет, а iPhone подсвечивает лицо экраном.
  const hasFlash = facing === 'back' || Platform.OS === 'ios';

  return (
    <Modal
      visible
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      // Кнопка «Назад» на Android: с превью возвращает к съёмке, с камеры — в альбом.
      onRequestClose={photoUri ? retake : onClose}>
      <View style={styles.screen}>
        {photoUri ? (
          <PhotoPreview uri={photoUri} onRetake={retake} onUpload={upload} />
        ) : (
          <>
            <CameraView
              ref={camera}
              style={StyleSheet.absoluteFill}
              facing={facing}
              flash={hasFlash ? flash : 'off'}
              // Селфи сохраняем таким, каким человек видит себя на экране.
              mirror={facing === 'front'}
              // Если телефон держат боком, фото получится горизонтальным.
              responsiveOrientationWhenOrientationLocked
              onCameraReady={() => setIsReady(true)}
              onMountError={({ message }) => {
                console.warn('camera:', message);
                setError("Couldn't start the camera. Close it and try again.");
              }}
            />
            <View style={[styles.top, { top: insets.top + Spacing.two }]}>
              <IconButton
                icon={{ ios: 'xmark', android: 'close', web: 'close' }}
                label="Close camera"
                onPress={onClose}
              />
              {hasFlash && (
                <IconButton
                  icon={FLASH[flash].icon}
                  label={FLASH[flash].label}
                  onPress={() => setFlash(FLASH[flash].next)}
                />
              )}
            </View>
            <View style={[styles.bottom, { bottom: insets.bottom + Spacing.four }]}>
              {error && (
                <ThemedText accessibilityRole="alert" style={styles.error}>
                  {error}
                </ThemedText>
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
                    onPress={() => setFacing(facing === 'back' ? 'front' : 'back')}
                    disabled={isCapturing}
                  />
                </View>
              </View>
            </View>
          </>
        )}
      </View>
    </Modal>
  );
}

const SHUTTER_SIZE = 80;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  top: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    gap: Spacing.three,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  side: {
    width: 48,
  },
  shutter: {
    width: SHUTTER_SIZE,
    height: SHUTTER_SIZE,
    borderRadius: SHUTTER_SIZE / 2,
    borderWidth: 4,
    borderColor: '#ffffff',
    padding: 5,
  },
  shutterInside: {
    flex: 1,
    borderRadius: SHUTTER_SIZE / 2,
    backgroundColor: '#ffffff',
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
    borderRadius: Spacing.three,
    overflow: 'hidden',
    textAlign: 'center',
    color: '#ffffff',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
});

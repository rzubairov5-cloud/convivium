import { Camera } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useState } from 'react';

import { withoutAppSwitcherBlur } from '@/lib/screen-protection';

export type PhotoSource = 'camera' | 'library';

/** Открывает нашу камеру или системную галерею. Фото из галереи отдаёт в onPicked. */
export function usePhotoPicker(onPicked: (uris: string[]) => void) {
  const [error, setError] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const closeCamera = useCallback(() => setIsCameraOpen(false), []);

  async function openCamera() {
    const permission = await withoutAppSwitcherBlur(() => Camera.requestCameraPermissionsAsync());
    if (permission.granted) setIsCameraOpen(true);
    else setError('Camera access is off. Turn it on in Settings.');
  }

  async function openLibrary() {
    const result = await withoutAppSwitcherBlur(() =>
      ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 10,
        orderedSelection: true,
      })
    );
    if (!result.canceled) onPicked(result.assets.map((asset) => asset.uri));
  }

  async function pick(source: PhotoSource) {
    setError(null);
    try {
      if (source === 'camera') await openCamera();
      else await openLibrary();
    } catch (e) {
      console.warn('pick:', e);
      setError(source === 'camera' ? "Couldn't open the camera." : "Couldn't open your photos.");
    }
  }

  return { error, pick, clearError: () => setError(null), isCameraOpen, closeCamera };
}

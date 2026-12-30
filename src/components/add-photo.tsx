import * as ImagePicker from 'expo-image-picker';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FailedPhotos } from '@/components/failed-photos';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { PhotoUploads } from '@/hooks/use-photo-uploads';

type AddPhotoProps = {
  uploads: PhotoUploads;
  /** Показывается под кнопкой, только пока фото не выбирают и не загружают. */
  children?: ReactNode;
};

export function AddPhoto({ uploads, children }: AddPhotoProps) {
  const [isChoosing, setIsChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(source: 'camera' | 'library') {
    setError(null);
    try {
      if (source === 'camera') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('Camera access is off. Turn it on in Settings.');
          return;
        }
      }
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'] })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images'],
              allowsMultipleSelection: true,
              selectionLimit: 10,
              orderedSelection: true,
            });
      if (result.canceled) return;
      setIsChoosing(false);
      uploads.add(result.assets.map((asset) => asset.uri));
    } catch (e) {
      console.warn('pick:', e);
      setError(source === 'camera' ? "Couldn't open the camera." : "Couldn't open your photos.");
    }
  }

  const { progress, failed } = uploads;

  return (
    <View style={styles.container}>
      {error && (
        <ThemedText accessibilityRole="alert" style={styles.error}>
          {error}
        </ThemedText>
      )}
      {!progress && failed.length > 0 && (
        <FailedPhotos photos={failed} onRetry={uploads.retry} />
      )}
      {progress ? (
        <>
          <ThemedText
            accessibilityLiveRegion="polite"
            themeColor="textSecondary"
            style={styles.centered}>
            {progress.total === 1
              ? 'Uploading…'
              : `Uploading ${progress.current} of ${progress.total}…`}
          </ThemedText>
          <Button title="Add Photo" onPress={() => {}} loading />
        </>
      ) : isChoosing ? (
        <>
          <Button title="Take Photo" onPress={() => pick('camera')} />
          <Button title="Choose from Library" onPress={() => pick('library')} />
          <Button variant="secondary" title="Cancel" onPress={() => setIsChoosing(false)} />
        </>
      ) : (
        <>
          <Button
            title="Add Photo"
            onPress={() => {
              setError(null);
              setIsChoosing(true);
            }}
          />
          {children}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: Spacing.two,
  },
  centered: {
    textAlign: 'center',
  },
  error: {
    color: '#D93025',
    textAlign: 'center',
  },
});

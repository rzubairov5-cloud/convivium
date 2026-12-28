import * as ImagePicker from 'expo-image-picker';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { Album } from '@/lib/albums';
import { uploadPhoto, type Photo } from '@/lib/photos';

type AddPhotoProps = {
  album: Album;
  onUploaded: (photo: Photo) => void;
  /** Показывается под кнопкой, только пока фото не выбирают и не загружают. */
  children?: ReactNode;
};

export function AddPhoto({ album, onUploaded, children }: AddPhotoProps) {
  const [isChoosing, setIsChoosing] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(uris: string[]) {
    let failed = 0;
    // По одному, чтобы не занять всю память телефона большими фото.
    for (const [index, uri] of uris.entries()) {
      setProgress(
        uris.length === 1 ? 'Uploading…' : `Uploading ${index + 1} of ${uris.length}…`
      );
      try {
        onUploaded(await uploadPhoto(album, uri));
      } catch (e) {
        console.warn('uploadPhoto:', e);
        failed += 1;
      }
    }
    setProgress(null);
    if (failed > 0) {
      setError(
        uris.length === 1
          ? "Couldn't upload the photo. Please try again."
          : `Couldn't upload ${failed} of ${uris.length} photos. Please try again.`
      );
    }
  }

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
      await upload(result.assets.map((asset) => asset.uri));
    } catch (e) {
      console.warn('pick:', e);
      setError(source === 'camera' ? "Couldn't open the camera." : "Couldn't open your photos.");
    }
  }

  return (
    <View style={styles.container}>
      {error && (
        <ThemedText accessibilityRole="alert" style={styles.error}>
          {error}
        </ThemedText>
      )}
      {progress ? (
        <>
          <ThemedText themeColor="textSecondary" style={styles.centered}>
            {progress}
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

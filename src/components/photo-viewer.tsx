import { Image } from 'expo-image';
import { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { Photo } from '@/lib/photos';
import { savePhoto } from '@/lib/save-photo';

type PhotoViewerProps = {
  photo: Photo;
  isPrivate: boolean;
  onClose: () => void;
};

/** Одно фото на весь экран. */
export function PhotoViewer({ photo, isPrivate, onClose }: PhotoViewerProps) {
  const insets = useSafeAreaInsets();
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setSaveState('saving');
    setError(null);
    try {
      const isSaved = await savePhoto(photo);
      setSaveState(isSaved ? 'saved' : 'idle');
      if (!isSaved) setError('Photos access is off. Turn it on in Settings.');
    } catch (e) {
      console.warn('savePhoto:', e);
      setSaveState('idle');
      setError("Couldn't save the photo. Please try again.");
    }
  }

  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View
        style={[
          styles.screen,
          { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.three },
        ]}>
        <Image
          source={{ uri: photo.url, cacheKey: photo.storage_path }}
          cachePolicy={isPrivate ? 'memory' : 'disk'}
          contentFit="contain"
          accessibilityLabel="Photo"
          style={styles.photo}
        />
        <View style={styles.actions}>
          {error && (
            <ThemedText accessibilityRole="alert" style={styles.error}>
              {error}
            </ThemedText>
          )}
          {/* Из приватного альбома сохранять фото нельзя. */}
          {!isPrivate && (
            <Button
              title={saveState === 'saved' ? 'Saved' : 'Save to Photos'}
              onPress={handleSave}
              loading={saveState === 'saving'}
              disabled={saveState === 'saved'}
            />
          )}
          <Button variant="secondary" title="Close" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    // Фото всегда на чёрном, даже в светлой теме.
    backgroundColor: '#000000',
  },
  photo: {
    flex: 1,
  },
  actions: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  error: {
    color: '#FF6B60',
    textAlign: 'center',
  },
});

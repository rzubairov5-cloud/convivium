import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { PendingPhoto } from '@/hooks/use-photo-uploads';

const SIZE = 80;

type FailedPhotosProps = {
  photos: PendingPhoto[];
  onRetry: (photos: PendingPhoto[]) => void;
};

/** Фото, которые не загрузились. У каждого своя кнопка Retry. */
export function FailedPhotos({ photos, onRetry }: FailedPhotosProps) {
  return (
    <View style={styles.container}>
      <ThemedText accessibilityRole="alert" style={styles.error}>
        {photos.length === 1
          ? "1 photo didn't upload."
          : `${photos.length} photos didn't upload.`}
      </ThemedText>
      <ScrollView horizontal contentContainerStyle={styles.list}>
        {photos.map((photo, index) => (
          <Pressable
            key={photo.name}
            accessibilityRole="button"
            accessibilityLabel={`Retry photo ${index + 1}`}
            onPress={() => onRetry([photo])}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
            <Image
              source={{ uri: photo.uri }}
              cachePolicy="memory"
              contentFit="cover"
              style={styles.image}
            />
            <View style={styles.label}>
              <ThemedText style={styles.retry}>Retry</ThemedText>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {photos.length > 1 && (
        <Button variant="secondary" title="Retry All" onPress={() => onRetry(photos)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.two,
  },
  error: {
    color: '#D93025',
    textAlign: 'center',
  },
  list: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: Spacing.two,
  },
  item: {
    width: SIZE,
    height: SIZE,
    borderRadius: Spacing.two,
    overflow: 'hidden',
  },
  image: {
    width: SIZE,
    height: SIZE,
  },
  label: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    backgroundColor: '#1F6FEB',
  },
  retry: {
    color: '#ffffff',
    fontSize: 14,
    lineHeight: 24,
    fontWeight: 600,
  },
  pressed: {
    opacity: 0.7,
  },
});

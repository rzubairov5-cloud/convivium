import { Image } from 'expo-image';
import { useImperativeHandle, type Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Colors, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useThumbnailRefs, type Thumbnails } from '@/hooks/use-thumbnail-refs';
import { rememberRatio } from '@/lib/photo-ratio';
import type { Photo } from '@/lib/photos';

const COLUMNS = 3;
const GAP = Spacing.half;

type MyPhotosProps = {
  /** Через него просмотр узнаёт, где миниатюра. */
  ref?: Ref<Thumbnails>;
  /** Фото, которое сейчас открыто в просмотре: его место в сетке пустое. */
  hiddenPhotoId: string | null;
  /** null, пока фото загружаются. */
  photos: Photo[] | null;
  error: string | null;
  onPressPhoto: (photo: Photo) => void;
};

/** Последние фото человека из всех обычных альбомов. */
export function MyPhotos({ ref, hiddenPhotoId, photos, error, onPressPhoto }: MyPhotosProps) {
  const { width } = useWindowDimensions();
  const size =
    (Math.min(width, MaxContentWidth) - Spacing.screen * 2 - GAP * (COLUMNS - 1)) / COLUMNS;

  const { setView, measure } = useThumbnailRefs();
  // Здесь всего три ряда, прокручивать к ним незачем.
  useImperativeHandle(ref, () => ({ measure, reveal: () => {} }), [measure]);

  return (
    <View style={styles.section}>
      <ThemedText type="heading" accessibilityRole="header">
        My photos
      </ThemedText>
      {photos && photos.length > 0 ? (
        <View style={styles.grid}>
          {photos.map((photo) => (
            <Pressable
              key={photo.id}
              ref={(view) => setView(photo.id, view)}
              accessibilityRole="imagebutton"
              accessibilityLabel="Open photo"
              onPress={() => onPressPhoto(photo)}
              style={({ pressed }) => [
                pressed && styles.pressed,
                photo.id === hiddenPhotoId && styles.hidden,
              ]}>
              <Image
                // Временная ссылка меняется, а файл тот же: cacheKey не даёт качать его повторно.
                source={{ uri: photo.url, cacheKey: photo.storage_path }}
                onLoad={({ source }) => rememberRatio(photo.storage_path, source)}
                contentFit="cover"
                transition={150}
                style={{ width: size, height: size, backgroundColor: Colors.card }}
              />
            </Pressable>
          ))}
        </View>
      ) : photos === null && !error ? (
        <ActivityIndicator color={Colors.accent} />
      ) : !error ? (
        <ThemedText themeColor="textSecondary">
          Photos you add to non-private albums will show up here.
        </ThemedText>
      ) : null}
      {error && (
        <ThemedText accessibilityRole="alert" type="small" themeColor="danger">
          {error}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.three,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    borderRadius: Radius.medium,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.7,
  },
  hidden: {
    opacity: 0,
  },
});

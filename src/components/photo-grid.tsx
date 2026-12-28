import { Image } from 'expo-image';
import type { ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { Photo } from '@/lib/photos';

const GAP = 2;

type PhotoGridProps = {
  photos: Photo[];
  isPrivate: boolean;
  onPressPhoto: (photo: Photo) => void;
  empty: ReactElement;
};

export function PhotoGrid({ photos, isPrivate, onPressPhoto, empty }: PhotoGridProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  // На телефоне 3 фото в ряд, на широком экране больше.
  const columns = Math.max(3, Math.floor(width / 180));
  const size = (width - GAP * (columns - 1)) / columns;

  return (
    <FlatList
      // Число колонок нельзя менять на лету, поэтому при повороте список создаётся заново.
      key={columns}
      data={photos}
      numColumns={columns}
      keyExtractor={(photo) => photo.id}
      style={styles.list}
      contentContainerStyle={photos.length === 0 ? styles.empty : styles.content}
      columnWrapperStyle={styles.row}
      ListEmptyComponent={empty}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="imagebutton"
          accessibilityLabel="Open photo"
          onPress={() => onPressPhoto(item)}
          style={({ pressed }) => pressed && styles.pressed}>
          <Image
            // Временная ссылка меняется, а файл тот же: cacheKey не даёт качать его повторно.
            source={{ uri: item.url, cacheKey: item.storage_path }}
            // Приватные фото держим только в памяти и не записываем на диск телефона.
            cachePolicy={isPrivate ? 'memory' : 'disk'}
            recyclingKey={item.id}
            contentFit="cover"
            transition={150}
            style={{ width: size, height: size, backgroundColor: theme.backgroundElement }}
          />
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  content: {
    gap: GAP,
  },
  row: {
    gap: GAP,
  },
  empty: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  pressed: {
    opacity: 0.7,
  },
});

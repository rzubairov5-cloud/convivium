import { Image } from 'expo-image';
import { useEffect, useRef, type ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions } from 'react-native';

import { UploadOverlay } from '@/components/upload-overlay';
import { Spacing } from '@/constants/theme';
import type { Upload } from '@/hooks/use-photo-uploads';
import { useTheme } from '@/hooks/use-theme';
import { buildTiles, type Tile } from '@/lib/grid-tiles';
import type { Photo } from '@/lib/photos';

const GAP = 2;

type PhotoGridProps = {
  photos: Photo[];
  /** Фото, которые загружаются или не загрузились. Показываются в начале сетки. */
  uploads: Upload[];
  isPrivate: boolean;
  onPressPhoto: (photo: Photo) => void;
  onRetry: (upload: Upload) => void;
  empty: ReactElement;
};

export function PhotoGrid({
  photos,
  uploads,
  isPrivate,
  onPressPhoto,
  onRetry,
  empty,
}: PhotoGridProps) {
  const { width } = useWindowDimensions();
  // На телефоне 3 фото в ряд, на широком экране больше.
  const columns = Math.max(3, Math.floor(width / 180));
  const size = (width - GAP * (columns - 1)) / columns;
  const tiles = buildTiles(photos, uploads);

  // Выбрали новые фото: прокручиваем к началу, чтобы их было видно.
  const list = useRef<FlatList<Tile<Upload>>>(null);
  const newestUpload = uploads.at(-1)?.name;
  useEffect(() => {
    if (newestUpload) list.current?.scrollToOffset({ offset: 0, animated: true });
  }, [newestUpload]);

  return (
    <FlatList
      ref={list}
      // Число колонок нельзя менять на лету, поэтому при повороте список создаётся заново.
      key={columns}
      data={tiles}
      numColumns={columns}
      keyExtractor={(tile) => tile.key}
      style={styles.list}
      contentContainerStyle={tiles.length === 0 ? styles.empty : styles.content}
      columnWrapperStyle={styles.row}
      ListEmptyComponent={empty}
      renderItem={({ item }) => (
        <GridTile
          tile={item}
          size={size}
          isPrivate={isPrivate}
          onPressPhoto={onPressPhoto}
          onRetry={onRetry}
        />
      )}
    />
  );
}

type GridTileProps = Pick<PhotoGridProps, 'isPrivate' | 'onPressPhoto' | 'onRetry'> & {
  tile: Tile<Upload>;
  size: number;
};

function GridTile({ tile, size, isPrivate, onPressPhoto, onRetry }: GridTileProps) {
  const theme = useTheme();
  const { key, photo, upload } = tile;
  const isFailed = upload?.status === 'failed';
  // Пока фото загружается, показываем копию с телефона. Потом её сменяет фото из альбома.
  const isLocal = upload !== undefined && (upload.status !== 'done' || !photo);

  function handlePress() {
    if (isFailed) onRetry(upload);
    else if (photo && !isLocal) onPressPhoto(photo);
  }

  return (
    <Pressable
      accessibilityRole={isLocal && !isFailed ? 'progressbar' : 'imagebutton'}
      accessibilityLabel={
        isFailed ? 'Upload failed. Retry' : isLocal ? 'Uploading photo' : 'Open photo'
      }
      accessibilityValue={
        isLocal && !isFailed ? { min: 0, max: 100, now: upload.percent } : undefined
      }
      disabled={isLocal && !isFailed}
      onPress={handlePress}
      style={({ pressed }) => pressed && styles.pressed}>
      <Image
        source={
          isLocal
            ? { uri: upload.uri }
            : // Временная ссылка меняется, а файл тот же: cacheKey не даёт качать его повторно.
              { uri: photo?.url, cacheKey: photo?.storage_path }
        }
        // Приватные фото и копии с телефона держим только в памяти и не записываем на диск.
        cachePolicy={isPrivate || isLocal ? 'memory' : 'disk'}
        recyclingKey={key}
        contentFit="cover"
        transition={150}
        style={{ width: size, height: size, backgroundColor: theme.backgroundElement }}
      />
      {upload && <UploadOverlay upload={upload} />}
    </Pressable>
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

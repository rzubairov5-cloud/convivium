import { Image } from 'expo-image';
import {
  useEffect,
  useImperativeHandle,
  useRef,
  type ComponentRef,
  type ReactElement,
  type Ref,
} from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, type View } from 'react-native';

import { SelectionMark } from '@/components/selection-mark';
import { UploadOverlay } from '@/components/upload-overlay';
import { Colors, Spacing } from '@/constants/theme';
import type { Upload } from '@/hooks/use-photo-uploads';
import { useThumbnailRefs, type Thumbnails } from '@/hooks/use-thumbnail-refs';
import { buildTiles, type Tile } from '@/lib/grid-tiles';
import { rememberRatio } from '@/lib/photo-ratio';
import type { Photo } from '@/lib/photos';

const GAP = 2;
/** Чуть быстрее обычного долгого нажатия. */
const LONG_PRESS_MS = 350;

type PhotoGridProps = {
  /** Через него просмотр узнаёт, где миниатюра. */
  ref?: Ref<Thumbnails>;
  /** Фото, которое сейчас открыто в просмотре: его место в сетке пустое. */
  hiddenPhotoId: string | null;
  photos: Photo[];
  /** Фото, которые загружаются или не загрузились. Показываются в начале сетки. */
  uploads: Upload[];
  isPrivate: boolean;
  onPressPhoto: (photo: Photo) => void;
  onPressFailed: (upload: Upload) => void;
  /** Отмеченные фото. null, если режим выбора выключен. */
  selectedIds: ReadonlySet<string> | null;
  /** Срабатывает и в режиме выбора: тогда ведёт себя как тап. */
  onLongPressPhoto?: (photo: Photo) => void;
  empty: ReactElement;
};

export function PhotoGrid({
  ref,
  hiddenPhotoId,
  photos,
  uploads,
  isPrivate,
  onPressPhoto,
  onPressFailed,
  selectedIds,
  onLongPressPhoto,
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

  const { setView, measure } = useThumbnailRefs();
  const rowHeight = size + GAP;
  /** Какая часть сетки видна: сколько прокручено и высота окошка. */
  const visible = useRef({ top: 0, height: 0 });
  useImperativeHandle(
    ref,
    () => ({
      measure,
      reveal: (photoId) => {
        const index = tiles.findIndex(({ photo }) => photo?.id === photoId);
        if (index < 0) return;
        const { top, height } = visible.current;
        const rowTop = Math.floor(index / columns) * rowHeight;
        const offset = Math.max(Math.min(top, rowTop), rowTop + rowHeight - height);
        if (offset !== top) list.current?.scrollToOffset({ offset, animated: false });
      },
    }),
    [measure, tiles, columns, rowHeight]
  );

  return (
    <FlatList
      ref={list}
      // Высоту строк знаем заранее, поэтому можно прокрутить и к ещё не показанным.
      getItemLayout={(_, index) => ({ length: rowHeight, offset: rowHeight * index, index })}
      onLayout={({ nativeEvent }) => {
        visible.current.height = nativeEvent.layout.height;
      }}
      onScroll={({ nativeEvent }) => {
        visible.current.top = nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      // Число колонок нельзя менять на лету, поэтому при повороте список создаётся заново.
      key={columns}
      data={tiles}
      numColumns={columns}
      keyExtractor={(tile) => tile.key}
      style={styles.list}
      contentContainerStyle={tiles.length === 0 ? styles.empty : undefined}
      columnWrapperStyle={styles.row}
      ListEmptyComponent={empty}
      renderItem={({ item }) => (
        <GridTile
          tile={item}
          setView={setView}
          isHidden={item.photo !== undefined && item.photo.id === hiddenPhotoId}
          size={size}
          isPrivate={isPrivate}
          onPressPhoto={onPressPhoto}
          onPressFailed={onPressFailed}
          onLongPressPhoto={onLongPressPhoto}
          isSelecting={selectedIds !== null}
          isSelected={item.photo !== undefined && selectedIds?.has(item.photo.id) === true}
        />
      )}
    />
  );
}

type GridTileProps = Pick<
  PhotoGridProps,
  'isPrivate' | 'onPressPhoto' | 'onPressFailed' | 'onLongPressPhoto'
> & {
  tile: Tile<Upload>;
  setView: (photoId: string, view: ComponentRef<typeof View> | null) => void;
  isHidden: boolean;
  size: number;
  isSelecting: boolean;
  isSelected: boolean;
};

function GridTile({
  tile,
  setView,
  isHidden,
  size,
  isPrivate,
  onPressPhoto,
  onPressFailed,
  onLongPressPhoto,
  isSelecting,
  isSelected,
}: GridTileProps) {
  const { key, photo, upload } = tile;
  const isFailed = upload?.status === 'failed';
  // Пока фото загружается, показываем копию с телефона. Потом её сменяет фото из альбома.
  const isLocal = upload !== undefined && (upload.status !== 'done' || !photo);

  // Выбирать можно только фото, которые уже в альбоме.
  const isSelectable = photo !== undefined && !isLocal;

  function handlePress() {
    if (isFailed) onPressFailed(upload);
    else if (photo && !isLocal) onPressPhoto(photo);
  }

  return (
    <Pressable
      ref={(view) => {
        if (photo) setView(photo.id, view);
      }}
      accessibilityRole={
        isLocal && !isFailed
          ? 'progressbar'
          : isSelecting && isSelectable
            ? 'checkbox'
            : 'imagebutton'
      }
      accessibilityLabel={
        isFailed ? 'Upload failed. Show options' : isLocal ? 'Uploading photo' : isSelecting ? 'Photo' : 'Open photo'
      }
      aria-checked={isSelecting && isSelectable ? isSelected : undefined}
      accessibilityValue={
        isLocal && !isFailed ? { min: 0, max: 100, now: upload.percent } : undefined
      }
      // Незагруженные фото во время выбора не нажимаются.
      disabled={isLocal && (!isFailed || isSelecting)}
      onPress={handlePress}
      delayLongPress={LONG_PRESS_MS}
      // Не убираем и в режиме выбора: пока обработчик есть, отпускание после долгого нажатия
      // не считается тапом. Иначе оно сразу снимало бы отметку, которую только что поставили.
      onLongPress={isSelectable && onLongPressPhoto ? () => onLongPressPhoto(photo) : undefined}
      style={({ pressed }) => [pressed && styles.pressed, isHidden && styles.hidden]}>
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
        onLoad={({ source }) => {
          if (photo) rememberRatio(photo.storage_path, source);
        }}
        contentFit="cover"
        transition={150}
        style={{ width: size, height: size, backgroundColor: Colors.card }}
      />
      {upload && <UploadOverlay upload={upload} />}
      {isSelectable && <SelectionMark isShown={isSelecting} isSelected={isSelected} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  row: {
    gap: GAP,
    // Вместе с size это высота строки: по ней считается прокрутка.
    marginBottom: GAP,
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
  hidden: {
    opacity: 0,
  },
});

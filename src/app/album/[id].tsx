import { router, Stack, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddPhoto } from '@/components/add-photo';
import { AddPhotoDim } from '@/components/add-photo-menu';
import { AlbumHeader } from '@/components/album-header';
import { Button } from '@/components/button';
import { CameraScreen } from '@/components/camera-screen';
import { DeleteAlbum } from '@/components/delete-album';
import { DeletePhotosSheet } from '@/components/delete-photos-sheet';
import { FailedBar } from '@/components/failed-bar';
import { FailedPhotoMenu } from '@/components/failed-photo-menu';
import { InviteSheet } from '@/components/invite-sheet';
import { PhotoGrid } from '@/components/photo-grid';
import { PhotoViewer } from '@/components/photo-viewer';
import { SelectionBar } from '@/components/selection-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BorderWidth, Colors, Spacing } from '@/constants/theme';
import { useAddPhotoMenu } from '@/hooks/use-add-photo-menu';
import { useAlbumPhotos } from '@/hooks/use-album-photos';
import { useLeaveWarning } from '@/hooks/use-leave-warning';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { usePhotoSelection } from '@/hooks/use-photo-selection';
import { usePhotoUploads } from '@/hooks/use-photo-uploads';
import { useScreenProtection } from '@/hooks/use-screen-protection';
import type { Thumbnails } from '@/hooks/use-thumbnail-refs';
import { getAlbum, type Album } from '@/lib/albums';
import { findFailed } from '@/lib/grid-tiles';
import { rememberLastAlbum } from '@/lib/last-album';
import { forgetAlbumUploads } from '@/lib/pending-uploads';
import type { Photo } from '@/lib/photos';
import { getUserId } from '@/lib/session';

/** За сколько появляются кнопки внизу, когда включается и выключается режим выбора. */
const FOOTER_FADE_MS = 200;

export default function AlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [album, setAlbum] = useState<Album | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [isInviting, setIsInviting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    Promise.all([getAlbum(id), getUserId()])
      .then(([result, currentUserId]) => {
        if (!isActive) return;
        setUserId(currentUserId);
        setAlbum(result);
        if (result) rememberLastAlbum(result.id);
        setMessage(result ? null : "This album doesn't exist or you don't have access.");
      })
      .catch((e: Error) => {
        if (isActive) setMessage(e.message);
      });
    return () => {
      isActive = false;
    };
  }, [id]);

  return (
    <ThemedView style={styles.screen}>
      {/* Когда альбом открылся, шапку показывает AlbumHeader. */}
      {!album && <Stack.Screen options={{ title: 'Album' }} />}
      {album && isInviting && <InviteSheet album={album} onClose={() => setIsInviting(false)} />}
      {album ? (
        <ProtectedFeed
          key={album.id}
          album={album}
          userId={userId}
          onInvite={() => setIsInviting(true)}
        />
      ) : (
        <View style={styles.centered}>
          {message ? (
            <ThemedText themeColor="textSecondary" style={styles.message}>
              {message}
            </ThemedText>
          ) : (
            <ActivityIndicator color={Colors.accent} />
          )}
        </View>
      )}
    </ThemedView>
  );
}

type FeedProps = { album: Album; userId: string | null; onInvite: () => void };

/** Показывает альбом. Приватный — только после того, как включился запрет скриншотов. */
function ProtectedFeed({ album, userId, onInvite }: FeedProps) {
  const protection = useScreenProtection(album.is_private);

  if (protection === 'ready') {
    return <AlbumFeed album={album} userId={userId} onInvite={onInvite} />;
  }
  return (
    <View style={styles.centered}>
      <AlbumHeader title={album.title} onInvite={onInvite} />
      {protection === 'pending' ? (
        <ActivityIndicator color={Colors.accent} />
      ) : (
        <ThemedText themeColor="textSecondary" style={styles.message}>
          {protection === 'unsupported'
            ? 'Private albums open only in the mobile app.'
            : "Couldn't turn on screen protection. Please close the album and open it again."}
        </ThemedText>
      )}
    </View>
  );
}

function AlbumFeed({ album, userId, onInvite }: FeedProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { photos, isLoading, error, addPhoto, removePhoto } = useAlbumPhotos(album);
  const uploads = usePhotoUploads(album, addPhoto);
  const isUploading = uploads.progress !== null;
  useLeaveWarning(isUploading, uploads.cancel);
  const picker = usePhotoPicker(uploads.add);
  const menu = useAddPhotoMenu();
  const [openPhotoId, setOpenPhotoId] = useState<string | null>(null);
  // Неудачное фото, для которого открыто меню. Если оно тем временем загрузилось, меню закроется.
  const [failedName, setFailedName] = useState<string | null>(null);
  const allFailed = findFailed(photos, uploads.uploads);
  const failed = allFailed.find(({ name }) => name === failedName);
  const [isDeleting, setIsDeleting] = useState(false);
  // Те же правила проверяет и сама база.
  const isCreator = userId !== null && album.created_by === userId;
  const canDelete = (photo: Photo) =>
    isCreator || (userId !== null && photo.uploaded_by === userId);
  const selection = usePhotoSelection({ photos, canDelete, onDeleted: removePhoto });
  const thumbnails = useRef<Thumbnails>(null);
  const [hiddenPhotoId, setHiddenPhotoId] = useState<string | null>(null);
  const closeViewer = useCallback(() => {
    setOpenPhotoId(null);
    setHiddenPhotoId(null);
  }, []);

  // Просмотр и камера лежат поверх всех экранов. Если по ссылке открылся другой экран, защита
  // от скриншотов снимается, поэтому закрываем их вместе с альбомом.
  const { closeCamera } = picker;
  const { cancel: cancelSelection } = selection;
  useFocusEffect(
    useCallback(
      () => () => {
        closeViewer();
        closeCamera();
        setFailedName(null);
        cancelSelection();
      },
      [closeViewer, closeCamera, cancelSelection]
    )
  );

  return (
    <View style={styles.screen}>
      <AlbumHeader
        title={album.title}
        onInvite={onInvite}
        selection={
          selection.isActive ? { count: selection.count, onCancel: selection.cancel } : null
        }
      />
      <PhotoGrid
        ref={thumbnails}
        hiddenPhotoId={hiddenPhotoId}
        photos={photos}
        uploads={uploads.uploads}
        onPressFailed={(upload) => setFailedName(upload.name)}
        isPrivate={album.is_private}
        onPressPhoto={(photo) =>
          selection.isActive ? selection.toggle(photo) : setOpenPhotoId(photo.id)
        }
        selectedIds={selection.ids}
        // Пока удаляют весь альбом, выбирать фото незачем.
        onLongPressPhoto={
          isDeleting ? undefined : selection.isActive ? selection.toggle : selection.start
        }
        empty={
          isLoading ? (
            <ActivityIndicator color={Colors.accent} />
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.message}>
              {error ?? 'No photos yet. Add the first one!'}
            </ThemedText>
          )
        }
      />
      <AddPhotoDim menu={menu} />
      <ThemedView
        type="card"
        style={[styles.footer, { paddingBottom: insets.bottom + Spacing.three }]}>
        {selection.isActive ? (
          <Animated.View key="selection" entering={FadeIn.duration(FOOTER_FADE_MS)}>
            <SelectionBar selection={selection} canSave={!album.is_private} />
          </Animated.View>
        ) : isDeleting ? (
          <DeleteAlbum
            album={album}
            onCancel={() => setIsDeleting(false)}
            onDeleted={() => {
              forgetAlbumUploads(album.id);
              // Пока шло удаление, человек мог сам уйти на другой экран.
              if (navigation.isFocused()) router.dismissTo('/');
            }}
          />
        ) : (
          <Animated.View key="add" entering={FadeIn.duration(FOOTER_FADE_MS)}>
            <AddPhoto
              menu={menu}
              progress={uploads.progress}
              error={picker.error}
              notice={selection.notice?.text}
              onOpenMenu={picker.clearError}
              onPick={picker.pick}
              failedBar={
                allFailed.length > 0 && (
                  <FailedBar
                    count={allFailed.length}
                    onRetryAll={() => uploads.retry(allFailed)}
                    onRemoveAll={() => uploads.remove(allFailed)}
                  />
                )
              }>
              {isCreator && (
                <Button
                  variant="secondary"
                  title="Delete Album"
                  onPress={() => setIsDeleting(true)}
                  // Нельзя удалить альбом, в который ещё идёт загрузка.
                  disabled={isUploading}
                />
              )}
            </AddPhoto>
          </Animated.View>
        )}
      </ThemedView>
      {failed && (
        <FailedPhotoMenu
          onRetry={() => {
            setFailedName(null);
            uploads.retry([failed]);
          }}
          onRemove={() => {
            setFailedName(null);
            uploads.remove([failed]);
          }}
          onClose={() => setFailedName(null)}
        />
      )}
      <DeletePhotosSheet
        isModal
        isOpen={selection.isConfirming}
        isDeleting={selection.isDeleting}
        count={selection.deletion?.targets.length ?? 0}
        keptCount={selection.deletion?.keptCount}
        onDelete={selection.confirmDelete}
        onClose={selection.closeConfirm}
      />
      {picker.isCameraOpen && (
        <CameraScreen onUpload={(uri) => uploads.add([uri])} onClose={closeCamera} />
      )}
      {openPhotoId !== null && (
        <PhotoViewer
          photos={photos}
          initialPhotoId={openPhotoId}
          thumbnails={thumbnails}
          onShowPhoto={setHiddenPhotoId}
          isPrivate={album.is_private}
          canDelete={canDelete}
          onDeleted={removePhoto}
          onClose={closeViewer}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  message: {
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    borderTopWidth: BorderWidth,
    borderTopColor: Colors.border,
  },
});

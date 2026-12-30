import { router, Stack, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddPhoto } from '@/components/add-photo';
import { AddPhotoDim } from '@/components/add-photo-menu';
import { Button } from '@/components/button';
import { CameraScreen } from '@/components/camera-screen';
import { DeleteAlbum } from '@/components/delete-album';
import { InviteSheet } from '@/components/invite-sheet';
import { PhotoGrid } from '@/components/photo-grid';
import { PhotoViewer } from '@/components/photo-viewer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAddPhotoMenu } from '@/hooks/use-add-photo-menu';
import { useAlbumPhotos } from '@/hooks/use-album-photos';
import { useLeaveWarning } from '@/hooks/use-leave-warning';
import { usePhotoPicker } from '@/hooks/use-photo-picker';
import { usePhotoUploads } from '@/hooks/use-photo-uploads';
import { useScreenProtection } from '@/hooks/use-screen-protection';
import { getAlbum, type Album } from '@/lib/albums';
import { getUserId } from '@/lib/session';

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
      <Stack.Screen
        options={{
          title: album?.title ?? 'Album',
          headerRight: album
            ? () => (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={Spacing.two}
                  onPress={() => setIsInviting(true)}
                  style={({ pressed }) => [styles.invite, pressed && styles.pressed]}>
                  <ThemedText style={styles.inviteText}>Invite</ThemedText>
                </Pressable>
              )
            : undefined,
        }}
      />
      {album && isInviting && <InviteSheet album={album} onClose={() => setIsInviting(false)} />}
      {album ? (
        <ProtectedFeed key={album.id} album={album} userId={userId} />
      ) : (
        <View style={styles.centered}>
          {message ? (
            <ThemedText themeColor="textSecondary" style={styles.message}>
              {message}
            </ThemedText>
          ) : (
            <ActivityIndicator />
          )}
        </View>
      )}
    </ThemedView>
  );
}

type FeedProps = { album: Album; userId: string | null };

/** Показывает альбом. Приватный — только после того, как включился запрет скриншотов. */
function ProtectedFeed({ album, userId }: FeedProps) {
  const protection = useScreenProtection(album.is_private);

  if (protection === 'ready') return <AlbumFeed album={album} userId={userId} />;
  return (
    <View style={styles.centered}>
      {protection === 'pending' ? (
        <ActivityIndicator />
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

function AlbumFeed({ album, userId }: FeedProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { photos, isLoading, error, addPhoto, removePhoto } = useAlbumPhotos(album);
  const uploads = usePhotoUploads(album, addPhoto);
  const isUploading = uploads.progress !== null;
  useLeaveWarning(isUploading, uploads.cancel);
  const picker = usePhotoPicker(uploads.add);
  const menu = useAddPhotoMenu();
  const [openPhotoId, setOpenPhotoId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  // Те же правила проверяет и сама база.
  const isCreator = userId !== null && album.created_by === userId;
  const closeViewer = useCallback(() => setOpenPhotoId(null), []);

  // Просмотр и камера лежат поверх всех экранов. Если по ссылке открылся другой экран, защита
  // от скриншотов снимается, поэтому закрываем их вместе с альбомом.
  const { closeCamera } = picker;
  useFocusEffect(
    useCallback(
      () => () => {
        closeViewer();
        closeCamera();
      },
      [closeViewer, closeCamera]
    )
  );

  return (
    <View style={styles.screen}>
      <PhotoGrid
        photos={photos}
        uploads={uploads.uploads}
        onRetry={uploads.retry}
        isPrivate={album.is_private}
        onPressPhoto={(photo) => setOpenPhotoId(photo.id)}
        empty={
          isLoading ? (
            <ActivityIndicator />
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.message}>
              {error ?? 'No photos yet. Add the first one!'}
            </ThemedText>
          )
        }
      />
      <AddPhotoDim menu={menu} />
      <View
        pointerEvents="box-none"
        style={[styles.footer, { paddingBottom: insets.bottom + Spacing.three }]}>
        {isDeleting ? (
          <DeleteAlbum
            album={album}
            onCancel={() => setIsDeleting(false)}
            onDeleted={() => {
              // Пока шло удаление, человек мог сам уйти на другой экран.
              if (navigation.isFocused()) router.dismissTo('/');
            }}
          />
        ) : (
          <AddPhoto
            menu={menu}
            progress={uploads.progress}
            error={picker.error}
            onOpenMenu={picker.clearError}
            onPick={picker.pick}>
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
        )}
      </View>
      {picker.isCameraOpen && (
        <CameraScreen onUpload={(uri) => uploads.add([uri])} onClose={closeCamera} />
      )}
      {openPhotoId !== null && (
        <PhotoViewer
          photos={photos}
          initialPhotoId={openPhotoId}
          isPrivate={album.is_private}
          canDelete={(photo) => isCreator || (userId !== null && photo.uploaded_by === userId)}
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
  invite: {
    paddingHorizontal: Spacing.two,
  },
  inviteText: {
    fontWeight: 600,
  },
  pressed: {
    opacity: 0.7,
  },
  footer: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
  },
});

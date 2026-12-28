import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AddPhoto } from '@/components/add-photo';
import { PhotoGrid } from '@/components/photo-grid';
import { PhotoViewer } from '@/components/photo-viewer';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useAlbumPhotos } from '@/hooks/use-album-photos';
import { useScreenProtection } from '@/hooks/use-screen-protection';
import { getAlbum, type Album } from '@/lib/albums';

export default function AlbumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [album, setAlbum] = useState<Album | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    getAlbum(id)
      .then((result) => {
        if (!isActive) return;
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
      <Stack.Screen options={{ title: album?.title ?? 'Album' }} />
      {album ? (
        <ProtectedFeed key={album.id} album={album} />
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

/** Показывает альбом. Приватный — только после того, как включился запрет скриншотов. */
function ProtectedFeed({ album }: { album: Album }) {
  const protection = useScreenProtection(album.is_private);

  if (protection === 'ready') return <AlbumFeed album={album} />;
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

function AlbumFeed({ album }: { album: Album }) {
  const insets = useSafeAreaInsets();
  const { photos, isLoading, error, addPhotos } = useAlbumPhotos(album);
  const [openPhotoId, setOpenPhotoId] = useState<string | null>(null);
  const openPhoto = photos.find((photo) => photo.id === openPhotoId);

  return (
    <>
      <PhotoGrid
        photos={photos}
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
      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.three }]}>
        <AddPhoto album={album} onUploaded={(photo) => addPhotos([photo])} />
      </View>
      {openPhoto && (
        <PhotoViewer
          photo={openPhoto}
          isPrivate={album.is_private}
          onClose={() => setOpenPhotoId(null)}
        />
      )}
    </>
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
  },
});

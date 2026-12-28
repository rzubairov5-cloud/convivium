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
import { getAlbum, type Album } from '@/lib/albums';
import type { Photo } from '@/lib/photos';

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
        <AlbumFeed key={album.id} album={album} />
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

function AlbumFeed({ album }: { album: Album }) {
  const insets = useSafeAreaInsets();
  const { photos, isLoading, error, addPhotos } = useAlbumPhotos(album.id);
  const [openPhoto, setOpenPhoto] = useState<Photo | null>(null);

  return (
    <>
      <PhotoGrid
        photos={photos}
        onPressPhoto={setOpenPhoto}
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
        <AddPhoto albumId={album.id} onUploaded={(photo) => addPhotos([photo])} />
      </View>
      {openPhoto && (
        <PhotoViewer
          photo={openPhoto}
          // Сохранять фото себе можно только из обычного, неприватного альбома.
          canSave={!album.is_private}
          onClose={() => setOpenPhoto(null)}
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

import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { deleteAlbum, type Album } from '@/lib/albums';
import { vibrate } from '@/lib/haptics';

type DeleteAlbumProps = {
  album: Album;
  onDeleted: () => void;
  onCancel: () => void;
};

/** Переспрашивает и удаляет альбом вместе со всеми фото. */
export function DeleteAlbum({ album, onDeleted, onCancel }: DeleteAlbumProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    vibrate('delete');
    setIsDeleting(true);
    setError(null);
    try {
      await deleteAlbum(album.id);
      onDeleted();
    } catch (e) {
      console.warn('deleteAlbum:', e);
      setIsDeleting(false);
      setError("Couldn't delete the album. Some photos may already be gone. Please try again.");
    }
  }

  return (
    <View style={styles.container}>
      {error && (
        <ThemedText accessibilityRole="alert" themeColor="danger" style={styles.error}>
          {error}
        </ThemedText>
      )}
      <ThemedText style={styles.centered}>
        {`Delete “${album.title}” and all its photos for everyone? This can't be undone.`}
      </ThemedText>
      <Button
        variant="danger"
        title="Yes, delete album"
        onPress={handleDelete}
        loading={isDeleting}
      />
      <Button variant="secondary" title="Cancel" onPress={onCancel} disabled={isDeleting} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.two,
  },
  centered: {
    textAlign: 'center',
  },
  error: {
    textAlign: 'center',
  },
});

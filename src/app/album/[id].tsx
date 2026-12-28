import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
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
        setMessage(result ? 'Photos will appear here.' : "This album doesn't exist or you don't have access.");
      })
      .catch((e: Error) => {
        if (isActive) setMessage(e.message);
      });
    return () => {
      isActive = false;
    };
  }, [id]);

  return (
    <ThemedView style={styles.container}>
      <Stack.Screen options={{ title: album?.title ?? 'Album' }} />
      {message ? (
        <ThemedText themeColor="textSecondary" style={styles.message}>
          {message}
        </ThemedText>
      ) : (
        <ActivityIndicator />
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  message: {
    textAlign: 'center',
  },
});

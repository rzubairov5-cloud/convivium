import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { getMyAlbums, type Album } from '@/lib/albums';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const [albums, setAlbums] = useState<Album[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      setAlbums(await getMyAlbums());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    }
  }, []);

  // Обновляем список при каждом возвращении на экран: мог появиться новый альбом.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function refresh() {
    setIsRefreshing(true);
    await load();
    setIsRefreshing(false);
  }

  const isLoading = albums === null && error === null;

  return (
    <ThemedView style={styles.screen}>
      <FlatList
        data={albums ?? []}
        keyExtractor={(album) => album.id}
        refreshing={isRefreshing}
        onRefresh={refresh}
        style={styles.list}
        contentContainerStyle={[styles.content, !albums?.length && styles.empty]}
        ListHeaderComponent={
          error && albums?.length ? (
            <ThemedText accessibilityRole="alert" style={styles.error}>
              {error}
            </ThemedText>
          ) : undefined
        }
        ListEmptyComponent={
          isLoading ? (
            <ActivityIndicator />
          ) : (
            <ThemedText themeColor="textSecondary" style={styles.centered}>
              {error ?? 'No albums yet. Create one or join a friend’s album.'}
            </ThemedText>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/album/[id]', params: { id: item.id } })}
            style={({ pressed }) => pressed && styles.pressed}>
            <ThemedView type="backgroundElement" style={styles.album}>
              <ThemedText numberOfLines={2} style={styles.albumTitle}>
                {item.title}
              </ThemedText>
              {item.is_private && (
                <ThemedText type="small" themeColor="textSecondary">
                  Private
                </ThemedText>
              )}
            </ThemedView>
          </Pressable>
        )}
      />
      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.three }]}>
        <Button title="New album" onPress={() => router.push('/new-album')} />
        <Button variant="secondary" title="Join album" onPress={() => router.push('/join')} />
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  empty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  centered: {
    textAlign: 'center',
  },
  album: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.three,
  },
  albumTitle: {
    flex: 1,
    fontWeight: 600,
  },
  footer: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  error: {
    color: '#D93025',
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

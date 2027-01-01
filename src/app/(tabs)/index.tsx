import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlbumCard } from '@/components/album-card';
import { Button } from '@/components/button';
import { useTabBarSpace } from '@/components/tab-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';
import { getMyAlbums, type AlbumSummary } from '@/lib/albums';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const [albums, setAlbums] = useState<AlbumSummary[] | null>(null);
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
    <ThemedView style={[styles.screen, { paddingTop: insets.top }]}>
      <FlatList
        data={albums ?? []}
        keyExtractor={(album) => album.id}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refresh}
            tintColor={Colors.accent}
            colors={[Colors.accent]}
            progressBackgroundColor={Colors.card}
          />
        }
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: tabBarSpace },
          !albums?.length && styles.empty,
        ]}
        ListHeaderComponent={
          <View style={styles.header}>
            <View>
              <ThemedText type="hero" accessibilityRole="header">
                Vivi
              </ThemedText>
              <ThemedText type="small" themeColor="textSecondary">
                Your party albums
              </ThemedText>
            </View>
            <View style={styles.actions}>
              <View style={styles.action}>
                <Button title="New album" onPress={() => router.push('/new-album')} />
              </View>
              <View style={styles.action}>
                <Button
                  variant="outline"
                  title="Join with code"
                  onPress={() => router.push('/join')}
                />
              </View>
            </View>
            {error && albums?.length ? (
              <ThemedText accessibilityRole="alert" themeColor="danger" style={styles.centered}>
                {error}
              </ThemedText>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.message}>
            {isLoading ? (
              <ActivityIndicator color={Colors.accent} />
            ) : (
              <ThemedText themeColor="textSecondary" style={styles.centered}>
                {error ?? 'No albums yet. Create one or join a friend’s album.'}
              </ThemedText>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <AlbumCard
            album={item}
            onPress={() => router.push({ pathname: '/album/[id]', params: { id: item.id } })}
          />
        )}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.screen,
    paddingTop: Spacing.four,
    gap: Spacing.two,
  },
  empty: {
    flexGrow: 1,
  },
  header: {
    gap: Spacing.four,
    // Вместе с промежутком списка до первой карточки получается Spacing.four.
    marginBottom: Spacing.four - Spacing.two,
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  action: {
    flex: 1,
  },
  message: {
    flex: 1,
    justifyContent: 'center',
  },
  centered: {
    textAlign: 'center',
  },
});

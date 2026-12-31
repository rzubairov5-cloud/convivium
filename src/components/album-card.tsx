import { Image } from 'expo-image';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, View } from 'react-native';

import { PrivateBadge } from '@/components/private-badge';
import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Colors, Radius, Spacing } from '@/constants/theme';
import type { AlbumSummary } from '@/lib/albums';

const COVER_SIZE = 64;

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Альбом в списке на главном экране. */
export function AlbumCard({ album, onPress }: { album: AlbumSummary; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <Cover album={album} />
      <View style={styles.text}>
        <ThemedText type="bodyStrong" numberOfLines={2}>
          {album.title}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {`${plural(album.photoCount, 'photo')} · ${plural(album.guestCount, 'guest')}`}
        </ThemedText>
      </View>
      {album.is_private && <PrivateBadge />}
    </Pressable>
  );
}

function Cover({ album }: { album: AlbumSummary }) {
  if (album.cover) {
    return (
      <Image
        // Временная ссылка меняется, а файл тот же: cacheKey не даёт качать его повторно.
        source={{ uri: album.cover.url, cacheKey: album.cover.path }}
        recyclingKey={album.id}
        contentFit="cover"
        transition={150}
        style={styles.cover}
      />
    );
  }
  return (
    <View style={[styles.cover, styles.placeholder]}>
      <SymbolView
        name={
          album.is_private
            ? { ios: 'lock.fill', android: 'lock', web: 'lock' }
            : { ios: 'photo', android: 'image', web: 'image' }
        }
        size={24}
        tintColor={album.is_private ? Colors.private : Colors.textSecondary}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.two,
    paddingRight: Spacing.three,
    borderRadius: Radius.medium,
    borderWidth: BorderWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  pressed: {
    opacity: 0.7,
  },
  cover: {
    width: COVER_SIZE,
    height: COVER_SIZE,
    borderRadius: Radius.small,
    backgroundColor: Colors.background,
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
  },
});

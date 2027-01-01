import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { PrivateBadge } from '@/components/private-badge';
import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Colors, ControlHeight, Radius, Spacing } from '@/constants/theme';
import type { Album } from '@/lib/albums';

/** Плашка наверху камеры: в какой альбом пойдёт снимок. */
export function CameraAlbumPill({
  title,
  disabled,
  onPress,
}: {
  title: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Shooting into ${title}. Change album`}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
      <View style={styles.pillText}>
        <ThemedText type="small" themeColor="textSecondary">
          Shooting into
        </ThemedText>
        <ThemedText type="smallStrong" numberOfLines={1}>
          {title}
        </ThemedText>
      </View>
      <SymbolView
        name={{ ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' }}
        size={16}
        tintColor={Colors.textSecondary}
      />
    </Pressable>
  );
}

type CameraAlbumSheetProps = {
  isOpen: boolean;
  albums: Album[];
  selectedId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
};

/** Список альбомов, куда можно снимать. */
export function CameraAlbumSheet({
  isOpen,
  albums,
  selectedId,
  onSelect,
  onClose,
}: CameraAlbumSheetProps) {
  const { height } = useWindowDimensions();
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose}>
      <ThemedText type="heading" style={styles.title}>
        Shoot into
      </ThemedText>
      <ScrollView style={{ maxHeight: height / 2 }}>
        {albums.map((album) => {
          const isSelected = album.id === selectedId;
          return (
            <Pressable
              key={album.id}
              role="radio"
              aria-checked={isSelected}
              onPress={() => {
                onSelect(album.id);
                onClose();
              }}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <ThemedText
                type="bodyStrong"
                themeColor={isSelected ? 'accent' : 'text'}
                numberOfLines={1}
                style={styles.name}>
                {album.title}
              </ThemedText>
              {album.is_private && <PrivateBadge />}
              <View style={styles.check}>
                {isSelected && (
                  <SymbolView
                    name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                    size={20}
                    tintColor={Colors.accent}
                  />
                )}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexShrink: 1,
    minHeight: ControlHeight.medium,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.full,
    borderWidth: BorderWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  pillText: {
    flexShrink: 1,
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
  title: {
    textAlign: 'center',
    paddingVertical: Spacing.two,
  },
  row: {
    minHeight: ControlHeight.medium,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  name: {
    flex: 1,
  },
  check: {
    width: Spacing.four,
    alignItems: 'center',
  },
});

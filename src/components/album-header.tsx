import { Stack } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

type AlbumHeaderProps = {
  title: string;
  onInvite: () => void;
  /** Режим выбора фото: вместо названия счётчик, вместо Invite — Cancel. */
  selection?: { count: number; onCancel: () => void } | null;
};

/** Шапка открытого альбома. */
export function AlbumHeader({ title, onInvite, selection }: AlbumHeaderProps) {
  return (
    <Stack.Screen
      options={{
        title: selection ? `${selection.count} selected` : title,
        // Во время выбора уйти из альбома случайным свайпом нельзя: сначала Cancel.
        headerBackVisible: !selection,
        gestureEnabled: !selection,
        headerRight: () =>
          selection ? (
            <HeaderButton title="Cancel" onPress={selection.onCancel} />
          ) : (
            <HeaderButton title="Invite" onPress={onInvite} />
          ),
      }}
    />
  );
}

function HeaderButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={Spacing.two}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <ThemedText type="button" themeColor="accent">
        {title}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    paddingHorizontal: Spacing.two,
  },
  pressed: {
    opacity: 0.7,
  },
});

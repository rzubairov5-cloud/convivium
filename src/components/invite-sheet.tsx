import { Modal, ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AlbumInvite } from '@/components/album-invite';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { Album } from '@/lib/albums';

/** QR-код и код альбома, чтобы позвать людей в любой момент. */
export function InviteSheet({ album, onClose }: { album: Album; onClose: () => void }) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <ThemedView style={styles.screen}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: insets.top + Spacing.four,
              paddingBottom: insets.bottom + Spacing.four,
            },
          ]}>
          <ThemedText type="title" style={styles.centered}>{album.title}</ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.centered}>
            Show your friends the QR code or send them the code.
          </ThemedText>
          <AlbumInvite code={album.invite_code} />
          <Button title="Close" onPress={onClose} />
        </ScrollView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.three,
  },
  centered: {
    textAlign: 'center',
  },
});

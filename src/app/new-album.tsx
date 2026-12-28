import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlbumInvite } from '@/components/album-invite';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { createAlbum, type Album } from '@/lib/albums';

export default function NewAlbumScreen() {
  const theme = useTheme();
  const [title, setTitle] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [album, setAlbum] = useState<Album | null>(null);

  async function handleCreate() {
    setIsSaving(true);
    setError(null);
    try {
      setAlbum(await createAlbum(title, isPrivate));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    }
    setIsSaving(false);
  }

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}>
        <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.content}>
          {album ? (
            <>
              <View style={styles.created}>
                <ThemedText style={styles.albumTitle}>{album.title}</ThemedText>
                <ThemedText themeColor="textSecondary" style={styles.centered}>
                  Album created. Show your friends the QR code or send them the code.
                </ThemedText>
              </View>
              <AlbumInvite code={album.invite_code} />
              <Button
                title="Open album"
                onPress={() =>
                  router.replace({ pathname: '/album/[id]', params: { id: album.id } })
                }
              />
            </>
          ) : (
            <>
              <View style={styles.field}>
                <ThemedText type="smallBold">Name</ThemedText>
                <TextInput
                  accessibilityLabel="Album name"
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. New Year's at Alex's"
                  placeholderTextColor={theme.textSecondary}
                  maxLength={100}
                  editable={!isSaving}
                  returnKeyType="done"
                  style={[
                    styles.input,
                    { color: theme.text, backgroundColor: theme.backgroundElement },
                  ]}
                />
              </View>

              <View style={styles.switchRow}>
                <View style={styles.switchText}>
                  <ThemedText>Private</ThemedText>
                  <ThemedText type="small" themeColor="textSecondary">
                    {isPrivate
                      ? 'People can join only with the code.'
                      : 'People can also join with a link, no code needed.'}
                  </ThemedText>
                </View>
                <Switch
                  accessibilityLabel="Private"
                  value={isPrivate}
                  onValueChange={setIsPrivate}
                  disabled={isSaving}
                />
              </View>

              {error && (
                <ThemedText accessibilityRole="alert" style={styles.error}>
                  {error}
                </ThemedText>
              )}

              <Button
                title="Create"
                onPress={handleCreate}
                loading={isSaving}
                disabled={title.trim().length === 0}
              />
            </>
          )}
        </SafeAreaView>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    alignItems: 'center',
  },
  content: {
    width: '100%',
    maxWidth: 480,
    padding: Spacing.four,
    gap: Spacing.four,
  },
  created: {
    gap: Spacing.two,
  },
  albumTitle: {
    fontSize: 28,
    lineHeight: 36,
    fontWeight: 700,
    textAlign: 'center',
  },
  centered: {
    textAlign: 'center',
  },
  field: {
    gap: Spacing.two,
  },
  input: {
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
    fontSize: 16,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  switchText: {
    flex: 1,
  },
  error: {
    color: '#D93025',
  },
});

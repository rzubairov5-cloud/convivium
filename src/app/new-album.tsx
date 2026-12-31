import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlbumInvite } from '@/components/album-invite';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import {
  BorderWidth,
  Colors,
  ControlHeight,
  MaxContentWidth,
  Radius,
  Spacing,
  Typography,
} from '@/constants/theme';
import { createAlbum, type Album } from '@/lib/albums';

export default function NewAlbumScreen() {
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
                <ThemedText type="title" style={styles.centered}>{album.title}</ThemedText>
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
                <ThemedText type="smallStrong">Name</ThemedText>
                <TextInput
                  accessibilityLabel="Album name"
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. New Year's at Alex's"
                  placeholderTextColor={Colors.textSecondary}
                  selectionColor={Colors.accent}
                  keyboardAppearance="dark"
                  maxLength={100}
                  editable={!isSaving}
                  returnKeyType="done"
                  style={styles.input}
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
                  trackColor={{ true: Colors.accent, false: Colors.border }}
                  ios_backgroundColor={Colors.border}
                  thumbColor={Colors.text}
                  // В браузере у включённого переключателя свой цвет кружка.
                  {...(Platform.OS === 'web' && { activeThumbColor: Colors.text })}
                />
              </View>

              {error && (
                <ThemedText accessibilityRole="alert" themeColor="danger">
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
    maxWidth: MaxContentWidth,
    padding: Spacing.four,
    gap: Spacing.four,
  },
  created: {
    gap: Spacing.two,
  },
  centered: {
    textAlign: 'center',
  },
  field: {
    gap: Spacing.two,
  },
  input: {
    minHeight: ControlHeight.medium,
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
    color: Colors.text,
    backgroundColor: Colors.card,
    borderWidth: BorderWidth,
    borderColor: Colors.border,
    fontFamily: Typography.body.fontFamily,
    fontSize: Typography.body.fontSize,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  switchText: {
    flex: 1,
  },
});

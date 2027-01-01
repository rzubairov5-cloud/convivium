import * as ImagePicker from 'expo-image-picker';
import { router, useNavigation } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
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
import { getMyProfile, MAX_NAME_LENGTH, saveMyProfile, type Profile } from '@/lib/profile';
import { withoutAppSwitcherBlur } from '@/lib/screen-protection';
import { deleteTempFile } from '@/lib/temp-file';

export default function EditProfileScreen() {
  const navigation = useNavigation();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [name, setName] = useState('');
  /** Новое фото с телефона, null — фото убрали, undefined — не меняли. */
  const [newPhoto, setNewPhoto] = useState<string | null | undefined>(undefined);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true;
    getMyProfile().then(
      (result) => {
        if (!isActive) return;
        setProfile(result);
        setName(result.name ?? '');
      },
      (e: Error) => {
        if (isActive) setError(e.message);
      }
    );
    return () => {
      isActive = false;
    };
  }, []);

  // Копия выбранного фото не должна оставаться на телефоне после выхода с экрана.
  const tempPhoto = useRef<string | null>(null);
  useEffect(
    () => () => {
      if (tempPhoto.current) deleteTempFile(tempPhoto.current);
    },
    []
  );

  function changePhoto(uri: string | null) {
    if (tempPhoto.current) deleteTempFile(tempPhoto.current);
    tempPhoto.current = uri;
    setNewPhoto(uri);
  }

  async function choosePhoto() {
    setError(null);
    try {
      const result = await withoutAppSwitcherBlur(() =>
        ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
        })
      );
      if (!result.canceled) changePhoto(result.assets[0].uri);
    } catch (e) {
      console.warn('choosePhoto:', e);
      setError("Couldn't open your photos.");
    }
  }

  async function save() {
    setIsSaving(true);
    setError(null);
    try {
      await saveMyProfile(name, newPhoto);
      // Пока шло сохранение, человек мог сам уйти с экрана.
      if (navigation.isFocused()) router.dismissTo('/profile');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    }
    setIsSaving(false);
  }

  const saved = profile?.avatar;
  const photo =
    newPhoto === undefined
      ? saved
        ? { uri: saved.url, cacheKey: saved.path }
        : null
      : newPhoto
        ? { uri: newPhoto }
        : null;

  return (
    <ThemedView style={styles.screen}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}>
        <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.content}>
          {profile ? (
            <>
              <View style={styles.avatar}>
                <Avatar name={name} photo={photo} />
              </View>
              <View style={styles.actions}>
                <View style={styles.action}>
                  <Button
                    variant="outline"
                    title={photo ? 'Change photo' : 'Add photo'}
                    onPress={choosePhoto}
                    disabled={isSaving}
                  />
                </View>
                {photo && (
                  <View style={styles.action}>
                    <Button
                      variant="outline"
                      title="Remove"
                      onPress={() => changePhoto(null)}
                      disabled={isSaving}
                    />
                  </View>
                )}
              </View>
              <View style={styles.field}>
                <ThemedText type="smallStrong">Name</ThemedText>
                <TextInput
                  accessibilityLabel="Your name"
                  value={name}
                  onChangeText={setName}
                  placeholder="e.g. Alex"
                  placeholderTextColor={Colors.textSecondary}
                  selectionColor={Colors.accent}
                  keyboardAppearance="dark"
                  autoComplete="name"
                  maxLength={MAX_NAME_LENGTH}
                  editable={!isSaving}
                  returnKeyType="done"
                  style={styles.input}
                />
                <ThemedText type="small" themeColor="textSecondary">
                  Guests see this name next to your photos.
                </ThemedText>
              </View>
            </>
          ) : (
            !error && <ActivityIndicator color={Colors.accent} />
          )}

          {error && (
            <ThemedText accessibilityRole="alert" themeColor="danger">
              {error}
            </ThemedText>
          )}

          {profile && (
            <Button
              title="Save"
              onPress={save}
              loading={isSaving}
              disabled={name.trim().length === 0}
            />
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
  avatar: {
    alignItems: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  action: {
    flex: 1,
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
});

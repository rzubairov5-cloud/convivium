import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Button } from '@/components/button';
import { MyPhotos } from '@/components/my-photos';
import { PhotoViewer } from '@/components/photo-viewer';
import { SettingsList } from '@/components/settings-list';
import { useTabBarSpace } from '@/components/tab-bar';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';
import type { Thumbnails } from '@/hooks/use-thumbnail-refs';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const tabBarSpace = useTabBarSpace();
  const { profile, profileError, photos, photosError, removePhoto } = useProfile();
  const [openPhotoId, setOpenPhotoId] = useState<string | null>(null);
  const thumbnails = useRef<Thumbnails>(null);
  const [hiddenPhotoId, setHiddenPhotoId] = useState<string | null>(null);
  const closeViewer = useCallback(() => {
    setOpenPhotoId(null);
    setHiddenPhotoId(null);
  }, []);

  // Если поверх открылся другой экран, просмотр закрываем вместе с этим.
  useFocusEffect(useCallback(() => closeViewer, [closeViewer]));

  return (
    <ThemedView style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBarSpace }]}>
        <View style={styles.person}>
          <Avatar
            name={profile?.name ?? null}
            photo={
              profile?.avatar
                ? { uri: profile.avatar.url, cacheKey: profile.avatar.path }
                : null
            }
          />
          <View style={styles.name}>
            <ThemedText type="title" accessibilityRole="header" style={styles.centered}>
              {profile?.name ?? 'Guest'}
            </ThemedText>
            <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
              {profile && !profile.name
                ? 'Add your name so guests know whose photos these are'
                : 'Guests see this name next to your photos'}
            </ThemedText>
            {profileError && (
              <ThemedText
                accessibilityRole="alert"
                type="small"
                themeColor="danger"
                style={styles.centered}>
                {profileError}
              </ThemedText>
            )}
          </View>
          <View style={styles.edit}>
            <Button
              variant="outline"
              size="small"
              title="Edit"
              onPress={() => router.push('/edit-profile')}
            />
          </View>
        </View>
        <MyPhotos
          ref={thumbnails}
          hiddenPhotoId={hiddenPhotoId}
          photos={photos}
          error={photosError}
          onPressPhoto={(photo) => setOpenPhotoId(photo.id)}
        />
        <SettingsList />
      </ScrollView>
      {openPhotoId !== null && photos && (
        <PhotoViewer
          photos={photos}
          initialPhotoId={openPhotoId}
          thumbnails={thumbnails}
          onShowPhoto={setHiddenPhotoId}
          isPrivate={false}
          // Здесь только свои фото, их удалять можно всегда.
          canDelete={() => true}
          onDeleted={removePhoto}
          onClose={closeViewer}
        />
      )}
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
    gap: Spacing.five,
  },
  person: {
    alignItems: 'center',
    gap: Spacing.three,
  },
  name: {
    gap: Spacing.one,
  },
  edit: {
    minWidth: 120,
  },
  centered: {
    textAlign: 'center',
  },
});

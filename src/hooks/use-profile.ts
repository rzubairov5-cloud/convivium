import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getMyPhotos, type Photo } from '@/lib/photos';
import { getMyProfile, type Profile } from '@/lib/profile';

/** Три ряда по три. */
const PHOTO_COUNT = 9;

/** Профиль и последние фото человека. Обновляются, когда экран открывают снова. */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Photo[] | null>(null);
  const [photosError, setPhotosError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let isActive = true;

      async function loadProfile() {
        try {
          const result = await getMyProfile();
          if (!isActive) return;
          setProfile(result);
          setProfileError(null);
        } catch (e) {
          if (isActive) setProfileError(e instanceof Error ? e.message : 'Something went wrong.');
        }
      }

      async function loadPhotos() {
        try {
          const result = await getMyPhotos(PHOTO_COUNT);
          if (!isActive) return;
          setPhotos(result);
          setPhotosError(null);
        } catch (e) {
          console.warn('getMyPhotos:', e);
          if (isActive) setPhotosError("Couldn't load your photos. Check your connection.");
        }
      }

      loadProfile();
      loadPhotos();
      return () => {
        isActive = false;
      };
    }, [])
  );

  const removePhoto = useCallback(
    (id: string) => setPhotos((all) => all && all.filter((photo) => photo.id !== id)),
    []
  );

  return { profile, profileError, photos, photosError, removePhoto };
}

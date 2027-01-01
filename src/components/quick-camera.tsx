import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, Platform, StyleSheet } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { CameraScreen } from '@/components/camera-screen';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import type { CameraProblem, QuickCameraState } from '@/hooks/use-quick-camera';
import { useScreenProtection } from '@/hooks/use-screen-protection';
import type { Album } from '@/lib/albums';
import { addPendingUploads } from '@/lib/pending-uploads';
import { newPhotoName } from '@/lib/photos';

/** Камера, которую открывает кнопка внизу, и подсказка, если снимать пока некуда. */
export function QuickCamera({ camera }: { camera: QuickCameraState }) {
  const { session, problem } = camera;
  return (
    <>
      {session && (
        <ProtectedCamera
          albums={session.albums}
          albumId={session.albumId}
          onSelectAlbum={camera.selectAlbum}
          onClose={camera.close}
        />
      )}
      <ProblemSheet problem={problem} onClose={camera.closeProblem} />
    </>
  );
}

type ProtectedCameraProps = {
  albums: Album[];
  albumId: string;
  onSelectAlbum: (id: string) => void;
  onClose: () => void;
};

/**
 * Если среди альбомов есть приватный, скриншоты запрещены всё время, пока открыта камера:
 * тогда при смене альбома не бывает мгновения без защиты.
 */
function ProtectedCamera({ albums, albumId, onSelectAlbum, onClose }: ProtectedCameraProps) {
  const protection = useScreenProtection(albums.some((album) => album.is_private));
  if (protection === 'pending') return null;

  // Без защиты снимать можно только в открытые альбомы.
  const available = protection === 'ready' ? albums : albums.filter((album) => !album.is_private);
  const album = available.find(({ id }) => id === albumId) ?? available[0];
  if (!album) {
    return (
      <ProblemSheet
        problem={{
          kind: 'error',
          text:
            protection === 'unsupported'
              ? 'Private albums open only in the mobile app.'
              : "Couldn't turn on screen protection. Please try again.",
        }}
        onClose={onClose}
      />
    );
  }

  function upload(uri: string) {
    // Альбом сам загружает всё, что его ждёт, и показывает ход загрузки в сетке.
    addPendingUploads(album.id, [{ name: newPhotoName(), uri }]);
    router.push({ pathname: '/album/[id]', params: { id: album.id } });
  }

  return (
    <CameraScreen
      target={{ album, albums: available, onSelect: onSelectAlbum }}
      onUpload={upload}
      onClose={onClose}
    />
  );
}

function ProblemSheet({
  problem,
  onClose,
}: {
  problem: CameraProblem | null;
  onClose: () => void;
}) {
  // Пока лист уезжает вниз, на нём остаётся прежний текст.
  const [shown, setShown] = useState(problem);
  if (problem && problem !== shown) setShown(problem);

  const goTo = (path: '/new-album' | '/join') => {
    onClose();
    router.push(path);
  };

  return (
    <BottomSheet isModal isOpen={problem !== null} onClose={onClose}>
      {shown?.kind === 'no-albums' ? (
        <>
          <ThemedText type="heading" style={styles.centered}>
            Where should photos go?
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.text}>
            You have no albums yet. Create one or join a friend’s album.
          </ThemedText>
          <Button title="New album" onPress={() => goTo('/new-album')} />
          <Button variant="secondary" title="Join with code" onPress={() => goTo('/join')} />
        </>
      ) : (
        <>
          <ThemedText type="heading" style={styles.centered}>
            Camera didn’t open
          </ThemedText>
          <ThemedText themeColor="textSecondary" style={styles.text}>
            {shown?.kind === 'error'
              ? shown.text
              : 'Camera access is off. Turn it on in Settings.'}
          </ThemedText>
          {shown?.kind === 'no-access' && Platform.OS !== 'web' && (
            <Button
              title="Open Settings"
              onPress={() => {
                onClose();
                Linking.openSettings();
              }}
            />
          )}
          <Button variant="secondary" title="Close" onPress={onClose} />
        </>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  centered: {
    textAlign: 'center',
    paddingTop: Spacing.two,
  },
  text: {
    textAlign: 'center',
    paddingBottom: Spacing.two,
  },
});

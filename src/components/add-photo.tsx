import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { AddPhotoMenu, DIM_OPACITY } from '@/components/add-photo-menu';
import { ThemedText } from '@/components/themed-text';
import { UploadPill } from '@/components/upload-pill';
import { Spacing } from '@/constants/theme';
import type { AddPhotoMenuState } from '@/hooks/use-add-photo-menu';
import type { PhotoSource } from '@/hooks/use-photo-picker';
import type { PhotoUploads } from '@/hooks/use-photo-uploads';

type AddPhotoProps = {
  menu: AddPhotoMenuState;
  progress: PhotoUploads['progress'];
  error: string | null;
  onOpenMenu: () => void;
  onPick: (source: PhotoSource) => void;
  /** Показывается под кнопкой. Пока меню открыто, затемняется вместе с фоном. */
  children?: ReactNode;
};

/** Низ экрана альбома: плашка загрузки, кнопка Add Photo с меню и то, что под ней. */
export function AddPhoto({ menu, progress, error, onOpenMenu, onPick, children }: AddPhotoProps) {
  const { main } = menu;
  const childrenStyle = useAnimatedStyle(() => ({ opacity: 1 - main.get() * DIM_OPACITY }));

  return (
    <View pointerEvents="box-none" style={styles.container}>
      <UploadPill progress={menu.isOpen ? null : progress} />
      {error && (
        <ThemedText accessibilityRole="alert" style={styles.error}>
          {error}
        </ThemedText>
      )}
      <AddPhotoMenu menu={menu} onOpen={onOpenMenu} onPick={onPick} />
      <Animated.View pointerEvents={menu.isOpen ? 'none' : 'auto'} style={childrenStyle}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    gap: Spacing.two,
  },
  error: {
    color: '#D93025',
    textAlign: 'center',
  },
});

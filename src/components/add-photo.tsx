import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { AddPhotoMenu, DIM_OPACITY } from '@/components/add-photo-menu';
import { ThemedText } from '@/components/themed-text';
import { UploadPill } from '@/components/upload-pill';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { AddPhotoMenuState } from '@/hooks/use-add-photo-menu';
import type { PhotoSource } from '@/hooks/use-photo-picker';
import type { PhotoUploads } from '@/hooks/use-photo-uploads';

type AddPhotoProps = {
  menu: AddPhotoMenuState;
  progress: PhotoUploads['progress'];
  error: string | null;
  /** Итог действия с выбранными фото. */
  notice?: string;
  onOpenMenu: () => void;
  onPick: (source: PhotoSource) => void;
  /** Плашка о неудачных фото над кнопкой. Пока меню открыто, прячется: на её месте пункты меню. */
  failedBar?: ReactNode;
  /** Показывается под кнопкой. Пока меню открыто, затемняется вместе с фоном. */
  children?: ReactNode;
};

/** Низ экрана альбома: плашка загрузки, кнопка Add Photo с меню и то, что под ней. */
export function AddPhoto({
  menu,
  progress,
  error,
  notice,
  onOpenMenu,
  onPick,
  failedBar,
  children,
}: AddPhotoProps) {
  const { main } = menu;
  const childrenStyle = useAnimatedStyle(() => ({ opacity: 1 - main.get() * DIM_OPACITY }));

  const failedStyle = useAnimatedStyle(() => ({ opacity: 1 - main.get() }));

  return (
    <View pointerEvents="box-none" style={styles.container}>
      <UploadPill progress={menu.isOpen ? null : progress} />
      {error && (
        <ThemedText accessibilityRole="alert" themeColor="danger" style={styles.error}>
          {error}
        </ThemedText>
      )}
      {notice && !menu.isOpen && (
        <ThemedText type="small" accessibilityLiveRegion="polite" style={styles.error}>
          {notice}
        </ThemedText>
      )}
      {failedBar && (
        <Animated.View
          pointerEvents={menu.isOpen ? 'none' : 'auto'}
          aria-hidden={menu.isOpen}
          accessibilityElementsHidden={menu.isOpen}
          importantForAccessibility={menu.isOpen ? 'no-hide-descendants' : 'auto'}
          style={failedStyle}>
          {failedBar}
        </Animated.View>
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
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.two,
  },
  error: {
    textAlign: 'center',
  },
});

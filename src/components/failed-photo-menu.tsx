import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BorderWidth, Colors, MaxContentWidth, Radius, Spacing } from '@/constants/theme';

type FailedPhotoMenuProps = {
  onRetry: () => void;
  onRemove: () => void;
  onClose: () => void;
};

/** Меню фото, которое не загрузилось. Нажатие мимо меню закрывает его. */
export function FailedPhotoMenu({ onRetry, onRemove, onClose }: FailedPhotoMenuProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}>
      <View style={styles.screen}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          onPress={onClose}
          style={[StyleSheet.absoluteFill, styles.dim]}
        />
        <ThemedView type="card" style={[styles.menu, { paddingBottom: insets.bottom + Spacing.three }]}>
          <ThemedText type="heading" style={styles.title}>{"This photo wasn't uploaded"}</ThemedText>
          <Button title="Retry" onPress={onRetry} />
          <Button variant="danger" title="Remove" onPress={onRemove} />
        </ThemedView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  dim: {
    backgroundColor: Colors.dim,
  },
  menu: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    gap: Spacing.two,
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    borderWidth: BorderWidth,
    borderBottomWidth: 0,
    borderColor: Colors.border,
  },
  title: {
    textAlign: 'center',
    paddingBottom: Spacing.two,
  },
});

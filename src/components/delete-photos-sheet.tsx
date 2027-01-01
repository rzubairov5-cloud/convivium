import { StyleSheet } from 'react-native';

import { BottomSheet } from '@/components/bottom-sheet';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { vibrate } from '@/lib/haptics';

type DeletePhotosSheetProps = {
  isOpen: boolean;
  isDeleting: boolean;
  /** Сколько фото удалится. */
  count: number;
  /** Сколько выбранных фото останется, потому что они чужие. */
  keptCount?: number;
  /** Открыть лист отдельным окном поверх всего экрана вместе с шапкой. */
  isModal?: boolean;
  onDelete: () => void;
  onClose: () => void;
};

/** Вопрос перед удалением одного или нескольких фото. */
export function DeletePhotosSheet({
  isOpen,
  isDeleting,
  count,
  keptCount = 0,
  isModal,
  onDelete,
  onClose,
}: DeletePhotosSheetProps) {
  return (
    <BottomSheet isOpen={isOpen} isLocked={isDeleting} isModal={isModal} onClose={onClose}>
      <ThemedText type="heading" style={styles.question}>
        {count === 1 ? 'Delete this photo for everyone?' : `Delete ${count} photos for everyone?`}
      </ThemedText>
      {keptCount > 0 && (
        <ThemedText type="small" themeColor="textSecondary" style={styles.note}>
          {keptCount === 1
            ? "1 selected photo is from someone else, so it won't be deleted."
            : `${keptCount} selected photos are from other people, so they won't be deleted.`}
        </ThemedText>
      )}
      <Button
        variant="danger"
        title="Delete"
        onPress={() => {
          vibrate('delete');
          onDelete();
        }}
        loading={isDeleting}
      />
      <Button variant="secondary" title="Cancel" onPress={onClose} disabled={isDeleting} />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  question: {
    textAlign: 'center',
    paddingVertical: Spacing.two,
  },
  note: {
    textAlign: 'center',
    paddingBottom: Spacing.two,
  },
});

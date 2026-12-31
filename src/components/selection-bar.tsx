import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import type { PhotoSelection } from '@/hooks/use-photo-selection';

type SelectionBarProps = {
  selection: PhotoSelection;
  /** Из приватного альбома сохранять фото нельзя. */
  canSave: boolean;
};

/** Низ экрана альбома в режиме выбора: что сделать с отмеченными фото. */
export function SelectionBar({ selection, canSave }: SelectionBarProps) {
  const { count, saving, notice } = selection;
  const status = saving ? `Saving ${saving.current} of ${saving.total}` : notice?.text;

  return (
    <View style={styles.container}>
      {status && (
        <ThemedText
          type="small"
          themeColor={!saving && notice?.isError ? 'danger' : 'text'}
          accessibilityLiveRegion="polite"
          style={styles.status}>
          {status}
        </ThemedText>
      )}
      <View style={styles.actions}>
        {canSave && (
          <View style={styles.action}>
            <Button
              title="Save"
              onPress={selection.save}
              loading={saving !== null}
              disabled={count === 0}
            />
          </View>
        )}
        <View style={styles.action}>
          <Button
            variant="danger"
            title="Delete"
            onPress={selection.askDelete}
            disabled={count === 0 || saving !== null}
          />
        </View>
      </View>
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
  status: {
    textAlign: 'center',
    // Цифры одной ширины, чтобы строка не дёргалась.
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  action: {
    flex: 1,
  },
});

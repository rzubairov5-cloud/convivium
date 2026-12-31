import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BorderWidth, Colors, Radius, Spacing } from '@/constants/theme';

type FailedBarProps = {
  count: number;
  onRetryAll: () => void;
  onRemoveAll: () => void;
};

/** Плашка «3 photos failed» с действиями сразу для всех неудачных фото. */
export function FailedBar({ count, onRetryAll, onRemoveAll }: FailedBarProps) {
  return (
    <ThemedView style={styles.bar}>
      <ThemedText type="smallStrong" accessibilityLiveRegion="polite" style={styles.text}>
        {count === 1 ? '1 photo failed' : `${count} photos failed`}
      </ThemedText>
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button size="small" variant="danger" title="Remove all" onPress={onRemoveAll} />
        </View>
        <View style={styles.action}>
          <Button size="small" title="Retry all" onPress={onRetryAll} />
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  bar: {
    gap: Spacing.two,
    padding: Spacing.two,
    borderRadius: Radius.medium,
    borderWidth: BorderWidth,
    borderColor: Colors.border,
  },
  text: {
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  action: {
    flex: 1,
  },
});

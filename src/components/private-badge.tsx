import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Colors, Radius, Spacing } from '@/constants/theme';

/** Метка приватного альбома. */
export function PrivateBadge() {
  return (
    <View style={styles.badge}>
      <ThemedText type="small" themeColor="private">
        Private
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.full,
    borderWidth: BorderWidth,
    borderColor: Colors.private,
  },
});

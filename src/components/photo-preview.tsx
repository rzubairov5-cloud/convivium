import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';

type PhotoPreviewProps = {
  uri: string;
  onRetake: () => void;
  onUpload: () => void;
};

/** Только что сделанный снимок: переснять или загрузить в альбом. */
export function PhotoPreview({ uri, onRetake, onUpload }: PhotoPreviewProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top + Spacing.two, paddingBottom: insets.bottom + Spacing.three },
      ]}>
      <Image
        source={{ uri }}
        // Снимок временный, сохранять его ещё раз на диск незачем.
        cachePolicy="none"
        contentFit="contain"
        accessibilityLabel="Photo preview"
        style={styles.photo}
      />
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button variant="secondary" title="Retake" onPress={onRetake} />
        </View>
        <View style={styles.action}>
          <Button title="Upload" onPress={onUpload} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  photo: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    gap: Spacing.two,
  },
  action: {
    flex: 1,
  },
});

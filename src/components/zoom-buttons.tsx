import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Colors, ControlHeight, Radius, Spacing } from '@/constants/theme';

type ZoomButtonsProps = {
  presets: number[];
  zoom: number;
  onSelect: (zoom: number) => void;
};

/** 1.36 → «1.4», 2 → «2» */
const format = (zoom: number) => String(Math.round(zoom * 10) / 10);

/** Кнопки 0.5x / 1x / 2x. Выбранная показывает точный зум, даже если его меняли пальцами. */
export function ZoomButtons({ presets, zoom, onSelect }: ZoomButtonsProps) {
  // Небольшой запас нужен из-за округления: 0.96 подписано как «1».
  const active = presets.findLast((preset) => zoom >= preset - 0.05) ?? presets[0];

  return (
    <View style={styles.row}>
      {presets.map((preset) => {
        const isActive = preset === active;
        return (
          <Pressable
            key={preset}
            accessibilityRole="button"
            accessibilityLabel={`Zoom ${preset}x`}
            accessibilityState={{ selected: isActive }}
            hitSlop={Spacing.one}
            onPress={() => onSelect(preset)}
            style={({ pressed }) => [
              styles.button,
              isActive && styles.active,
              pressed && styles.pressed,
            ]}>
            <ThemedText type="smallStrong" themeColor={isActive ? 'onAccent' : 'text'}>
              {`${format(isActive ? zoom : preset)}x`}
            </ThemedText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.one,
    borderRadius: Radius.full,
    borderWidth: BorderWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  button: {
    width: ControlHeight.small,
    height: ControlHeight.small,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: {
    backgroundColor: Colors.accent,
  },
  pressed: {
    opacity: 0.6,
  },
});

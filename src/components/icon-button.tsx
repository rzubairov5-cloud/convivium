import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet } from 'react-native';

type IconButtonProps = {
  icon: SymbolViewProps['name'];
  /** Что делает кнопка: это прочитает программа чтения с экрана. */
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

/** Круглая полупрозрачная кнопка со значком. Видна и на светлой, и на тёмной картинке. */
export function IconButton({ icon, label, onPress, disabled }: IconButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, (pressed || disabled) && styles.dimmed]}>
      <SymbolView name={icon} size={24} tintColor="#ffffff" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
  },
  dimmed: {
    opacity: 0.5,
  },
});

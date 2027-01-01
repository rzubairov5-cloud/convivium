import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { BorderWidth, Colors, ControlHeight, Radius, type ThemeColor } from '@/constants/theme';

type IconButtonProps = {
  icon: SymbolViewProps['name'];
  /** Что делает кнопка: это прочитает программа чтения с экрана. */
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Включённый режим, например вспышка: значок цвета accent. */
  isActive?: boolean;
  color?: ThemeColor;
  /** Вместо значка крутится индикатор. */
  isLoading?: boolean;
  /** Только значок, без круглого фона: для панелей со своим фоном. */
  isPlain?: boolean;
};

/** Круглая кнопка со значком. Видна и на светлой, и на тёмной картинке. */
export function IconButton({
  icon,
  label,
  onPress,
  disabled,
  isActive,
  color = 'text',
  isLoading,
  isPlain,
}: IconButtonProps) {
  const isDisabled = disabled || isLoading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        !isPlain && styles.filled,
        (pressed || disabled) && styles.dimmed,
      ]}>
      {isLoading ? (
        <ActivityIndicator color={Colors.text} />
      ) : (
        <SymbolView
          name={icon}
          size={isPlain ? 26 : 24}
          tintColor={Colors[isActive ? 'accent' : color]}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: ControlHeight.medium,
    height: ControlHeight.medium,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filled: {
    borderWidth: BorderWidth,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  dimmed: {
    opacity: 0.5,
  },
});

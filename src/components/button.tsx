import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import {
  BorderWidth,
  Colors,
  ControlHeight,
  Radius,
  Spacing,
  type ThemeColor,
} from '@/constants/theme';

type Variant = 'primary' | 'secondary' | 'outline' | 'danger';

type ButtonProps = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  /** small — для плашек, где кнопка стоит рядом с текстом. */
  size?: 'medium' | 'small';
  disabled?: boolean;
  loading?: boolean;
};

/** Заливка только у главной кнопки. Остальные — тёмные с обводкой. */
const VARIANTS = {
  primary: { background: 'accent', border: 'accent', text: 'onAccent' },
  secondary: { background: 'card', border: 'border', text: 'text' },
  /** Прозрачная, для кнопок прямо на фоне экрана. */
  outline: { background: null, border: 'border', text: 'text' },
  danger: { background: 'card', border: 'danger', text: 'danger' },
  /** Выключенная кнопка: без заливки, но надпись остаётся читаемой. */
  disabled: { background: 'card', border: 'border', text: 'textSecondary' },
} as const satisfies Record<Variant | 'disabled', Record<string, ThemeColor | null>>;

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled,
  loading,
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const { background, border, text } = VARIANTS[disabled && !loading ? 'disabled' : variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        size === 'small' && styles.small,
        { backgroundColor: background ? Colors[background] : undefined, borderColor: Colors[border] },
        pressed && styles.pressed,
      ]}>
      {loading ? (
        <ActivityIndicator color={Colors[text]} />
      ) : (
        <ThemedText type="button" themeColor={text} style={styles.title}>
          {title}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: ControlHeight.medium,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.button,
    borderWidth: BorderWidth,
  },
  small: {
    minHeight: ControlHeight.small,
    borderRadius: Radius.small,
  },
  title: {
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.7,
  },
});

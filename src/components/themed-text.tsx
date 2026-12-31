import { Text, type TextProps } from 'react-native';

import { Colors, Typography, type ThemeColor } from '@/constants/theme';

export type ThemedTextProps = TextProps & {
  type?: keyof typeof Typography;
  themeColor?: ThemeColor;
};

/** Текст в стиле приложения. Размер и шрифт выбирает type, цвет — themeColor. */
export function ThemedText({
  style,
  type = 'body',
  themeColor = 'text',
  ...rest
}: ThemedTextProps) {
  return <Text style={[{ color: Colors[themeColor] }, Typography[type], style]} {...rest} />;
}

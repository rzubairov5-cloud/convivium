import type { TextStyle } from 'react-native';

/**
 * Весь внешний вид приложения: цвета, шрифты, размеры и отступы.
 * В экранах и компонентах их не прописываем, а берём отсюда.
 */

/** Приложение всегда тёмное, светлой темы нет. */
export const Colors = {
  background: '#0A0A0A',
  /** Карточки, панели, нижнее меню. */
  card: '#1A0F14',
  /** Главные кнопки, активные элементы, прогресс загрузки. */
  accent: '#FF4F9A',
  /** Текст и значки на accent. */
  onAccent: '#0A0A0A',
  /** Метка приватного альбома: только обводка и текст, без заливки. */
  private: '#FFD166',
  text: '#FFFFFF',
  textSecondary: '#B39AA6',
  /** Границы и разделители. */
  border: '#4A2537',
  /** Ошибки и удаление. Отличается от розового accent главных кнопок. */
  danger: '#FF5A5F',
  /** Затемнение поверх фото, камеры и экрана под меню. Это background с прозрачностью. */
  dim: 'rgba(10, 10, 10, 0.6)',
  /** Конец градиента: dim плавно сходит на нет. */
  dimClear: 'rgba(10, 10, 10, 0)',
} as const;

export type ThemeColor = keyof typeof Colors;

/** Толщину задаёт сам файл шрифта, поэтому fontWeight рядом с fontFamily не нужен. */
export const Fonts = {
  /** Заголовки и кнопки. */
  heading: 'Unbounded_600SemiBold',
  /** Остальной текст. */
  body: 'Inter_400Regular',
  bodyStrong: 'Inter_600SemiBold',
} as const;

export const FontSizes = {
  small: 14,
  body: 16,
  heading: 18,
  title: 24,
  hero: 34,
  code: 40,
} as const;

/** Готовые стили текста. Чаще всего их берут через <ThemedText type="…">. */
export const Typography = {
  /** Название приложения на главном экране. */
  hero: { fontFamily: Fonts.heading, fontSize: FontSizes.hero, lineHeight: 44 },
  title: { fontFamily: Fonts.heading, fontSize: FontSizes.title, lineHeight: 32 },
  heading: { fontFamily: Fonts.heading, fontSize: FontSizes.heading, lineHeight: 26 },
  button: { fontFamily: Fonts.heading, fontSize: FontSizes.small, lineHeight: 20 },
  body: { fontFamily: Fonts.body, fontSize: FontSizes.body, lineHeight: 24 },
  bodyStrong: { fontFamily: Fonts.bodyStrong, fontSize: FontSizes.body, lineHeight: 24 },
  small: { fontFamily: Fonts.body, fontSize: FontSizes.small, lineHeight: 20 },
  smallStrong: { fontFamily: Fonts.bodyStrong, fontSize: FontSizes.small, lineHeight: 20 },
  /** Код приглашения. */
  code: { fontFamily: Fonts.bodyStrong, fontSize: FontSizes.code, lineHeight: 52, letterSpacing: 6 },
} as const satisfies Record<string, TextStyle>;

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
  /** Отступ от краёв экрана. */
  screen: 20,
} as const;

export const Radius = {
  small: 12,
  button: 14,
  /** Карточки, поля и плашки. */
  medium: 16,
  large: 24,
  /** Полностью круглые края. */
  full: 999,
} as const;

export const BorderWidth = 1;

/** Высота кнопок и полей: по ним легко попасть пальцем. */
export const ControlHeight = {
  small: 44,
  medium: 48,
  large: 64,
} as const;

/** Шире этого кнопки и поля не растягиваются даже на планшете. */
export const MaxContentWidth = 480;

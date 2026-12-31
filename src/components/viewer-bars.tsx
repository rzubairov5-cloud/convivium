import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { IconButton } from '@/components/icon-button';
import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Colors, ControlHeight, Radius, Spacing } from '@/constants/theme';

type BarProps = {
  /** Прозрачность панели: она меняется плавно. */
  style: AnimatedStyle<ViewStyle>;
  /** Спрятанная панель не нажимается: тап достаётся фото под ней. */
  isShown: boolean;
};

/** Верх просмотра: закрыть и номер фото. */
export function ViewerTopBar({
  style,
  isShown,
  counter,
  onClose,
}: BarProps & { counter: string; onClose: () => void }) {
  const insets = useSafeAreaInsets();

  return (
    <Bar
      side="top"
      isShown={isShown}
      style={style}
      padding={{ paddingTop: insets.top, paddingBottom: Spacing.four }}>
      <View pointerEvents={isShown ? 'box-none' : 'none'} style={styles.row}>
        <IconButton
          isPlain
          icon={{ ios: 'xmark', android: 'close', web: 'close' }}
          label="Close photo"
          onPress={onClose}
        />
        <ThemedText type="bodyStrong" style={styles.counter}>
          {counter}
        </ThemedText>
        {/* Пустое место справа держит счётчик ровно по центру. */}
        <View style={styles.side} />
      </View>
    </Bar>
  );
}

type BottomBarProps = BarProps & {
  error?: string;
  /** Без onSave или onDelete такого значка нет. */
  onSave?: () => void;
  saveState?: 'saving' | 'saved';
  onDelete?: () => void;
};

/** Низ просмотра: сохранить и удалить. */
export function ViewerBottomBar({
  style,
  isShown,
  error,
  onSave,
  saveState,
  onDelete,
}: BottomBarProps) {
  const insets = useSafeAreaInsets();
  if (!onSave && !onDelete && !error) return null;

  return (
    <Bar
      side="bottom"
      isShown={isShown}
      style={style}
      padding={{ paddingTop: Spacing.four, paddingBottom: insets.bottom }}>
      {error && (
        <ThemedText accessibilityRole="alert" type="small" themeColor="danger" style={styles.error}>
          {error}
        </ThemedText>
      )}
      <View pointerEvents={isShown ? 'box-none' : 'none'} style={styles.row}>
        {onSave ? (
          <IconButton
            isPlain
            icon={
              saveState === 'saved'
                ? { ios: 'checkmark', android: 'check', web: 'check' }
                : { ios: 'square.and.arrow.down', android: 'download', web: 'download' }
            }
            label={saveState === 'saved' ? 'Saved to Photos' : 'Save to Photos'}
            onPress={() => {
              if (saveState !== 'saved') onSave();
            }}
            isLoading={saveState === 'saving'}
            isActive={saveState === 'saved'}
          />
        ) : (
          <View style={styles.side} />
        )}
        {onDelete && (
          <IconButton
            isPlain
            icon={{ ios: 'trash', android: 'delete', web: 'delete' }}
            label="Delete photo"
            onPress={onDelete}
            disabled={saveState === 'saving'}
          />
        )}
      </View>
    </Bar>
  );
}

function Bar({
  side,
  isShown,
  style,
  padding,
  children,
}: BarProps & { side: 'top' | 'bottom'; padding: ViewStyle; children: ReactNode }) {
  const isTop = side === 'top';
  return (
    <Animated.View
      // Тап мимо значков тоже достаётся фото.
      pointerEvents={isShown ? 'box-none' : 'none'}
      aria-hidden={!isShown}
      accessibilityElementsHidden={!isShown}
      importantForAccessibility={isShown ? 'auto' : 'no-hide-descendants'}
      style={[styles.bar, isTop ? styles.top : styles.bottom, padding, style]}>
      <LinearGradient
        pointerEvents="none"
        // Под значками темнее, чтобы они читались и на белом фото, дальше плавно исчезает.
        colors={
          isTop
            ? [Colors.dim, Colors.dim, Colors.dimClear]
            : [Colors.dimClear, Colors.dim, Colors.dim]
        }
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.two,
  },
  top: {
    top: 0,
  },
  bottom: {
    bottom: 0,
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  side: {
    width: ControlHeight.medium,
  },
  counter: {
    // Цифры одной ширины, чтобы счётчик не дёргался при листании.
    fontVariant: ['tabular-nums'],
  },
  error: {
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Radius.medium,
    borderWidth: BorderWidth,
    borderColor: Colors.border,
    overflow: 'hidden',
    textAlign: 'center',
    backgroundColor: Colors.card,
  },
});

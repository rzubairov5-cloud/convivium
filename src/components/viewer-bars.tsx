import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { Glass, type BlurTarget } from '@/components/glass';
import { IconButton } from '@/components/icon-button';
import { ThemedText } from '@/components/themed-text';
import { BorderWidth, Colors, ControlHeight, Radius, Shadows, Spacing } from '@/constants/theme';
import type { Author } from '@/lib/profile';

type BarProps = {
  /** Прозрачность панели: она меняется плавно. */
  style: AnimatedStyle<ViewStyle>;
  /** Спрятанная панель не нажимается: тап достаётся фото под ней. */
  isShown: boolean;
  blurTarget: BlurTarget;
};

/** Спрятанную панель не видит и программа чтения с экрана. */
const visibility = (isShown: boolean) =>
  ({
    pointerEvents: isShown ? 'box-none' : 'none',
    'aria-hidden': !isShown,
    accessibilityElementsHidden: !isShown,
    importantForAccessibility: isShown ? 'auto' : 'no-hide-descendants',
  }) as const;

/** Верх просмотра: закрыть, номер фото и автор. */
export function ViewerTopBar({
  style,
  isShown,
  blurTarget,
  counter,
  author,
  onClose,
}: BarProps & { counter: string; author?: Author; onClose: () => void }) {
  const insets = useSafeAreaInsets();

  return (
    <Animated.View
      {...visibility(isShown)}
      style={[styles.top, { paddingTop: insets.top + Spacing.two }, style]}>
      <LinearGradient
        pointerEvents="none"
        // Под текстом темнее, чтобы он читался и на белом фото, дальше плавно исчезает.
        colors={[Colors.dim, Colors.dim, Colors.dimClear]}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.round}>
        <Glass blurTarget={blurTarget} />
        <IconButton
          isPlain
          icon={{ ios: 'xmark', android: 'close', web: 'close' }}
          label="Close photo"
          onPress={onClose}
        />
      </View>
      <View pointerEvents="none" style={styles.title}>
        <ThemedText type="bodyStrong" style={styles.counter}>
          {counter}
        </ThemedText>
        {author && (
          <View style={styles.author}>
            <Avatar
              size="small"
              name={author.name}
              photo={author.avatar && { uri: author.avatar.url, cacheKey: author.avatar.path }}
            />
            <ThemedText type="small" numberOfLines={1} style={styles.name}>
              {author.name}
            </ThemedText>
          </View>
        )}
      </View>
      {/* Пустое место справа держит счётчик ровно по центру. */}
      <View style={styles.side} />
    </Animated.View>
  );
}

type BottomBarProps = BarProps & {
  error?: string;
  /** Без onSave или onDelete такого значка нет. */
  onSave?: () => void;
  saveState?: 'saving' | 'saved';
  onDelete?: () => void;
};

/** Низ просмотра: капсула со значками «сохранить» и «удалить». */
export function ViewerBottomBar({
  style,
  isShown,
  blurTarget,
  error,
  onSave,
  saveState,
  onDelete,
}: BottomBarProps) {
  const insets = useSafeAreaInsets();
  if (!onSave && !onDelete && !error) return null;

  return (
    <Animated.View
      {...visibility(isShown)}
      style={[styles.bottom, { bottom: Math.max(insets.bottom, Spacing.three) }, style]}>
      {error && (
        <ThemedText accessibilityRole="alert" type="small" themeColor="danger" style={styles.error}>
          {error}
        </ThemedText>
      )}
      {(onSave || onDelete) && (
        <View style={styles.capsule}>
          <Glass blurTarget={blurTarget} />
          {onSave && (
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
          )}
          {onDelete && (
            <IconButton
              isPlain
              color="danger"
              icon={{ ios: 'trash', android: 'delete', web: 'delete' }}
              label="Delete photo"
              onPress={onDelete}
              disabled={saveState === 'saving'}
            />
          )}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
  },
  round: {
    borderRadius: Radius.full,
  },
  side: {
    width: ControlHeight.medium,
  },
  title: {
    flexShrink: 1,
    alignItems: 'center',
  },
  counter: {
    // Цифры одной ширины, чтобы счётчик не дёргался при листании.
    fontVariant: ['tabular-nums'],
  },
  author: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
  name: {
    flexShrink: 1,
  },
  bottom: {
    position: 'absolute',
    left: Spacing.three,
    right: Spacing.three,
    alignItems: 'center',
    gap: Spacing.two,
  },
  capsule: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingHorizontal: Spacing.two,
    borderRadius: Radius.full,
    boxShadow: Shadows.floating,
  },
  error: {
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

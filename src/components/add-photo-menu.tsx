import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';

import { PressScale } from '@/components/press-scale';
import { ThemedText } from '@/components/themed-text';
import { Colors, ControlHeight, Radius, Spacing } from '@/constants/theme';
import type { AddPhotoMenuState } from '@/hooks/use-add-photo-menu';
import type { PhotoSource } from '@/hooks/use-photo-picker';

const MIN_HEIGHT = ControlHeight.medium;
export const DIM_OPACITY = 0.45;

/** Затемнение ленты под меню. Нажатие на него закрывает меню. */
export function AddPhotoDim({ menu }: { menu: AddPhotoMenuState }) {
  const { main } = menu;
  const style = useAnimatedStyle(() => ({ opacity: main.get() * DIM_OPACITY }));

  return (
    <View
      pointerEvents={menu.isOpen ? 'auto' : 'none'}
      style={StyleSheet.absoluteFill}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, style]} />
      {/* Для чтения с экрана есть кнопка Cancel. */}
      <Pressable accessible={false} onPress={menu.close} style={StyleSheet.absoluteFill} />
    </View>
  );
}

type AddPhotoMenuProps = {
  menu: AddPhotoMenuState;
  onOpen: () => void;
  onPick: (source: PhotoSource) => void;
};

/**
 * Одна кнопка, которая превращается из Add Photo в Cancel и обратно.
 * Остальные пункты спрятаны за ней и поднимаются вверх.
 */
export function AddPhotoMenu({ menu, onOpen, onPick }: AddPhotoMenuProps) {
  const { isOpen, main } = menu;
  // При крупном системном шрифте кнопка выше обычного, поэтому высоту измеряем.
  const [height, setHeight] = useState<number>(MIN_HEIGHT);

  const buttonStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(main.get(), [0, 1], [Colors.accent, Colors.border]),
  }));
  const addStyle = useAnimatedStyle(() => ({
    opacity: interpolate(main.get(), [0, 0.6], [1, 0], Extrapolation.CLAMP),
  }));
  const cancelStyle = useAnimatedStyle(() => ({
    opacity: interpolate(main.get(), [0.4, 1], [0, 1], Extrapolation.CLAMP),
  }));

  function choose(source: PhotoSource) {
    menu.close();
    onPick(source);
  }

  return (
    <View onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}>
      {/* Порядок важен: что ниже в коде, то рисуется сверху. Главная кнопка закрывает пункты. */}
      <MenuItem
        title="Take Photo"
        level={2}
        height={height}
        progress={menu.camera}
        isOpen={isOpen}
        onPress={() => choose('camera')}
      />
      <MenuItem
        title="Choose from Library"
        level={1}
        height={height}
        progress={menu.library}
        isOpen={isOpen}
        onPress={() => choose('library')}
      />
      <PressScale
        label={isOpen ? 'Cancel' : 'Add Photo'}
        onPress={() => {
          if (isOpen) {
            menu.close();
          } else {
            onOpen();
            menu.open();
          }
        }}
        style={[styles.button, buttonStyle]}>
        <Animated.View style={addStyle}>
          <ThemedText type="button" themeColor="onAccent">
            Add Photo
          </ThemedText>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, styles.centered, cancelStyle]}>
          <ThemedText type="button">Cancel</ThemedText>
        </Animated.View>
      </PressScale>
    </View>
  );
}

type MenuItemProps = {
  title: string;
  /** На сколько мест выше главной кнопки встаёт пункт. */
  level: number;
  height: number;
  progress: SharedValue<number>;
  isOpen: boolean;
  onPress: () => void;
};

function MenuItem({ title, level, height, progress, isOpen, onPress }: MenuItemProps) {
  const distance = level * (height + Spacing.two);
  // Только сдвиг и прозрачность: размер не меняется, и текст не сплющивается.
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.get(), [0, 0.6], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: -distance * progress.get() }],
  }));

  return (
    <Animated.View
      pointerEvents={isOpen ? 'auto' : 'none'}
      // Пока меню закрыто, программа чтения с экрана пункты не видит.
      aria-hidden={!isOpen}
      accessibilityElementsHidden={!isOpen}
      importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'}
      style={[styles.item, style]}>
      <PressScale label={title} onPress={onPress} style={[styles.button, { height }]}>
        <ThemedText type="button" themeColor="onAccent">
          {title}
        </ThemedText>
      </PressScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dim: {
    backgroundColor: Colors.background,
  },
  item: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  button: {
    minHeight: MIN_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.button,
    backgroundColor: Colors.accent,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});

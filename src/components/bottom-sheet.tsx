import { useEffect, useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import { GestureDetector, GestureHandlerRootView, usePanGesture } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { BorderWidth, Colors, MaxContentWidth, Radius, Spacing } from '@/constants/theme';

const DURATION_MS = 250;
/** Лист закрывается, если стянуть его вниз на такую долю высоты… */
const CLOSE_FRACTION = 0.3;
/** …или резко смахнуть с такой скоростью (точек в секунду). */
const CLOSE_VELOCITY = 800;

type BottomSheetProps = {
  isOpen: boolean;
  onClose: () => void;
  /** Пока true, закрыть лист свайпом или нажатием на фон нельзя. */
  isLocked?: boolean;
  /** Показать лист отдельным окном поверх всего экрана вместе с шапкой. */
  isModal?: boolean;
  children: ReactNode;
};

/**
 * Лист, который выезжает снизу поверх экрана. Без isModal рисуется внутри экрана или Modal,
 * где стоит: класть его нужно последним, а снаружи должен быть GestureHandlerRootView.
 */
export function BottomSheet({
  isOpen,
  onClose,
  isLocked = false,
  isModal = false,
  children,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  // Закрытый лист остаётся на экране, пока не уедет вниз.
  const [isShown, setIsShown] = useState(isOpen);
  if (isOpen && !isShown) setIsShown(true);

  /** 0, пока лист ещё не измерен. */
  const height = useSharedValue(0);
  /** Насколько лист сдвинут вниз: 0 — открыт, height — спрятан. */
  const offsetY = useSharedValue(window.height);

  useEffect(() => {
    // Первое открытие запускает onLayout: до него неизвестно, откуда выезжать.
    if (height.get() === 0) return;
    if (isOpen) {
      offsetY.set(withTiming(0, { duration: DURATION_MS }));
      return;
    }
    const hide = () => {
      height.set(0);
      setIsShown(false);
    };
    offsetY.set(
      withTiming(height.get(), { duration: DURATION_MS }, (isFinished) => {
        if (isFinished) scheduleOnRN(hide);
      })
    );
  }, [isOpen, height, offsetY]);

  const pan = usePanGesture({
    enabled: isOpen && !isLocked,
    // Небольшой запас, чтобы свайп не мешал нажимать на кнопки.
    activeOffsetY: 10,
    onUpdate: (event) => {
      'worklet';
      offsetY.set(Math.max(0, event.translationY));
    },
    onDeactivate: (event) => {
      'worklet';
      const isFarEnough = event.translationY > height.get() * CLOSE_FRACTION;
      const isFastEnough = event.translationY > 0 && event.velocityY > CLOSE_VELOCITY;
      if (!event.canceled && (isFarEnough || isFastEnough)) scheduleOnRN(onClose);
      else offsetY.set(withTiming(0, { duration: DURATION_MS }));
    },
  });

  const dimStyle = useAnimatedStyle(() => ({
    opacity:
      height.get() === 0
        ? 0
        : interpolate(offsetY.get(), [0, height.get()], [1, 0], Extrapolation.CLAMP),
  }));
  const sheetStyle = useAnimatedStyle(() => ({ transform: [{ translateY: offsetY.get() }] }));

  if (!isShown) return null;
  const sheet = (
    <Animated.View accessibilityViewIsModal aria-modal style={[StyleSheet.absoluteFill, styles.screen]}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.dim, dimStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          disabled={!isOpen || isLocked}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <GestureDetector gesture={pan} touchAction="none">
        <Animated.View
          pointerEvents={isOpen ? 'auto' : 'none'}
          onLayout={({ nativeEvent }) => {
            const isFirst = height.get() === 0;
            height.set(nativeEvent.layout.height);
            if (!isFirst) return;
            offsetY.set(nativeEvent.layout.height);
            offsetY.set(withTiming(0, { duration: DURATION_MS }));
          }}
          style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.three }, sheetStyle]}>
          <Animated.View style={styles.handle} />
          {children}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );

  if (!isModal) return sheet;
  return (
    <Modal
      visible
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      // Затемнение и выезд рисует сам лист.
      animationType="none"
      onRequestClose={() => {
        if (!isLocked) onClose();
      }}>
      {/* На Android у Modal своё окно, без этой обёртки жесты в нём не работают. */}
      <GestureHandlerRootView style={styles.window}>{sheet}</GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  window: {
    flex: 1,
  },
  screen: {
    justifyContent: 'flex-end',
  },
  dim: {
    backgroundColor: Colors.dim,
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.screen,
    paddingTop: Spacing.two,
    gap: Spacing.two,
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    borderWidth: BorderWidth,
    borderBottomWidth: 0,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  handle: {
    width: Spacing.five,
    height: Spacing.one,
    alignSelf: 'center',
    borderRadius: Radius.full,
    backgroundColor: Colors.border,
  },
});

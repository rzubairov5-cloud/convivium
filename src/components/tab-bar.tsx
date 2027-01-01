import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import type { TabTriggerSlotProps } from 'expo-router/ui';
import type { ComponentRef, ReactNode, Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { Glass, type BlurTarget } from '@/components/glass';
import {
  Colors,
  MaxContentWidth,
  Radius,
  Shadows,
  Spacing,
  TabBar as Size,
} from '@/constants/theme';

function useTabBarBottom() {
  const insets = useSafeAreaInsets();
  return Math.max(Size.bottom, insets.bottom);
}

/** Сколько места оставить внизу экрана, чтобы последняя строка не пряталась под панелью. */
export function useTabBarSpace() {
  return useTabBarBottom() + Size.height + Spacing.four;
}

type TabBarProps = {
  blurTarget: BlurTarget;
  children?: ReactNode;
};

/** Плавающая капсула внизу экрана. */
export function TabBar({ blurTarget, children }: TabBarProps) {
  const bottom = useTabBarBottom();
  return (
    // Мимо капсулы нажатия проходят к экрану под ней.
    <View pointerEvents="box-none" style={[styles.place, { bottom }]}>
      <View role="tablist" style={styles.bar}>
        <Glass blurTarget={blurTarget} />
        {children}
      </View>
    </View>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, 'ref'> & {
  ref?: Ref<ComponentRef<typeof View>>;
  icon: SymbolViewProps['name'];
  label: string;
};

/** Вкладка. Круг под значком есть всегда и только меняет цвет, поэтому ничего не сдвигается. */
export function TabButton({ icon, label, isFocused, style: _, ...props }: TabButtonProps) {
  return (
    <Pressable
      {...props}
      role="tab"
      accessibilityLabel={label}
      aria-selected={isFocused}
      style={styles.slot}>
      <View style={[styles.item, isFocused && styles.itemActive]}>
        <SymbolView
          name={icon}
          size={Size.icon}
          tintColor={isFocused ? Colors.accent : Colors.textSecondary}
        />
      </View>
    </Pressable>
  );
}

/** Круглая розовая кнопка по центру панели. */
export function CameraButton({ isLoading, onPress }: { isLoading: boolean; onPress: () => void }) {
  return (
    <View style={styles.slot}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open camera"
        accessibilityState={{ busy: isLoading, disabled: isLoading }}
        disabled={isLoading}
        onPress={onPress}
        style={({ pressed }) => [styles.camera, pressed && styles.pressed]}>
        {isLoading ? <ActivityIndicator color={Colors.onAccent} /> : <CameraIcon />}
      </Pressable>
    </View>
  );
}

/** Свой значок: в системных наборах нет тёмной камеры с объективом другого цвета. */
function CameraIcon() {
  return (
    <Svg width={28} height={28} viewBox="0 0 28 28">
      <Path
        d="M10.2 5h7.6c.7 0 1.3.3 1.7.9L20.8 8H23a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3h2.2l1.3-2.1c.4-.6 1-.9 1.7-.9z"
        fill={Colors.onAccent}
      />
      <Circle cx={14} cy={15.2} r={4.4} fill={Colors.accent} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  place: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: Spacing.screen,
  },
  bar: {
    width: '100%',
    maxWidth: MaxContentWidth,
    height: Size.height,
    alignSelf: 'center',
    flexDirection: 'row',
    borderRadius: Radius.full,
    boxShadow: Shadows.floating,
  },
  // Три места одинаковой ширины.
  slot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  item: {
    width: Size.item,
    height: Size.item,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemActive: {
    backgroundColor: Colors.accentSoft,
  },
  camera: {
    width: Size.camera,
    height: Size.camera,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.accent,
    boxShadow: Shadows.accent,
  },
  pressed: {
    opacity: 0.7,
  },
});

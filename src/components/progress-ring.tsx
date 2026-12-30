import { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const SIZE = 36;
const STROKE = 4;
const RADIUS = (SIZE - STROKE) / 2;
const LENGTH = 2 * Math.PI * RADIUS;

/** Маленький белый круг, который заполняется от 0 до 100%. */
export function ProgressRing({ percent }: { percent: number }) {
  const shown = useSharedValue(percent);

  useEffect(() => {
    // Данные приходят рывками, а круг догоняет их плавно.
    shown.set(withTiming(percent, { duration: 200 }));
  }, [percent, shown]);

  // Штрих длиной во весь круг сдвигаем так, чтобы видна была только пройденная часть.
  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: LENGTH * (1 - shown.get() / 100),
  }));

  return (
    <Svg width={SIZE} height={SIZE} style={styles.svg}>
      <Circle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        stroke="rgba(255, 255, 255, 0.35)"
        strokeWidth={STROKE}
        fill="none"
      />
      <AnimatedCircle
        cx={SIZE / 2}
        cy={SIZE / 2}
        r={RADIUS}
        stroke="#ffffff"
        strokeWidth={STROKE}
        strokeDasharray={[LENGTH, LENGTH]}
        animatedProps={animatedProps}
        fill="none"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  svg: {
    // Круг начинается справа, а нам нужно, чтобы заполнение шло сверху.
    transform: [{ rotate: '-90deg' }],
  },
});

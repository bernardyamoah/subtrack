import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/theme';
import { border, elevation, motion, radius } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

const out = Easing.bezier(...motion.easing.out);

type Props = {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  fill?: string;
  outline?: string;
  shadow?: string;
  accessibilityLabel?: string;
};

/**
 * The Mood A surface: ink outline, hard offset shadow, and a press that drops
 * the element onto its shadow (120ms down, 160ms up). No scale.
 */
export function PressCard({ children, onPress, style, fill, outline, shadow, accessibilityLabel }: Props) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const pressed = useSharedValue(0);

  const animated = useAnimatedStyle(() => ({
    transform: [{ translateY: reduce ? 0 : pressed.value * elevation.offset }],
    boxShadow: `0 ${elevation.offset * (1 - pressed.value)}px 0 ${shadow ?? c.shadow}`,
  }));

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        haptic.press();
        pressed.value = withTiming(1, { duration: motion.press, easing: out });
      }}
      onPressOut={() => (pressed.value = withTiming(0, { duration: motion.release, easing: out }))}>
      <Animated.View
        style={[
          {
            backgroundColor: fill ?? c.surface,
            borderColor: outline ?? c.line,
            borderWidth: border.width,
            borderRadius: radius.md,
            borderCurve: 'continuous',
          },
          animated,
          style,
        ]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

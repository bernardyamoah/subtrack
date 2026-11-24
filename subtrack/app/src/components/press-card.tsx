import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/theme';
import { motion, radius } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

const out = Easing.bezier(...motion.easing.out);

type Props = {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  fill?: string;
  /** Optional 1 px edge. Ink surfaces are flat by default. */
  outline?: string;
  /** Ignored in Ink (no hard shadows). Kept so older call sites compile. */
  shadow?: string;
  accessibilityLabel?: string;
  /** Grow the touch area past the visual (a 40 px control reaches 48). */
  hitSlop?: number;
  disabled?: boolean;
};

/**
 * A flat Ink surface that answers a press: scale to 0.97 in 120 ms, back in 160 ms, ease-out.
 * Under reduced motion the scale is skipped; the haptic still fires.
 */
export function PressCard({ children, onPress, style, fill, outline, accessibilityLabel, hitSlop, disabled }: Props) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const pressed = useSharedValue(0);

  const animated = useAnimatedStyle(() => ({
    transform: [{ scale: reduce ? 1 : 1 - pressed.value * (1 - motion.pressScale) }],
  }));

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      hitSlop={hitSlop}
      accessibilityState={disabled ? { disabled: true } : undefined}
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
            borderRadius: radius.lg,
            borderCurve: 'continuous',
          },
          outline && outline !== 'transparent' ? { borderWidth: 1, borderColor: outline } : null,
          animated,
          style,
        ]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

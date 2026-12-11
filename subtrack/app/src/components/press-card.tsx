import type { ComponentProps, ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/theme';
import { motion, radius } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

const out = Easing.bezier(...motion.easing.out);
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Scale to 0.97 under the finger in 120 ms, back in 160 ms, ease-out. Nothing under reduced motion. */
export function usePressScale() {
  const reduce = useReducedMotion();
  const pressed = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : 1 - pressed.get() * (1 - motion.pressScale) }] }));
  return {
    style,
    onPressIn: () => pressed.set(withTiming(1, { duration: motion.press, easing: out })),
    onPressOut: () => pressed.set(withTiming(0, { duration: motion.release, easing: out })),
  };
}

/** A bare Pressable with the press scale: no surface, no haptic (the caller picks its own). Style takes animated styles. */
export function ScalePress({ style, ...props }: Omit<PressableProps, 'style'> & { style?: ComponentProps<typeof AnimatedPressable>['style'] }) {
  const press = usePressScale();
  return <AnimatedPressable {...props} onPressIn={press.onPressIn} onPressOut={press.onPressOut} style={[style, press.style]} />;
}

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
} & Pick<PressableProps, 'onLongPress' | 'delayLongPress' | 'accessibilityRole' | 'accessibilityState' | 'accessibilityActions' | 'onAccessibilityAction'>;

/**
 * A flat Ink surface that answers a press: scale to 0.97 in 120 ms, back in 160 ms, ease-out.
 * Under reduced motion the scale is skipped; the haptic still fires.
 */
export function PressCard({ children, onPress, style, fill, outline, accessibilityLabel, hitSlop, disabled, accessibilityRole, accessibilityState, ...rest }: Props) {
  const { c } = useTheme();
  const press = usePressScale();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      hitSlop={hitSlop}
      accessibilityState={disabled ? { ...accessibilityState, disabled: true } : accessibilityState}
      accessibilityRole={accessibilityRole ?? (onPress ? 'button' : undefined)}
      accessibilityLabel={accessibilityLabel}
      {...rest}
      onPressIn={() => {
        haptic.press();
        press.onPressIn();
      }}
      onPressOut={press.onPressOut}>
      <Animated.View
        style={[
          {
            backgroundColor: fill ?? c.aSurface,
            borderRadius: radius.lg,
            borderCurve: 'continuous',
          },
          outline && outline !== 'transparent' ? { borderWidth: 1, borderColor: outline } : null,
          press.style,
          style,
        ]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

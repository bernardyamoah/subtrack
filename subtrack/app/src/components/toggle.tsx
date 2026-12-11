import { Pressable } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useDerivedValue, useReducedMotion, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/theme';
import { accent, motion } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

const out = Easing.bezier(...motion.easing.out);
const W = 46;
const H = 28;
const PAD = 2;
const KNOB = H - PAD * 2;

/**
 * Off: a `fill` track. On: `ink` in light; `sun` with an `onSun` thumb in dark. The knob slides and the
 * track recolours in 200 ms ease-out, no bounce (toggles are used too often to bounce). Reduced motion:
 * the colour still fades, the knob jumps.
 */
export function Toggle({ value, onChange, label, disabled, aave }: { value: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; /** The Aave look: violet when on, flat knob. */ aave?: boolean }) {
  const { c, mode } = useTheme();
  const reduce = useReducedMotion();
  const dark = mode === 'dark';
  const offTrack = aave ? c.aBorder : c.fill;
  const onTrack = aave ? c.aViolet : dark ? accent.sun : c.ink;
  const offKnob = '#FFFFFF';
  const onKnob = aave ? '#FFFFFF' : dark ? accent.onSun : '#FFFFFF';
  const t = useDerivedValue(() => withTiming(value ? 1 : 0, { duration: motion.base, easing: out }), [value]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(t.get(), [0, 1], [offTrack, onTrack]) }));
  const knob = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(t.get(), [0, 1], [offKnob, onKnob]),
    transform: [{ translateX: (reduce ? (value ? 1 : 0) : t.get()) * (W - KNOB - PAD * 2) }],
  }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      hitSlop={10}
      onPress={() => {
        haptic.select();
        onChange(!value);
      }}
      style={{ opacity: disabled ? 0.4 : 1 }}>
      <Animated.View style={[{ width: W, height: H, borderRadius: H / 2, padding: PAD, justifyContent: 'center' }, track]}>
        <Animated.View style={[{ width: KNOB, height: KNOB, borderRadius: KNOB / 2, boxShadow: aave ? undefined : '0 1px 2px rgba(17,17,19,0.18)' }, knob]} />
      </Animated.View>
    </Pressable>
  );
}

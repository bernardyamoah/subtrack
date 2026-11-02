import { Pressable } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useDerivedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/theme';
import { accent, border, motion } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

const out = Easing.bezier(...motion.easing.out);

/** Knob slides 200ms ease-out, no bounce: toggles are used too often to bounce. */
export function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  const { c } = useTheme();
  const t = useDerivedValue(() => withTiming(value ? 1 : 0, { duration: motion.base, easing: out }), [value]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: t.value * 22 }] }));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      hitSlop={8}
      onPress={() => {
        haptic.select();
        onChange(!value);
      }}
      style={{
        width: 52,
        height: 30,
        borderRadius: 15,
        padding: 2,
        borderWidth: border.width,
        borderColor: c.line,
        backgroundColor: value ? accent.mint : c.paper2,
        justifyContent: 'center',
      }}>
      <Animated.View style={[{ width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFFFFF', borderWidth: border.width, borderColor: accent.lineOnAccent }, knob]} />
    </Pressable>
  );
}

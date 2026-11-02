import { useState } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, border } from '@/theme/tokens';

const out = Easing.bezier(0.23, 1, 0.32, 1);

/**
 * A segmented switch whose sun pill slides to the chosen option (200ms ease-out), so the
 * change reads as one thing moving rather than one pill vanishing and another appearing.
 * The pill is absolute and childless, so animating its left and width costs no layout.
 * Reduced motion: it moves without the slide.
 */
export function Segmented<T extends string>({ options, value, onChange, fill, style }: { options: readonly T[]; value: T; onChange: (v: T) => void; fill?: boolean; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const [boxes, setBoxes] = useState<Record<string, { x: number; w: number }>>({});
  const at = boxes[value];
  const pill = useAnimatedStyle(() => {
    if (!at) return { opacity: 0 };
    const t = { duration: reduce ? 0 : 200, easing: out };
    // Options are measured from the outer edge; the pill is placed from inside the border.
    return { opacity: 1, left: withTiming(at.x - border.width, t), width: withTiming(at.w, t) };
  });

  return (
    <View accessibilityRole="tablist" style={[{ flexDirection: 'row', padding: 3, gap: 2, borderRadius: 999, backgroundColor: c.paper2, borderWidth: border.width, borderColor: c.line }, style]}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 3, bottom: 3, borderRadius: 999, backgroundColor: accent.sun, borderWidth: border.width, borderColor: accent.lineOnAccent }, pill]} />
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              setBoxes((b) => (b[o]?.x === x && b[o]?.w === width ? b : { ...b, [o]: { x, w: width } }));
            }}
            onPress={() => {
              if (on) return;
              haptic.select();
              onChange(o);
            }}
            style={{ flex: fill ? 1 : undefined, alignItems: 'center', paddingVertical: fill ? 8 : 6, paddingHorizontal: fill ? 4 : 10, borderRadius: 999 }}>
            {/* One line always: a long option ("Subscriptions") shrinks a little rather than wrapping. */}
            <Text variant="label" color={on ? accent.onAccent : c.ink} style={fill ? { fontSize: 13 } : undefined} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {o}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

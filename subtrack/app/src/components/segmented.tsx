import { useEffect, useRef, useState } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, motion, radius } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);
const PAD = 3;

/**
 * Ink segmented control (DESIGN.md › Segmented): a `fill` pill track; the selected thumb is `surface` with a
 * small shadow in light, `heroFill` in dark. The thumb slides by transform in 200 ms ease-out; it is
 * absolute and childless, so its width can follow the option without re-laying-out anything. It lands
 * in place without sliding the first time it's measured. Reduced motion: it jumps.
 * `tone` is kept so Mood A call sites compile; Ink has one look.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  fill,
  small,
  style,
  aave,
}: {
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
  fill?: boolean;
  /** Mood A: no longer changes the look. */
  tone?: 'sun' | 'dark';
  /** Compact: for the end of a settings row. */
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  /** The Aave look: `aFill` track, flat thumb, Geist 500. */
  aave?: boolean;
}) {
  const { c, mode } = useTheme();
  const reduce = useReducedMotion();
  const [boxes, setBoxes] = useState<Record<string, { x: number; w: number }>>({});
  const at = boxes[value];
  const x = useSharedValue(0);
  const w = useSharedValue(0);
  const placed = useRef(false);

  useEffect(() => {
    if (!at) return;
    if (!placed.current || reduce) {
      placed.current = true;
      x.set(at.x);
      w.set(at.w);
      return;
    }
    const t = { duration: motion.base, easing: out };
    x.set(withTiming(at.x, t));
    w.set(withTiming(at.w, t));
  }, [at, reduce, x, w]);

  const thumb = useAnimatedStyle(() => ({ opacity: w.get() > 0 ? 1 : 0, width: w.get(), transform: [{ translateX: x.get() }] }));
  const dark = mode === 'dark';
  // 44 high with the track's padding (DESIGN.md › Mobile layout › Segmented); compact 32 at the end of a row.
  const h = small ? 26 : 38;

  return (
    <View accessibilityRole="tablist" style={[{ flexDirection: 'row', padding: PAD, borderRadius: radius.pill, backgroundColor: aave ? c.aFill : c.fill }, style]}>
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', left: 0, top: PAD, height: h, borderRadius: radius.pill, backgroundColor: aave ? (dark ? c.aBorder : c.aCanvas) : dark ? c.heroFill : c.surface, boxShadow: dark || aave ? undefined : '0 1px 3px rgba(17,17,19,0.10)' }, thumb]}
      />
      {options.map((o) => {
        const on = o === value;
        return (
          <Pressable
            key={o}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onLayout={(e) => {
              const { x: ox, width } = e.nativeEvent.layout;
              setBoxes((b) => (b[o]?.x === ox && b[o]?.w === width ? b : { ...b, [o]: { x: ox, w: width } }));
            }}
            onPress={() => {
              if (on) return;
              haptic.select();
              onChange(o);
            }}
            style={{ flex: fill ? 1 : undefined, height: h, alignItems: 'center', justifyContent: 'center', paddingHorizontal: fill ? 6 : small ? 10 : 14 }}>
            {/* One line always: a long option ("Subscriptions") shrinks a little rather than wrapping. */}
            <Text
              variant={small ? 'caption' : 'body'}
              color={aave ? (on ? c.aText : c.aText2) : on ? c.ink : c.inkSoft}
              style={{ fontFamily: on && !aave ? fonts.bodySemi : fonts.body }}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.8}>
              {o}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

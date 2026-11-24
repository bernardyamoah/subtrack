import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, type SharedValue, useAnimatedProps, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/text';
import { cediShort } from '@/domain/money';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, fonts, motion } from '@/theme/tokens';

/** `color` is kept for Mood A call sites; Ink draws every slice in one hue (DESIGN.md › Charts). */
export type Slice = { key: string; label: string; value: number; color: string };

const APath = Animated.createAnimatedComponent(Path);
const out = Easing.bezier(...motion.easing.out);
const GAP = 0.03; // radians between segments
const LIFT = 6; // how far a selected segment moves out
/** Opacity of the base hue by rank, after the one `sun` slice: 100 / 70 / 45 / 28 / 16 %. */
const STEPS = [1, 0.7, 0.45, 0.28, 0.16];

/** A ring segment from angle a0 to a1 (radians, 0 = 12 o'clock), pushed out along its middle by `o`. */
function arc(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number, o: number) {
  'worklet';
  const mid = (a0 + a1) / 2;
  const dx = Math.sin(mid) * o;
  const dy = -Math.cos(mid) * o;
  const p = (r: number, a: number) => `${cx + dx + Math.sin(a) * r} ${cy + dy - Math.cos(a) * r}`;
  const large = a1 - a0 > Math.PI ? 1 : 0;
  if (a1 - a0 <= 0.0001) return '';
  return `M ${p(r1, a0)} A ${r1} ${r1} 0 ${large} 1 ${p(r1, a1)} L ${p(r0, a1)} A ${r0} ${r0} 0 ${large} 0 ${p(r0, a0)} Z`;
}

/** One segment: draws in with the ring, eases outward when selected. */
function Segment({ c0, c1, color, opacity, size, on, sweep }: { c0: number; c1: number; color: string; opacity: number; size: number; on: boolean; sweep: SharedValue<number> }) {
  const reduce = useReducedMotion();
  const lift = useDerivedValue(() => (reduce ? (on ? LIFT : 0) : withTiming(on ? LIFT : 0, { duration: motion.base, easing: out })), [on, reduce]);
  const r1 = size / 2 - LIFT - 2;
  const r0 = r1 * 0.62;
  const props = useAnimatedProps(() => {
    // The whole ring draws clockwise from the top; each segment only shows the part the sweep has reached.
    const end = Math.PI * 2 * sweep.get();
    const a0 = Math.min(c0, end);
    const a1 = Math.min(c1, end);
    return { d: arc(size / 2, size / 2, r0, r1, a0 + GAP / 2, Math.max(a0 + GAP / 2, a1 - GAP / 2), lift.get()) };
  });
  return <APath animatedProps={props} fill={color} fillOpacity={opacity} />;
}

/**
 * Donut by category with its legend, single hue (DESIGN.md › Charts): slices are `ink` at stepped opacity by
 * size (`heroInk` with `onInk`), and the selected slice, or the largest when none is, is `sun`. The legend
 * is a list ordered largest first with the amount, no colour key beyond a small swatch in the same step.
 * Tapping a segment or a legend row selects it: the segment eases out and the centre shows its share. Tap
 * again for the total. The ring draws in once (300 ms) when it first appears.
 */
export function CategoryDonut({
  slices,
  selected,
  onSelect,
  size = 156,
  centre,
  onInk,
}: {
  slices: Slice[];
  selected: number | null;
  onSelect: (i: number | null) => void;
  size?: number;
  centre: { value: string; label: string };
  onInk?: boolean;
}) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const base = onInk ? c.heroInk : c.ink;
  const soft = onInk ? c.heroSoft : c.inkSoft;
  const total = slices.reduce((n, s) => n + s.value, 0) || 1;
  const sweep = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) sweep.set(withTiming(1, { duration: motion.surface, easing: out }));
  }, [reduce, sweep]);

  // Largest first; the sun slice is the selected one, else the largest. The rest step down in opacity.
  const order = slices.map((_, i) => i).sort((a, b) => slices[b].value - slices[a].value);
  const sunIndex = selected ?? order[0];
  const paint: { color: string; opacity: number }[] = [];
  let step = 0;
  for (const i of order) {
    if (i === sunIndex) paint[i] = { color: accent.sun, opacity: 1 };
    else paint[i] = { color: base, opacity: STEPS[Math.min(step++, STEPS.length - 1)] };
  }

  const sel = selected === null ? null : slices[selected];
  const toggle = (i: number) => {
    haptic.select();
    onSelect(selected === i ? null : i);
  };
  // Start and end angle of each segment, clockwise from 12 o'clock, in the order given.
  const ends = slices.map((_, i) => (slices.slice(0, i + 1).reduce((n, s) => n + s.value, 0) / total) * Math.PI * 2);
  const angles = ends.map((e, i) => [i ? ends[i - 1] : 0, e] as const);

  // Which segment is under a tap: angle from the centre, clockwise from 12 o'clock.
  const hit = (x: number, y: number) => {
    const dx = x - size / 2;
    const dy = y - size / 2;
    const r = Math.hypot(dx, dy);
    const r1 = size / 2 - LIFT - 2;
    if (r < r1 * 0.62 - 4 || r > r1 + LIFT + 4) return;
    const a = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2);
    const i = angles.findIndex(([a0, a1]) => a >= a0 && a < a1);
    if (i >= 0) toggle(i);
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Pressable
        onPress={(e) => hit(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        accessibilityLabel={`Spending by category. ${order.map((i) => `${slices[i].label} ${Math.round((slices[i].value / total) * 100)} percent`).join(', ')}`}
        style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          {slices.map((s, i) => (
            <Segment key={s.key} c0={angles[i][0]} c1={angles[i][1]} color={paint[i].color} opacity={paint[i].opacity} size={size} on={i === selected} sweep={sweep} />
          ))}
        </Svg>
        <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View key={sel?.key ?? 'total'} entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(100)} style={{ alignItems: 'center', paddingHorizontal: 8 }}>
            <Text variant="heading" color={base}>
              {sel ? `${Math.round((sel.value / total) * 100)}%` : centre.value}
            </Text>
            <Text variant="micro" color={soft} numberOfLines={1}>
              {sel ? sel.label : centre.label}
            </Text>
          </Animated.View>
        </View>
      </Pressable>
      <View style={{ flex: 1, gap: 2 }}>
        {order.map((i) => {
          const s = slices[i];
          const on = i === selected;
          return (
            <Pressable
              key={s.key}
              onPress={() => toggle(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${s.label}, ${cediShort(s.value)}`}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, paddingHorizontal: 6, marginHorizontal: -6, borderRadius: 8, backgroundColor: pressed || on ? (onInk ? c.heroFill : c.fill) : 'transparent' })}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: paint[i].color, opacity: paint[i].opacity }} />
              <Text variant="caption" color={base} style={{ flex: 1 }} numberOfLines={1}>
                {s.label}
              </Text>
              <Text variant="caption" color={base} style={{ fontFamily: fonts.bodySemi }}>
                {cediShort(s.value)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

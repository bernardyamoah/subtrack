import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, type SharedValue, useAnimatedProps, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Text } from '@/components/text';
import { cediShort } from '@/domain/money';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { border, motion } from '@/theme/tokens';

export type Slice = { key: string; label: string; value: number; color: string };

const APath = Animated.createAnimatedComponent(Path);
const out = Easing.bezier(...motion.easing.out);
const GAP = 0.025; // radians between segments
const LIFT = 7; // how far a selected segment moves out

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

/** One segment: sweeps in with the ring, eases outward when selected, dims when another is. */
function Segment({ c0, c1, color, line, size, on, dim, sweep }: { c0: number; c1: number; color: string; line: string; size: number; on: boolean; dim: boolean; sweep: SharedValue<number> }) {
  const reduce = useReducedMotion();
  const lift = useDerivedValue(() => (reduce ? (on ? LIFT : 0) : withSpring(on ? LIFT : 0, { duration: 320, dampingRatio: 0.8 })), [on, reduce]);
  const fade = useDerivedValue(() => withTiming(dim ? 0.35 : 1, { duration: motion.fast, easing: out }), [dim]);
  const r1 = size / 2 - LIFT - 2;
  const r0 = r1 * 0.58;
  const props = useAnimatedProps(() => {
    // The whole ring draws clockwise from the top; each segment only shows the part the sweep has reached.
    const end = Math.PI * 2 * sweep.get();
    const a0 = Math.min(c0, end);
    const a1 = Math.min(c1, end);
    return { d: arc(size / 2, size / 2, r0, r1, a0 + GAP / 2, Math.max(a0 + GAP / 2, a1 - GAP / 2), lift.get()), opacity: fade.get() };
  });
  return <APath animatedProps={props} fill={color} stroke={line} strokeWidth={2} strokeLinejoin="round" />;
}

/**
 * Donut by category with its legend. Tapping a segment or a legend row selects it: the
 * segment eases out, the others dim, and the centre crossfades to its share. Tap again
 * for the total. The ring sweeps in once when it first appears.
 */
export function CategoryDonut({ slices, selected, onSelect, size = 156, centre }: { slices: Slice[]; selected: number | null; onSelect: (i: number | null) => void; size?: number; centre: { value: string; label: string } }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const total = slices.reduce((n, s) => n + s.value, 0) || 1;
  const sweep = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) sweep.set(withDelay(120, withTiming(1, { duration: 700, easing: out })));
  }, [reduce, sweep]);

  const sel = selected === null ? null : slices[selected];
  const toggle = (i: number) => {
    haptic.select();
    onSelect(selected === i ? null : i);
  };
  // Start and end angle of each segment, clockwise from 12 o'clock.
  const ends = slices.map((_, i) => (slices.slice(0, i + 1).reduce((n, s) => n + s.value, 0) / total) * Math.PI * 2);
  const angles = ends.map((e, i) => [i ? ends[i - 1] : 0, e] as const);

  // Which segment is under a tap: angle from the centre, clockwise from 12 o'clock.
  const hit = (x: number, y: number) => {
    const dx = x - size / 2;
    const dy = y - size / 2;
    const r = Math.hypot(dx, dy);
    const r1 = size / 2 - LIFT - 2;
    if (r < r1 * 0.58 - 4 || r > r1 + LIFT + 4) return;
    const a = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2);
    const i = angles.findIndex(([a0, a1]) => a >= a0 && a < a1);
    if (i >= 0) toggle(i);
  };

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
      <Pressable
        onPress={(e) => hit(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        accessibilityLabel={`Spending by category. ${slices.map((s) => `${s.label} ${Math.round((s.value / total) * 100)} percent`).join(', ')}`}
        style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          {slices.map((s, i) => (
            <Segment key={s.key} c0={angles[i][0]} c1={angles[i][1]} color={s.color} line={c.line} size={size} on={i === selected} dim={selected !== null && i !== selected} sweep={sweep} />
          ))}
        </Svg>
        <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View key={sel?.key ?? 'total'} entering={FadeIn.duration(motion.fast)} exiting={FadeOut.duration(100)} style={{ alignItems: 'center' }}>
            <Text variant="name" style={{ fontSize: 17, fontVariant: ['tabular-nums'] }}>
              {sel ? `${Math.round((sel.value / total) * 100)}%` : centre.value}
            </Text>
            <Text variant="label" soft style={{ fontSize: 11 }} numberOfLines={1}>
              {sel ? sel.label : centre.label}
            </Text>
          </Animated.View>
        </View>
      </Pressable>
      <View style={{ flex: 1, gap: 4 }}>
        {slices.map((s, i) => {
          const on = i === selected;
          return (
            <Pressable
              key={s.key}
              onPress={() => toggle(i)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${s.label}, ₵${s.value} a month`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 6, marginHorizontal: -6, borderRadius: 8, backgroundColor: on ? c.paper2 : 'transparent', opacity: selected === null || on ? 1 : 0.5 }}>
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: s.color, borderWidth: border.soft, borderColor: c.line }} />
              <Text variant="detail" style={{ flex: 1 }} numberOfLines={1}>
                {s.label}
              </Text>
              <Text variant="label" style={{ fontVariant: ['tabular-nums'] }}>
                {cediShort(s.value)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

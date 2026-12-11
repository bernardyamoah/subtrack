import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Pressable, View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedProps, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { arcAt, type Arc } from '@/domain/rings';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { motion as tokens } from '@/theme/tokens';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const out = Easing.bezier(...tokens.easing.out);
// The drawing runs PAD past the ring so a projected arc (4 out, 6 thicker) isn't clipped.
const PAD = 8;
// How far past the stroke's edges a tap still picks an arc.
const BAND = 16;

/** `label` is what a screen reader hears for the arc: "<name>, <amount>". */
export type RingArc = Arc & { key: string; color: string; label?: string };

/**
 * One arc on its own layer, so it can project: while `focus` is 1 the layer scales out until the arc sits 4 further
 * out and draws 6 thicker; at -1 it dims to 0.35. 200 ms ease-out; reduced motion keeps the dim only. A `delay`
 * fades it in after that long (the plan ring's stagger).
 */
function ArcLayer({ arc, o, r, width, delay, focus, reduce }: { arc: RingArc; o: number; r: number; width: number; delay: number | null; focus: -1 | 0 | 1; reduce: boolean }) {
  const len = 2 * Math.PI * r;
  const s = (r + 4) / r;
  const shown = useSharedValue(delay === null ? 1 : 0);
  useEffect(() => {
    if (delay !== null) shown.set(withDelay(delay, withTiming(1, { duration: tokens.base, easing: out })));
  }, [shown, delay]);
  const t = useDerivedValue(() => withTiming(focus === 1 && !reduce ? 1 : 0, { duration: tokens.base, easing: out }), [focus, reduce]);
  const dim = useDerivedValue(() => withTiming(focus === -1 ? 0.35 : 1, { duration: tokens.base, easing: out }), [focus]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get() * dim.get(), transform: [{ scale: 1 + (s - 1) * t.get() }] }));
  // The layer's scale thickens the stroke too, so draw it thinner to land on width + 6. Round caps reach w/2 past each
  // end, so the dash is trimmed by w (for the width it has now) to keep the gaps; a sliver shorter than that is a dot.
  const dash = (w: number) => {
    'worklet';
    const trim = w / len;
    const span = arc.to - arc.from;
    return { strokeWidth: w, strokeDasharray: [Math.max(0.01, (span - trim) * len), len], strokeDashoffset: -len * (arc.from + Math.min(trim, span) / 2) };
  };
  const props = useAnimatedProps(() => dash(width + ((width + 6) / s - width) * t.get()));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0 }, style]}>
      <Svg width={o * 2} height={o * 2}>
        <AnimatedCircle cx={o} cy={o} r={r} stroke={arc.color} {...dash(width)} fill="none" strokeLinecap="round" transform={`rotate(-90 ${o} ${o})`} animatedProps={props} />
      </Svg>
    </Animated.View>
  );
}

type Props = {
  arcs: RingArc[];
  size: number;
  stroke: number;
  motion: 'sweep' | 'stagger';
  /** The picked arc's key, or null for none. With `onSelect`, a tap on an arc picks it; again, or on the middle, clears it. */
  selected?: string | null;
  onSelect?: (key: string | null) => void;
  /** Screen readers hear this as the ring's name when it can be picked from. */
  label?: string;
  children?: ReactNode;
};

/**
 * A ring of round-ended arcs with gaps of canvas between, `children` in the middle. `sweep`: drawn clockwise once on mount, 600 ms
 * ease-out (a canvas-coloured cover pulls back, so only the dash offset animates). `stagger`: each arc fades in 20 ms
 * after the one before. Reduced motion: the whole ring fades in. Taps are found from the touch point (arcAt), not SVG
 * presses, which Android drops; they test the untrimmed segments, so the gaps between arcs still pick the nearest.
 */
export function SegmentRing({ arcs, size, stroke, motion, selected = null, onSelect, label, children }: Props) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const o = size / 2 + PAD;
  const len = 2 * Math.PI * r;
  const p = useSharedValue(reduce || motion !== 'sweep' ? 1 : 0);
  useEffect(() => {
    if (!reduce && motion === 'sweep') p.set(withTiming(1, { duration: 600, easing: out }));
  }, [p, reduce, motion]);
  const cover = useAnimatedProps(() => ({ strokeDashoffset: -len * p.get() }));
  const plain = reduce || motion === 'sweep';
  const on = arcs.some((a) => a.key === selected) ? selected : null;

  const pick = (key: string | null) => {
    if (!onSelect || key === on) return;
    haptic.select();
    onSelect(key);
  };
  // Page coordinates minus the layer's own page offset: locationX is relative to whatever is under the finger on web.
  const layer = useRef<ComponentRef<typeof View>>(null);
  const tap = (e: GestureResponderEvent) => {
    const { pageX, pageY } = e.nativeEvent;
    layer.current?.measure((_x, _y, _w, _h, left, top) => {
      // The layer starts BAND before the ring's box; arcAt works in the box's terms.
      const x = pageX - left - BAND;
      const y = pageY - top - BAND;
      const i = arcAt(arcs, x, y, size / 2, r, stroke / 2 + BAND);
      if (i >= 0) pick(arcs[i].key === on ? null : arcs[i].key);
      else if (Math.hypot(x - size / 2, y - size / 2) < r) pick(null);
    });
  };
  const step = (by: number) => {
    const i = arcs.findIndex((a) => a.key === on);
    const next = i < 0 ? (by > 0 ? 0 : arcs.length - 1) : i + by;
    pick(next < 0 || next >= arcs.length ? null : arcs[next].key);
  };

  return (
    <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View entering={reduce ? FadeIn.duration(200) : undefined} pointerEvents="none" style={{ position: 'absolute', left: -PAD, top: -PAD, width: o * 2, height: o * 2 }}>
        {arcs.map((a, i) => (
          <ArcLayer key={a.key} arc={a} o={o} r={r} width={stroke} delay={plain ? null : i * 20} focus={on === null ? 0 : a.key === on ? 1 : -1} reduce={reduce} />
        ))}
        {motion === 'sweep' && !reduce && (
          <Svg width={o * 2} height={o * 2} style={{ position: 'absolute' }}>
            <AnimatedCircle cx={o} cy={o} r={r} stroke={c.aCanvas} strokeWidth={stroke + 2} fill="none" strokeDasharray={[len, len]} transform={`rotate(-90 ${o} ${o})`} animatedProps={cover} />
          </Svg>
        )}
      </Animated.View>
      {onSelect && (
        <Pressable
          ref={layer}
          onPress={tap}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ text: arcs.find((a) => a.key === on)?.label ?? 'None picked' }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }, ...arcs.map((a) => ({ name: a.key, label: a.label ?? a.key }))]}
          onAccessibilityAction={(e) => {
            const name = e.nativeEvent.actionName;
            if (name === 'increment' || name === 'decrement') step(name === 'increment' ? 1 : -1);
            else pick(name === on ? null : name);
          }}
          style={{ position: 'absolute', left: -BAND, top: -BAND, width: size + 2 * BAND, height: size + 2 * BAND }}
        />
      )}
      {/* A tap on the middle clears the pick; with nothing picked the middle's own presses work. */}
      <Pressable onPress={() => pick(null)} disabled={on === null} accessible={false} style={{ alignItems: 'center' }}>
        {children}
      </Pressable>
    </View>
  );
}

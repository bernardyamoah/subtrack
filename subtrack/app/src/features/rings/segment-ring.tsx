import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import type { Arc } from '@/domain/rings';
import { useTheme } from '@/theme/theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const out = Easing.bezier(0.23, 1, 0.32, 1);

export type RingArc = Arc & { key: string; color: string };

/** One arc that fades in after `delay` (the plan ring's stagger). */
function FadeArc({ arc, o, r, width, delay }: { arc: RingArc; o: number; r: number; width: number; delay: number }) {
  const len = 2 * Math.PI * r;
  const shown = useSharedValue(0);
  useEffect(() => shown.set(withDelay(delay, withTiming(1, { duration: 200, easing: out }))), [shown, delay]);
  const props = useAnimatedProps(() => ({ opacity: shown.get() }));
  return <AnimatedCircle cx={o} cy={o} r={r} stroke={arc.color} strokeWidth={width} fill="none" strokeDasharray={[len * (arc.to - arc.from), len]} strokeDashoffset={-len * arc.from} transform={`rotate(-90 ${o} ${o})`} animatedProps={props} />;
}

/**
 * A ring of flat arcs with gaps of canvas between, `children` in the middle. `sweep`: drawn clockwise once on mount, 600 ms
 * ease-out (a canvas-coloured cover pulls back, so only the dash offset animates). `stagger`: each arc fades in 20 ms
 * after the one before. Reduced motion: the whole ring fades in.
 */
export function SegmentRing({ arcs, size, stroke, motion, children }: { arcs: RingArc[]; size: number; stroke: number; motion: 'sweep' | 'stagger'; children?: ReactNode }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const r = (size - stroke) / 2;
  const o = size / 2;
  const len = 2 * Math.PI * r;
  const p = useSharedValue(reduce || motion !== 'sweep' ? 1 : 0);
  useEffect(() => {
    if (!reduce && motion === 'sweep') p.set(withTiming(1, { duration: 600, easing: out }));
  }, [p, reduce, motion]);
  const cover = useAnimatedProps(() => ({ strokeDashoffset: -len * p.get() }));
  const plain = reduce || motion === 'sweep';
  return (
    <View style={{ width: size, height: size, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View entering={reduce ? FadeIn.duration(200) : undefined} style={{ position: 'absolute', inset: 0 }}>
        <Svg width={size} height={size}>
          {arcs.map((a, i) =>
            plain ? (
              <Circle key={a.key} cx={o} cy={o} r={r} stroke={a.color} strokeWidth={stroke} fill="none" strokeDasharray={[len * (a.to - a.from), len]} strokeDashoffset={-len * a.from} transform={`rotate(-90 ${o} ${o})`} />
            ) : (
              <FadeArc key={a.key} arc={a} o={o} r={r} width={stroke} delay={i * 20} />
            ),
          )}
          {motion === 'sweep' && !reduce && <AnimatedCircle cx={o} cy={o} r={r} stroke={c.aCanvas} strokeWidth={stroke + 2} fill="none" strokeDasharray={[len, len]} transform={`rotate(-90 ${o} ${o})`} animatedProps={cover} />}
        </Svg>
      </Animated.View>
      {children}
    </View>
  );
}

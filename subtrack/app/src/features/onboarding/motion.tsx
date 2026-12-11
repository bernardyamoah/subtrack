import { useEffect, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { motion } from '@/theme/tokens';

type From = { scale?: number; y?: number; rotate?: number };

/**
 * Pops its child in once on mount: from `from` (scale, rise, turn) to rest on a spring (damping ratio 0.8), after
 * `delay` ms, with opacity. `rotate` settles on `turn` degrees. Reduced motion: a plain fade.
 */
export function Pop({ delay = 0, from = { scale: 0.6 }, turn = 0, style, children }: { delay?: number; from?: From; turn?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(0);
  const o = useSharedValue(0);
  useEffect(() => {
    o.set(withDelay(delay, withTiming(1, { duration: motion.base })));
    p.set(reduce ? 1 : withDelay(delay, withSpring(1, { dampingRatio: 0.8, duration: 450 })));
  }, [delay, reduce, p, o]);
  const s = from.scale ?? 1;
  const y = from.y ?? 0;
  const r = from.rotate ?? turn;
  const anim = useAnimatedStyle(() => ({
    opacity: o.get(),
    transform: [{ translateY: y * (1 - p.get()) }, { scale: s + (1 - s) * p.get() }, { rotate: `${r + (turn - r) * p.get()}deg` }],
  }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

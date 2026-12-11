import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { cancelAnimation, Easing, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { motion } from '@/theme/tokens';

// Onboarding's illustrations run on one clock each: a 0 to 1 loop on the UI thread, read by worklets, so nothing
// re-renders per frame. The loop runs only while the step has focus; reduced motion holds it on a still frame.

/** A looping clock, 0 to 1 every `ms`, while the screen has focus. Reduced motion: held at `rest`, the final frame. */
export function useLoop(ms: number, rest = 1) {
  const reduce = useReducedMotion();
  const t = useSharedValue(reduce ? rest : 0);
  useFocusEffect(
    useCallback(() => {
      if (reduce) return void t.set(rest);
      t.set(0);
      t.set(withRepeat(withTiming(1, { duration: ms, easing: Easing.linear }), -1));
      return () => cancelAnimation(t);
    }, [ms, rest, reduce, t]),
  );
  return t;
}

/** How far `t` is through `a` to `b`, clamped 0 to 1. */
export function span(t: number, a: number, b: number) {
  'worklet';
  return Math.min(1, Math.max(0, (t - a) / (b - a)));
}

/** The app's ease-out, as a plain function for worklets. */
export const easeOut = Easing.bezierFn(...motion.easing.out);
/** Ease-out that overshoots a touch before it settles: a spring's look on a loop clock. */
export const overshoot = Easing.bezierFn(0.34, 1.56, 0.64, 1);

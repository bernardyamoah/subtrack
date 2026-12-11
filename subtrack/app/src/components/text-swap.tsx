import { useLayoutEffect, useState } from 'react';
import { View, type TextStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/theme';
import { fonts, motion } from '@/theme/tokens';

const ease = Easing.bezier(...motion.easing.out);

/**
 * One line of text in a fixed slot (`style.lineHeight` tall, its parent's width, centred) that crossfades when `value`
 * changes: the old line rises 4 out as the new one rises in from 4 below, 180ms ease-out, both driven by one shared
 * progress on the UI thread. No layout animation: the slot never changes size, so nothing around it moves or overlaps.
 * Reduced motion: a 120ms crossfade. Only the current text reaches screen readers.
 */
export function TextSwap({ value, color, style }: { value: string; color?: string; style: TextStyle & { lineHeight: number } }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const [now, setNow] = useState(value);
  const [old, setOld] = useState('');
  if (value !== now) {
    setOld(now);
    setNow(value);
  }
  const p = useSharedValue(1);
  // Before paint, so the new text never shows a frame at full strength.
  useLayoutEffect(() => {
    if (!old) return;
    p.set(0);
    p.set(withTiming(1, { duration: reduce ? 120 : 180, easing: ease }));
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  const rise = reduce ? 0 : 4;
  const inStyle = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: rise * (1 - p.get()) }] }));
  const outStyle = useAnimatedStyle(() => ({ opacity: 1 - p.get(), transform: [{ translateY: -rise * p.get() }] }));
  const text: TextStyle[] = [{ position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center', fontFamily: fonts.regular, color: color ?? c.aText, fontVariant: ['tabular-nums'] }, style];
  return (
    <View style={{ height: style.lineHeight, alignSelf: 'stretch' }}>
      <Animated.Text accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden numberOfLines={1} style={[...text, outStyle]}>
        {old}
      </Animated.Text>
      <Animated.Text numberOfLines={1} style={[...text, inStyle]}>
        {now}
      </Animated.Text>
    </View>
  );
}

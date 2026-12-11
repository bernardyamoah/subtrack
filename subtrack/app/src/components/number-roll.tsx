import { useLayoutEffect, useState } from 'react';
import { Text, View, type TextStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { TextSwap } from '@/components/text-swap';
import { rollCells, rollDir } from '@/domain/number-roll';
import { motion } from '@/theme/tokens';

const ease = Easing.bezier(...motion.easing.out);
const MS = 260;
const STAGGER = 15;

type CellStyle = TextStyle & { lineHeight: number };

/**
 * One character in a clipped cell. Its width comes from an invisible copy of the current character (tabular digits
 * all share one width, so a changed digit never moves the row); the old and new characters are layered over it and
 * slide by `dir` (+1: up) after `delay` ms when the character changes.
 */
function Cell({ ch, dir, delay, color, style }: { ch: string; dir: number; delay: number; color: string; style: CellStyle }) {
  const reduce = useReducedMotion();
  const [now, setNow] = useState(ch);
  const [old, setOld] = useState('');
  if (ch !== now) {
    setOld(now);
    setNow(ch);
  }
  const p = useSharedValue(1);
  useLayoutEffect(() => {
    if (!old) return;
    p.set(0);
    p.set(reduce ? withTiming(1, { duration: 120 }) : withDelay(delay, withTiming(1, { duration: MS, easing: ease })));
  }, [now]); // eslint-disable-line react-hooks/exhaustive-deps
  const h = reduce ? 0 : style.lineHeight * 0.7 * dir;
  const inStyle = useAnimatedStyle(() => ({ opacity: p.get(), transform: [{ translateY: h * (1 - p.get()) }] }));
  const outStyle = useAnimatedStyle(() => ({ opacity: 1 - p.get(), transform: [{ translateY: -h * p.get() }] }));
  const text: TextStyle[] = [style, { color, fontVariant: ['tabular-nums'] }];
  return (
    <View style={{ height: style.lineHeight, overflow: 'hidden' }}>
      <Text style={[...text, { opacity: 0 }]}>{now}</Text>
      <Animated.Text style={[...text, { position: 'absolute', left: 0, top: 0 }, outStyle]}>{old}</Animated.Text>
      <Animated.Text style={[...text, { position: 'absolute', left: 0, top: 0 }, inStyle]}>{now}</Animated.Text>
    </View>
  );
}

/**
 * A money figure whose changed digits roll: going up, the old digit slides up and out as the new one comes up from
 * below; going down, the other way. Unchanged characters hold still; changes ripple in from the right, 15ms apart,
 * 260ms ease-out, on the UI thread. Centred in its parent; no layout animation. Hidden amounts ("••••") crossfade.
 * Reduced motion: changed characters crossfade. `style` needs a `lineHeight`. Screen readers hear the whole figure.
 */
export function NumberRoll({ text, color, style }: { text: string; color: string; style: CellStyle }) {
  // The text before this one, for which way to roll; updated while rendering, as React advises for derived state.
  const [prev, setPrev] = useState(text);
  const [shown, setShown] = useState(text);
  if (text !== shown) {
    setPrev(shown);
    setShown(text);
  }
  if (text.includes('•')) return <TextSwap value={text} color={color} style={style} />;
  const dir = rollDir(prev, text) || 1;
  const cells = rollCells(prev, text);
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={text} style={{ flexDirection: 'row', alignSelf: 'center' }}>
      {cells.map(({ ch, key }, i) => (
        <Cell key={key} ch={ch} dir={dir} delay={(cells.length - 1 - i) * STAGGER} color={color} style={style} />
      ))}
    </View>
  );
}

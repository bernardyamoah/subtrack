import { useEffect, useState } from 'react';
import { TextInput, type TextStyle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedReaction, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { shownAs } from '@/domain/money';
import { playedNow, useFocusPlay } from '@/lib/focus-play';
import { useTheme } from '@/theme/theme';
import { fonts, motion } from '@/theme/tokens';

Animated.addWhitelistedNativeProps({ text: true });
const AnimatedText = Animated.createAnimatedComponent(TextInput);
const out = Easing.bezier(...motion.easing.out);
const DURATION = 600;
// The ink card figure counts up once per app open (DESIGN.md › Motion), not on every mount or tab focus.
let played = false;

type Marks = { prefix: string; suffix: string; group: string; decimal: string };

/** "GH₵ 1,863", "US$ 59.80", "12,99 €", built on the UI thread (no locale APIs there). */
function money(n: number, m: Marks, cents: boolean) {
  'worklet';
  const abs = Math.abs(n);
  const whole = cents ? Math.floor(Math.round(abs * 100) / 100) : Math.round(abs);
  const digits = String(whole);
  let grouped = '';
  for (let i = 0; i < digits.length; i++) grouped += (i > 0 && (digits.length - i) % 3 === 0 ? m.group : '') + digits[i];
  const tail = cents ? `${m.decimal}${String(Math.round(abs * 100) % 100).padStart(2, '0')}` : '';
  return `${n < 0 ? '−' : ''}${m.prefix}${grouped}${tail}${m.suffix}`;
}

// The ink card figure: 40, as Text’s `display`.
const display = { fontFamily: fonts.display, fontSize: 40, letterSpacing: -1.2, lineHeight: 44 } as const;

/**
 * A big total that counts to its value: from 0 the first time a figure shows in this app open (later
 * mounts start on their value), then from the old value whenever it changes (a new month, a range switch,
 * a payment logged). 600ms ease-out, so it lands fast and settles. Defaults to `ink`; pass
 * `color={c.heroInk}` on the ink card. On phones it runs on the UI thread through a read-only text
 * field (no re-render per frame); the web counts with React. Reduced motion or hidden amounts:
 * the number just appears. `replay` (a key, such as the month) counts from 0 again whenever Home's entrance replays
 * (see `useFocusPlay`), in step with the ring.
 */
export function CountUp({ value: cedis, prefix: given, color, style, replay }: { value: number; prefix?: string; color?: string; style?: TextStyle; replay?: string }) {
  // shownAs() reads the currency at call time; the hook re-renders on the eye flip, even under a memoised parent.
  'use no memo';
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const masked = useAmountsHidden();
  // Shown in cedis, or in dollars when Settings says so.
  const as = shownAs();
  const value = cedis * as.factor;
  const marks: Marks = { prefix: given ?? as.prefix, suffix: given !== undefined ? '' : as.suffix, group: as.group, decimal: as.decimal };
  // Cents under 100, like cedi(): a converted currency always, the home one only when the figure has them (₵0.50); never for whole-unit currencies.
  const cents = !as.whole && Math.abs(value) < 100 && (as.factor !== 1 || Math.round(value * 100) % 100 !== 0);
  const key = replay === undefined ? undefined : `count:${replay}`;
  const [from] = useState(() => (reduce || (key === undefined ? played : playedNow(key)) ? value : 0));
  const n = useSharedValue(from);
  useFocusPlay(
    key,
    () => {
      if (reduce || masked) return;
      n.set(0);
      n.set(withTiming(value, { duration: DURATION, easing: out }));
    },
  );
  useEffect(() => {
    // A masked figure doesn't use up the one count of the app open.
    if (!masked) played = true;
    n.set(reduce ? value : withTiming(value, { duration: DURATION, easing: out }));
  }, [value, reduce, n, masked]);

  // Web: Reanimated can't drive a text field's text there, so React counts (one render per frame,
  // only while it moves, and only on the big totals).
  const [shown, setShown] = useState(from);
  useAnimatedReaction(
    () => Math.round(n.get() * 100) / 100,
    (now, before) => {
      if (process.env.EXPO_OS === 'web' && now !== before) scheduleOnRN(setShown, now);
    },
  );
  const props = useAnimatedProps(() => ({ text: money(n.get(), marks, cents), defaultValue: money(n.get(), marks, cents) }) as never);

  const ink = color ?? c.aText;
  const label = money(value, marks, cents);
  // A long figure steps down so it stays on one line inside the ink card (310 wide): 40 up to 12 characters, then 34
  // ("GH₵ 123,456.78").
  const fit: TextStyle = label.length <= 12 ? {} : { fontSize: 34, lineHeight: 40, letterSpacing: -1 };
  if (masked) return <Text variant="display" color={ink} style={style}>{`${marks.prefix}••••${marks.suffix}`}</Text>;
  if (process.env.EXPO_OS === 'web')
    return (
      <Text variant="display" color={ink} style={[fit, style]} numberOfLines={1} accessibilityLabel={label}>
        {money(shown, marks, cents)}
      </Text>
    );
  return (
    <AnimatedText
      editable={false}
      caretHidden
      pointerEvents="none"
      accessibilityLabel={label}
      defaultValue={label}
      animatedProps={props}
      underlineColorAndroid="transparent"
      style={[display, fit, { color: ink, padding: 0, margin: 0, includeFontPadding: false, fontVariant: ['tabular-nums'] }, style]}
    />
  );
}

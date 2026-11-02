import { useEffect, useState } from 'react';
import { TextInput, type TextStyle } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedReaction, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/text';
import { isMasked, shownAs } from '@/domain/money';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

Animated.addWhitelistedNativeProps({ text: true });
const AnimatedText = Animated.createAnimatedComponent(TextInput);
const out = Easing.bezier(0.23, 1, 0.32, 1);
const DURATION = 700;

/** "GH₵ 1,863" (or "US$ 59.80" with cents), built on the UI thread (no locale APIs there). */
function money(n: number, prefix: string, cents: boolean) {
  'worklet';
  const abs = Math.abs(n);
  const whole = cents ? Math.floor(Math.round(abs * 100) / 100) : Math.round(abs);
  const digits = String(whole);
  let grouped = '';
  for (let i = 0; i < digits.length; i++) grouped += (i > 0 && (digits.length - i) % 3 === 0 ? ',' : '') + digits[i];
  const tail = cents ? `.${String(Math.round(abs * 100) % 100).padStart(2, '0')}` : '';
  return `${n < 0 ? '−' : ''}${prefix}${grouped}${tail}`;
}

const display = { fontFamily: fonts.display, fontSize: 40, letterSpacing: -1.5, lineHeight: 44 } as const;

/**
 * A big total that counts to its value: from 0 the first time it shows, then from the old
 * value whenever it changes (a new month, a range switch, a payment logged). 700ms ease-out,
 * so it lands fast and settles. On phones it runs on the UI thread through a read-only text
 * field (no re-render per frame); the web counts with React. Reduced motion or hidden amounts:
 * the number just appears.
 */
export function CountUp({ value: cedis, prefix: given, color, style }: { value: number; prefix?: string; color?: string; style?: TextStyle }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const masked = isMasked();
  // Shown in cedis, or in dollars when Settings says so (with cents under $100, like cedi()).
  const as = shownAs();
  const value = cedis * as.factor;
  const prefix = given ?? as.prefix;
  const cents = as.factor !== 1 && Math.abs(value) < 100;
  const n = useSharedValue(reduce ? value : 0);
  useEffect(() => {
    n.set(reduce ? value : withTiming(value, { duration: DURATION, easing: out }));
  }, [value, reduce, n]);

  // Web: Reanimated can't drive a text field's text there, so React counts (one render per frame,
  // only while it moves, and only on the big totals).
  const [shown, setShown] = useState(reduce ? value : 0);
  useAnimatedReaction(
    () => Math.round(n.get() * 100) / 100,
    (now, before) => {
      if (process.env.EXPO_OS === 'web' && now !== before) scheduleOnRN(setShown, now);
    },
  );
  const props = useAnimatedProps(() => ({ text: money(n.get(), prefix, cents), defaultValue: money(n.get(), prefix, cents) }) as never);

  const ink = color ?? c.ink;
  const label = money(value, prefix, cents);
  if (masked) return <Text variant="display" color={ink} style={style}>{`${prefix}••••`}</Text>;
  if (process.env.EXPO_OS === 'web')
    return (
      <Text variant="display" color={ink} style={style} accessibilityLabel={label}>
        {money(shown, prefix, cents)}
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
      style={[display, { color: ink, padding: 0, margin: 0, includeFontPadding: false, fontVariant: ['tabular-nums'] }, style]}
    />
  );
}

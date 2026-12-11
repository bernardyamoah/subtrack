/**
 * Year of rings (from Insights › Year): twelve month rings for what your plans cost each month, the
 * priciest in danger and this month in violet. The chevrons step through the years; months still to
 * come are projected from each plan's cycle.
 */
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { ARoundButton } from '@/components/aave';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { yearMonths } from '@/domain/year';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, space } from '@/theme/tokens';

const SIZE = 84;
const STROKE = 7;
const R = (SIZE - STROKE) / 2;
// Fixed three-letter names: en-GB's short form says "Sept".
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const name = (m: number, style: 'short' | 'long') => (style === 'short' ? SHORT[m] : new Date(Date.UTC(2000, m, 1)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }));

const LEN = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const out = Easing.bezier(...motion.easing.out);

/** An arc `frac` of the way round from the top, clockwise. A new year grows or shrinks it (300ms ease-out); reduced motion sets it. */
function Arc({ frac, color }: { frac: number; color: string }) {
  const reduce = useReducedMotion();
  const p = useSharedValue(frac);
  useEffect(() => {
    p.set(reduce ? frac : withTiming(frac, { duration: motion.surface, easing: out }));
  }, [frac, reduce, p]);
  // Round caps reach STROKE/2 past each end, so the dash is trimmed by STROKE to end where the month's share does; a
  // sliver shorter than that is a dot. No dot for an empty month.
  const dash = (f: number) => {
    'worklet';
    const trim = STROKE / LEN;
    return { strokeDasharray: [Math.max(0.01, (f - trim) * LEN), LEN], strokeDashoffset: -LEN * (Math.min(trim, f) / 2), strokeOpacity: f > 0.0005 ? 1 : 0 };
  };
  const props = useAnimatedProps(() => dash(p.get()));
  // The first frame draws the starting value too, so it never flashes a full circle.
  return <AnimatedCircle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={color} strokeWidth={STROKE} fill="none" {...dash(frac)} strokeLinecap="round" transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} animatedProps={props} />;
}

/** A round 40 px chevron button. */
function Step({ ios, android, label, onPress, disabled }: { ios: string; android: string; label: string; onPress: () => void; disabled?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: c.aFill, opacity: disabled ? 0.3 : pressed ? 0.7 : 1, alignItems: 'center', justifyContent: 'center' })}>
      <Icon ios={ios as never} android={android as never} size={20} color={c.aText} />
    </Pressable>
  );
}

export default function YearOfRings() {
  'use no memo';
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const hidden = useAmountsHidden();
  const today = useToday();
  const subs = useSubscriptions();
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  // Back no further than the first year a plan was seen charging (nothing before it would count).
  const first = Math.min(Number(today.slice(0, 4)), ...subs.flatMap((s) => (s.since ? [Number(s.since.slice(0, 4))] : [])));
  const months = yearMonths(subs, year, today);
  const sum = months.reduce((n, x) => n + x, 0);
  const max = Math.max(...months);
  // Every month at the most is marked; the headline names it only when there's one.
  const top = max > 0 ? months.flatMap((x, m) => (x === max ? [m] : [])) : [];
  const current = year === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) - 1 : -1;

  return (
    <ScrollView
      key={hidden ? 'hidden' : 'shown'}
      style={{ backgroundColor: c.aCanvas }}
      contentContainerStyle={{ flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 4, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 32, gap: 24 }}>
      <View style={{ height: 44, justifyContent: 'center' }}>
        <ARoundButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
      </View>

      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text accessibilityRole="header" color={c.aText} style={{ flex: 1, fontFamily: fonts.body, fontSize: 28, lineHeight: 34, letterSpacing: -0.6 }}>
            {year}
          </Text>
          <Step ios="chevron.left" android="chevron_left" label={`Previous year, ${year - 1}`} disabled={year <= first} onPress={() => setYear(year - 1)} />
          <Step ios="chevron.right" android="chevron_right" label={`Next year, ${year + 1}`} onPress={() => setYear(year + 1)} />
        </View>
        <Text color={c.aText} style={{ fontFamily: fonts.body, fontSize: 15, lineHeight: 21 }}>
          {cedi(sum)} this year
          {top.length > 0 && <Text color={c.aText3} style={{ fontFamily: fonts.regular }}>{top.length === 1 ? ` · ${name(top[0], 'long')} was the most` : ` · ${top.length} months at ${cedi(max)}`}</Text>}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 24 }}>
        {months.map((amount, m) => {
          const most = max > 0 && amount === max;
          const arc = most ? c.aDanger : m === current ? c.aViolet : c.aText;
          return (
            <View key={m} accessible accessibilityLabel={`${name(m, 'long')}: ${cedi(amount)}`} style={{ width: '33.33%', alignItems: 'center', gap: 8 }}>
              <View style={{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }}>
                <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
                  <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={c.aFill} strokeWidth={STROKE} fill="none" />
                  <Arc frac={amount > 0 ? amount / max : 0} color={arc} />
                </Svg>
                <Text color={m === current ? c.aVioletText : c.aText} style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 18 }}>
                  {name(m, 'short')}
                </Text>
              </View>
              <Text color={most ? c.aDanger : c.aText3} numberOfLines={1} style={{ fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 }}>
                {cedi(amount)}
              </Text>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}

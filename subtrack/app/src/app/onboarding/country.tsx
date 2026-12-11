import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { Flag } from '@/components/flag';
import { Text } from '@/components/text';
import { TextSwap } from '@/components/text-swap';
import { countryStepLabel, nextAfter, setCountrySources } from '@/data/onboarding';
import { getSettings, updateSettings } from '@/data/settings';
import { useSpending } from '@/data/spending';
import { useData } from '@/data/store';
import { country, countryForRegion, currency } from '@/domain/currency';
import { phoneRegion } from '@/domain/region';
import { useLoop } from '@/features/onboarding/timing';
import { OnbScreen } from '@/features/onboarding/screen';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/** The countries offered as chips; "Other" opens the full list. */
const TOP = ['GH', 'NG', 'KE', 'IN', 'GB'];
const SHORT: Record<string, string> = { GB: 'UK' };

// The small coins round the big one: x, y from its centre, as in the design. `cycles`: bobs per 12 s loop (a 3, 4
// or 6 s bob), so each drifts at its own pace and the loop stays seamless.
const COINS = [
  { s: '$', x: -123, y: -88, d: 64, cycles: 3, phase: 0 },
  { s: '€', x: 77, y: -136, d: 44, cycles: 4, phase: 0.3 },
  { s: '₦', x: 134, y: -81, d: 58, cycles: 2, phase: 0.6 },
  { s: 'KSh', x: -115, y: 148, d: 56, cycles: 3, phase: 0.45 },
  { s: '£', x: 29, y: 174, d: 48, cycles: 4, phase: 0.15 },
  { s: '₹', x: 130, y: 143, d: 66, cycles: 2, phase: 0.8 },
];

/** A small coin, bobbing 6 up and down on the loop. */
function Coin({ coin, t }: { coin: (typeof COINS)[number]; t: SharedValue<number> }) {
  const { c } = useTheme();
  const bob = useAnimatedStyle(() => ({ transform: [{ translateY: 6 * Math.sin(2 * Math.PI * (t.get() * coin.cycles + coin.phase)) }] }));
  const size = coin.d * (coin.s.length > 1 ? 0.3 : 0.38);
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: '50%',
          top: '50%',
          marginLeft: coin.x - coin.d / 2,
          marginTop: coin.y - coin.d / 2,
          width: coin.d,
          height: coin.d,
          borderRadius: coin.d / 2,
          backgroundColor: c.aSurface,
          alignItems: 'center',
          justifyContent: 'center',
        },
        bob,
      ]}>
      <Text color={c.aText} style={{ fontFamily: fonts.bodySemi, fontSize: size, lineHeight: size * 1.2 }}>
        {coin.s}
      </Text>
    </Animated.View>
  );
}

/** A chip in the 3 by 2 grid: ink when picked. */
function Chip({ label, code, on, onPress, role = 'radio' }: { label: string; code?: string; on: boolean; onPress: () => void; role?: 'radio' | 'button' }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { checked: on } : undefined}
      accessibilityLabel={label}
      style={({ pressed }) => ({
        flexBasis: '30%',
        flexGrow: 1,
        height: 44,
        borderRadius: radius.pill,
        backgroundColor: on ? c.aInk : c.aFill,
        flexDirection: 'row',
        gap: 6,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 8,
        opacity: pressed ? 0.7 : 1,
      })}>
      {code ? <Flag code={code} size={18} round /> : null}
      <Text variant="body" color={on ? c.aOnInk : c.aText} style={{ fontSize: 15, lineHeight: 20 }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * G03 Where do you pay: the country decides the home currency (every amount is kept in it) and what the app reads
 * there. Picked from the phone's region; the big coin shows its currency; "Other" opens the full list.
 */
export default function Country() {
  const { c } = useTheme();
  // First visit: the phone's region. Coming back from the list: what was picked there.
  const [code, setCode] = useState(() => (getSettings().country !== 'GH' ? getSettings().country : countryForRegion(phoneRegion()).code));
  const listed = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (listed.current) setCode(getSettings().country);
    }, []),
  );
  const place = country(code);
  const money = currency(place.currency);
  const symbol = money.symbol.trim();
  const t = useLoop(12_000, 0);
  const other = !TOP.includes(code);

  return (
    <OnbScreen
      tone="wash"
      back
      step={countryStepLabel(!!place.texts)}
      stageLabel={`${place.name}, ${money.name}`}
      stage={
        <View style={{ flex: 1 }}>
          {COINS.map((coin) => (
            <Coin key={coin.s} coin={coin} t={t} />
          ))}
          <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ width: 160, height: 160, borderRadius: 80, backgroundColor: c.aViolet, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
              <TextSwap value={symbol} color={c.aOnViolet} style={{ fontFamily: fonts.bodySemi, fontSize: symbol.length > 3 ? 40 : 52, lineHeight: 60, letterSpacing: -1.5 }} />
            </View>
          </View>
        </View>
      }
      title="Where do you pay?"
      above={
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TOP.map((k) => (
            <Chip key={k} code={k} label={SHORT[k] ?? country(k).name} on={k === code} onPress={() => setCode(k)} />
          ))}
          <Chip
            role="button"
            label={other ? place.name : 'Other'}
            code={other ? code : undefined}
            on={other}
            onPress={() => {
              listed.current = true;
              router.push({ pathname: '/settings/country', params: { from: 'onboarding', current: code } });
            }}
          />
        </View>
      }
      primary={{
        label: 'Continue',
        onPress: () => {
          // A first run takes the country's currency as home. With amounts already kept (setup run again
          // after a wipe that kept them), home stays and the new currency is shown, converted.
          const kept = useData.getState().subscriptions.length > 0 || useSpending.getState().expenses.length > 0;
          updateSettings(kept ? { country: place.code, showIn: place.currency } : { country: place.code, home: place.currency, showIn: place.currency });
          setCountrySources(!!place.texts);
          router.push(nextAfter('sources'));
        },
      }}
    />
  );
}

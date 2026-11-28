import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, useReducedMotion, withDelay, withTiming } from 'react-native-reanimated';

import { Flag } from '@/components/flag';
import { Icon } from '@/components/icon';
import { CardStack, Dealt, HeroChip, OnboardingStep } from '@/components/onboarding';
import { Text } from '@/components/text';
import { countryStepLabel, nextAfter, setCountrySources } from '@/data/onboarding';
import { getSettings, updateSettings } from '@/data/settings';
import { useSpending } from '@/data/spending';
import { useData } from '@/data/store';
import { country, countryForRegion, currency } from '@/domain/currency';
import { phoneRegion } from '@/domain/region';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { motion, radius } from '@/theme/tokens';

/** The countries offered without opening the full list. The one you're in joins them if it isn't here. */
const SHORTLIST = ['GH', 'NG', 'KE'];

/** What works there, as the card's chips: wallets and banks by text, bank apps, Gmail everywhere. */
const out = Easing.bezier(...motion.easing.out);
const MARK_H = 44; // the display line, so the mark rolls a full line through its slot

/**
 * M1 (BRIEF.md › O, stack stories): the currency mark rolls up into its slot, masked by it. On entering the step it
 * comes in at 80 ms (240 ms); a new pick rolls the old mark up and out and the new one in, 180 ms each.
 * Reduced motion: a fade.
 */
function roll(delay: number, reduce: boolean) {
  const entering = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: reduce ? 0 : MARK_H }] },
      animations: {
        opacity: withDelay(delay, withTiming(1, { duration: motion.fast, easing: out })),
        transform: [{ translateY: withDelay(delay, withTiming(0, { duration: delay ? motion.move : 180, easing: out })) }],
      },
    };
  };
  const exiting = () => {
    'worklet';
    return {
      initialValues: { opacity: 1, transform: [{ translateY: 0 }] },
      animations: {
        opacity: withTiming(0, { duration: motion.fast, easing: out }),
        transform: [{ translateY: withTiming(reduce ? 0 : -MARK_H, { duration: 180, easing: out }) }],
      },
    };
  };
  return { entering, exiting };
}

const works = (code: string) => {
  const c = country(code);
  const what = c.texts ? (c.code === 'GH' ? ['MoMo', 'Banks'] : ['Banks']) : c.alerts ? ['Bank apps'] : [];
  return [...what, 'Gmail'];
};
const mark = (code: string) => currency(country(code).currency).symbol.trim();

function Radio({ on }: { on: boolean }) {
  const { c } = useTheme();
  return <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: on ? 7 : 1.5, borderColor: on ? c.ink : c.inkSoft }} />;
}

/** A row (MO03) leads with the country's flag (or a globe for the full list), the currency under the name. */
function CountryRow({ title, sub, lead, on, first, onPress, role = 'radio', a11y }: { title: string; sub?: string; lead: React.ReactNode; on: boolean; first: boolean; onPress: () => void; role?: 'radio' | 'button'; a11y: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { checked: on } : undefined}
      accessibilityLabel={a11y}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
      {lead}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, paddingVertical: 10, paddingRight: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" numberOfLines={1}>
            {title}
          </Text>
          {sub ? (
            <Text variant="caption" soft numberOfLines={1}>
              {sub}
            </Text>
          ) : null}
        </View>
        {role === 'radio' ? <Radio on={on} /> : <Icon ios="chevron.right" android="chevron_right" size={20} color={c.inkSoft} />}
      </View>
    </Pressable>
  );
}

/**
 * K11 Where are you: the country decides the home currency (every amount is kept in it) and what the app reads
 * for you there. The card shows the currency and what works there. Picked from the phone's region; "Somewhere
 * else" opens the full list.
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
  // Once a row is picked, the card answers at once; before that, it's part of the step's entrance.
  const [picked, setPicked] = useState(false);
  const reduce = useReducedMotion();
  const { entering, exiting } = roll(picked ? 0 : 80, reduce);
  const place = country(code);
  const money = currency(place.currency);
  const shown = SHORTLIST.includes(code) ? SHORTLIST : [code, ...SHORTLIST];

  return (
    <OnboardingStep
      step={countryStepLabel(!!place.texts)}
      title="Where do you pay from?"
      action="Next"
      onAction={() => {
        // A first run takes the country's currency as home. With amounts already kept (setup run again
        // after a wipe that kept them), home stays and the new currency is shown, converted.
        const kept = useData.getState().subscriptions.length > 0 || useSpending.getState().expenses.length > 0;
        updateSettings(kept ? { country: place.code, showIn: place.currency } : { country: place.code, home: place.currency, showIn: place.currency });
        setCountrySources(!!place.texts);
        router.push(nextAfter('sources'));
      }}
      hero={
        <CardStack
          staged
          back={[
            { tone: 'far', inset: 60, radius: 18 },
            { tone: 'near', inset: 33, radius: 22, tab: 22 },
          ]}
          front={
            // The stack holds still; the mark rolls through its slot and what works there pops in, one by one.
            <View style={{ gap: 16 }} accessible accessibilityLabel={`${money.name}. Reads ${works(code).join(', ')}`}>
              <View style={{ gap: 4 }}>
                <Dealt key={`name-${code}`} at={picked ? 0 : 80}>
                  <Text variant="caption" color={c.heroSoft}>
                    {money.name}
                  </Text>
                </Dealt>
                <View style={{ height: MARK_H, overflow: 'hidden' }}>
                  <Animated.View key={code} entering={entering} exiting={exiting} style={{ position: 'absolute', left: 0, right: 0, top: 0 }}>
                    <Text variant="display" color={c.heroInk} numberOfLines={1}>
                      {mark(code)}
                    </Text>
                  </Animated.View>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {works(code).map((w, i) => (
                  <Dealt key={`${code}-${w}`} at={picked ? i * 30 : 220 + i * 40} by={0} scale={0.96}>
                    <HeroChip label={w} />
                  </Dealt>
                ))}
              </View>
            </View>
          }
        />
      }>
      <View accessibilityRole="radiogroup" style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        {shown.map((k, i) => (
          <CountryRow
            key={k}
            first={i === 0}
            title={country(k).name}
            sub={`${currency(country(k).currency).name} · ${currency(country(k).currency).short.trim()}`}
            a11y={`${country(k).name}, ${currency(country(k).currency).name}`}
            lead={<Flag code={k} />}
            on={k === code}
            onPress={() => {
              setPicked(true);
              setCode(k);
            }}
          />
        ))}
        <CountryRow
          first={false}
          role="button"
          title="Somewhere else"
          a11y="Somewhere else"
          lead={
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios="globe" android="language" size={20} color={c.ink} />
            </View>
          }
          on={false}
          onPress={() => {
            listed.current = true;
            router.push({ pathname: '/settings/country', params: { from: 'onboarding', current: code } });
          }}
        />
      </View>
    </OnboardingStep>
  );
}

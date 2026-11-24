import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { CardStack, HeroChip, OnboardingStep } from '@/components/onboarding';
import { Text } from '@/components/text';
import { countryStepLabel, nextAfter, setCountrySources } from '@/data/onboarding';
import { getSettings, updateSettings } from '@/data/settings';
import { useSpending } from '@/data/spending';
import { useData } from '@/data/store';
import { country, countryForRegion, currency } from '@/domain/currency';
import { phoneRegion } from '@/domain/region';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, motion, radius } from '@/theme/tokens';

/** The countries offered without opening the full list. The one you're in joins them if it isn't here. */
const SHORTLIST = ['GH', 'NG', 'KE'];

/** What works there, as the card's chips: wallets and banks by text, bank apps, Gmail everywhere. */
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

/** A row leads with the currency mark (or a globe for the full list), not a flag. */
function CountryRow({ title, lead, on, first, onPress, role = 'radio', a11y }: { title: string; lead: React.ReactNode; on: boolean; first: boolean; onPress: () => void; role?: 'radio' | 'button'; a11y: string }) {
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
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
      <View style={{ width: 36, height: 36, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>{lead}</View>
      <Text variant="body" style={{ flex: 1 }}>
        {title}
      </Text>
      <Radio on={on} />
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
          back={[
            { tone: 'far', inset: 60, radius: 18 },
            { tone: 'near', inset: 33, radius: 22, tab: 22 },
          ]}
          front={
            // A new pick crossfades the card's contents in 150 ms; the stack holds still.
            <Animated.View key={code} entering={FadeIn.duration(motion.fast)} style={{ gap: 16 }} accessible accessibilityLabel={`${money.name}. Reads ${works(code).join(', ')}`}>
              <View style={{ gap: 4 }}>
                <Text variant="caption" color={c.heroSoft}>
                  {money.name}
                </Text>
                <Text variant="display" color={c.heroInk}>
                  {mark(code)}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                {works(code).map((w) => (
                  <HeroChip key={w} label={w} />
                ))}
              </View>
            </Animated.View>
          }
        />
      }>
      <View accessibilityRole="radiogroup" style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        {shown.map((k, i) => (
          <CountryRow
            key={k}
            first={i === 0}
            title={country(k).name}
            a11y={`${country(k).name}, ${currency(country(k).currency).name}`}
            lead={
              <Text variant="label" adjustsFontSizeToFit numberOfLines={1} style={{ fontFamily: fonts.bodySemi, paddingHorizontal: 2 }}>
                {mark(k)}
              </Text>
            }
            on={k === code}
            onPress={() => setCode(k)}
          />
        ))}
        <CountryRow
          first={false}
          role="button"
          title="Somewhere else"
          a11y="Somewhere else"
          lead={<Icon ios="globe" android="language" size={20} color={c.ink} />}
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

import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { APill } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { countryStepLabel, nextAfter, setCountrySources } from '@/data/onboarding';
import { getSettings, updateSettings } from '@/data/settings';
import { useSpending } from '@/data/spending';
import { useData } from '@/data/store';
import { country, countryForRegion, currency } from '@/domain/currency';
import { phoneRegion } from '@/domain/region';
import { haptic } from '@/lib/haptics';
import { AStep } from '@/screens/onboarding-step';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

/** The countries offered without opening the full list. The one you're in joins them if it isn't here. */
const SHORTLIST = ['GH', 'NG', 'KE'];

/** Ghana's senders, as real logos; elsewhere what works there is named. */
const GH_SENDERS = ['mtnmomo', 'telecelcash', 'ecobank', 'atmoney', 'gcb', 'fidelity'];

/** What works there: wallets and banks by text, bank apps, Gmail everywhere. */
const works = (code: string) => {
  const c = country(code);
  const what = c.texts ? (c.code === 'GH' ? ['MoMo', 'Banks'] : ['Banks']) : c.alerts ? ['Bank apps'] : [];
  return [...what, 'Gmail'];
};

/** A flat row in the group: the country code, the name, a chevron. */
function Row({ code, title, first, onPress, role = 'radio', a11y }: { code: string; title: string; first: boolean; onPress: () => void; role?: 'radio' | 'button'; a11y: string }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole={role}
      accessibilityState={role === 'radio' ? { checked: false } : undefined}
      accessibilityLabel={a11y}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingLeft: 16, opacity: pressed ? 0.6 : 1 })}>
      <Text variant="body" color={c.aText2} style={{ width: 48 }}>
        {code}
      </Text>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 54, paddingRight: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline }}>
        <Text variant="body" color={c.aText} style={{ flex: 1, fontSize: 16, lineHeight: 22 }} numberOfLines={1}>
          {title}
        </Text>
        <Icon ios="chevron.right" android="chevron_right" size={18} color={c.aText3} />
      </View>
    </Pressable>
  );
}

/**
 * G03 Where do you pay from: the country decides the home currency (every amount is kept in it) and what the app
 * reads there. Picked from the phone's region; the pick is the violet card; "Somewhere else" opens the full list.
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
  const others = SHORTLIST.filter((k) => k !== code);

  return (
    <AStep
      step={countryStepLabel(!!place.texts)}
      title="Where do you pay from?"
      subtitle="Sets your currency and the senders we look for."
      primary={{
        label: 'Next',
        onPress: () => {
          // A first run takes the country's currency as home. With amounts already kept (setup run again
          // after a wipe that kept them), home stays and the new currency is shown, converted.
          const kept = useData.getState().subscriptions.length > 0 || useSpending.getState().expenses.length > 0;
          updateSettings(kept ? { country: place.code, showIn: place.currency } : { country: place.code, home: place.currency, showIn: place.currency });
          setCountrySources(!!place.texts);
          router.push(nextAfter('sources'));
        },
      }}>
      <View accessibilityRole="radiogroup" style={{ gap: 12 }}>
        <View
          accessible
          accessibilityRole="radio"
          accessibilityState={{ checked: true }}
          accessibilityLabel={`${place.name}, ${money.name}. Reads ${works(code).join(', ')}`}
          style={{ backgroundColor: c.aVioletSoft, borderWidth: 1, borderColor: c.aViolet, borderRadius: radius.lg, borderCurve: 'continuous', padding: 16, gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text variant="body" color={c.aVioletText} style={{ width: 48, fontSize: 17, lineHeight: 22 }}>
              {code}
            </Text>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="body" color={c.aText} style={{ fontSize: 17, lineHeight: 22 }} numberOfLines={1}>
                {place.name}
              </Text>
              <Text variant="caption" color={c.aText2} numberOfLines={1}>
                {money.name} · {money.short.trim()}
              </Text>
            </View>
            <Icon ios="checkmark.circle" android="check_circle" size={22} color={c.aVioletText} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingLeft: 48 }}>
            {code === 'GH' ? GH_SENDERS.map((s) => <BrandIcon key={s} slug={s} size={28} />) : works(code).map((w) => <APill key={w} label={w} bg={c.aRaised} fg={c.aText2} />)}
          </View>
        </View>
        <View style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
          {others.map((k, i) => (
            <Row key={k} code={k} first={i === 0} title={country(k).name} a11y={`${country(k).name}, ${currency(country(k).currency).name}`} onPress={() => setCode(k)} />
          ))}
          <Row
            code="··"
            first={false}
            role="button"
            title="Somewhere else"
            a11y="Somewhere else"
            onPress={() => {
              listed.current = true;
              router.push({ pathname: '/settings/country', params: { from: 'onboarding', current: code } });
            }}
          />
        </View>
      </View>
    </AStep>
  );
}

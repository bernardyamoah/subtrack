import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AaveScreen, AHeading } from '@/components/aave';
import { Flag } from '@/components/flag';
import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { homePer } from '@/data/fx';
import { updateSettings, useSettings } from '@/data/settings';
import { COUNTRIES, CURRENCIES, country, countryForRegion, currency, flagForCurrency } from '@/domain/currency';
import { phoneRegion } from '@/domain/region';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

type Item = { id: string; label: string; sub: string; find: string; flag?: string };

/** The row's lead: the flag, or the code when there's none (the CFA francs). */
function Lead({ r, color }: { r: Item; color: string }) {
  return (
    <View style={{ width: 52 }}>
      {r.flag ? (
        <Flag code={r.flag} />
      ) : (
        <Text variant="body" color={color}>
          {r.id}
        </Text>
      )}
    </View>
  );
}

/** A row: the code, then the name over its currency. The chosen one isn't listed: it's the card above. */
function Row({ r, first, onPress }: { r: Item; first: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: false }}
      accessibilityLabel={`${r.label}, ${r.sub}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingLeft: 16, backgroundColor: pressed ? c.aFill : 'transparent' })}>
      <Lead r={r} color={c.aText2} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, paddingVertical: 10, paddingRight: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" color={c.aText} numberOfLines={1}>
            {r.label}
          </Text>
          <Text variant="caption" color={c.aText3} numberOfLines={1}>
            {r.sub}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

/**
 * F06 Country, and the currency list it shares a shape with. From onboarding, the country sets the home currency
 * too; from Settings it changes what's read, and `pick=currency` changes the currency amounts are shown in. The
 * chosen one sits on its own dark card; under it everything, the phone's own country first, then the countries whose
 * payment texts it reads, then the rest.
 */
export default function CountryPicker() {
  const { c, mode } = useTheme();
  const s = useSettings();
  const { current, pick, from } = useLocalSearchParams<{ current?: string; pick?: string; from?: string }>();
  const currencies = pick === 'currency';
  const [q, setQ] = useState('');
  const chosen = currencies ? s.showIn : (current ?? s.country);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const all: Item[] = currencies
      ? CURRENCIES.map((x) => ({ id: x.code, label: x.name, sub: `${x.short.trim()} · ${x.code}`, find: x.code, flag: flagForCurrency(x.code) }))
      : COUNTRIES.map((x) => ({ id: x.code, label: x.name, sub: `${currency(x.currency).name} · ${currency(x.currency).short.trim()}`, find: currency(x.currency).short, flag: x.code }));
    return t ? all.filter((r) => r.label.toLowerCase().includes(t) || r.find.toLowerCase().includes(t)) : all;
  }, [q, currencies]);

  const choose = (id: string) => {
    if (currencies) {
      if (id !== s.home && !homePer(id)) return showToast('No rate for that currency yet', { tone: 'error' });
      updateSettings({ showIn: id });
      showToast(id === s.home ? `Showing amounts in ${currency(id).name.toLowerCase()}` : `Showing amounts in ${currency(id).name}`);
      // Every screen redraws in the new currency; you land back on Settings.
      setTimeout(() => router.navigate('/(tabs)/settings'), 0);
      return;
    }
    const place = COUNTRIES.find((x) => x.code === id)!;
    // From onboarding the country only becomes the choice; Continue there sets the currency.
    updateSettings({ country: place.code });
    router.back();
  };

  // The phone's own country first, then the countries whose payment texts it reads, then the rest.
  const region = countryForRegion(phoneRegion()).code;
  const rank = (id: string) => (currencies ? 0 : id === region ? 0 : country(id).texts ? 1 : 2);
  const list = rows.filter((r) => r.id !== chosen).sort((a, b) => rank(a.id) - rank(b.id));
  const picked = rows.find((r) => r.id === chosen);

  return (
    <AaveScreen title={currencies ? 'Show amounts in' : 'Country'} back={from === 'onboarding' ? '/onboarding/country' : '/settings'}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: c.aSurface }}>
        <Icon ios="magnifyingglass" android="search" size={20} color={c.aText3} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search"
          placeholderTextColor={c.aText3}
          accessibilityLabel={currencies ? 'Search currencies' : 'Search countries'}
          autoCorrect={false}
          style={{ flex: 1, minWidth: 0, fontFamily: fonts.regular, fontSize: 16, color: c.aText, paddingVertical: 0 }}
        />
      </View>
      {picked && (
        <PressCard
          onPress={() => choose(picked.id)}
          accessibilityRole="radio"
          accessibilityState={{ checked: true }}
          accessibilityLabel={`${picked.label}, ${picked.sub}`}
          fill={c.aBand}
          style={{ flexDirection: 'row', alignItems: 'center', minHeight: 72, paddingHorizontal: 16 }}>
          <Lead r={picked} color={c.aBandText} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="body" color={c.aBandText} numberOfLines={1}>
              {picked.label}
            </Text>
            <Text variant="caption" color={c.aBandText2} numberOfLines={1}>
              {picked.sub}
            </Text>
          </View>
          <Icon ios="checkmark" android="check" size={20} color={c.aViolet} />
        </PressCard>
      )}
      {list.length > 0 && (
        <View style={{ gap: 12 }}>
          <View style={{ paddingHorizontal: 4 }}>
            <AHeading>All</AHeading>
          </View>
          <View accessibilityRole="radiogroup" style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
            {list.map((r, i) => (
              <Row key={r.id} r={r} first={i === 0} onPress={() => choose(r.id)} />
            ))}
          </View>
        </View>
      )}
    </AaveScreen>
  );
}

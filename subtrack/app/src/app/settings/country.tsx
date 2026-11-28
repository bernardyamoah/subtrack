import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { Flag } from '@/components/flag';
import { Icon } from '@/components/icon';
import { SettingsScreen } from '@/components/settings-screen';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { homePer } from '@/data/fx';
import { updateSettings, useSettings } from '@/data/settings';
import { COUNTRIES, CURRENCIES, country, countryForRegion, currency } from '@/domain/currency';
import { phoneRegion } from '@/domain/region';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/**
 * M44 Country, and the currency list it shares a shape with. From onboarding, the country
 * sets the home currency too; from Settings it changes what's read, and `pick=currency`
 * changes the currency amounts are shown in. Rows lead with the real flag (never emoji); the currency under the name.
 */
export default function CountryPicker() {
  const { c } = useTheme();
  const s = useSettings();
  const { current, pick } = useLocalSearchParams<{ current?: string; pick?: string }>();
  const currencies = pick === 'currency';
  const [q, setQ] = useState('');
  const chosen = currencies ? s.showIn : (current ?? s.country);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const all = currencies
      ? CURRENCIES.map((x) => ({ id: x.code, label: x.name, sub: `${x.short.trim()} · ${x.code}`, find: x.code }))
      : COUNTRIES.map((x) => ({ id: x.code, label: x.name, sub: `${currency(x.currency).name} · ${currency(x.currency).short.trim()}`, find: currency(x.currency).short }));
    return t ? all.filter((r) => r.label.toLowerCase().includes(t) || r.find.toLowerCase().includes(t)) : all;
  }, [q, currencies]);

  const choose = (id: string) => {
    if (currencies) {
      if (id !== s.home && !homePer(id)) return showToast('No rate for that currency yet');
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

  // M44: the phone's own country first, then the countries whose payment texts it reads, then the rest.
  const region = countryForRegion(phoneRegion()).code;
  const sections = currencies
    ? [{ label: '', ids: rows.map((r) => r.id) }]
    : [
        { label: 'Your phone', ids: rows.filter((r) => r.id === region).map((r) => r.id) },
        { label: 'Reads payment texts', ids: rows.filter((r) => r.id !== region && country(r.id).texts).map((r) => r.id) },
        { label: 'Everywhere else', ids: rows.filter((r) => r.id !== region && !country(r.id).texts).map((r) => r.id) },
      ].filter((x) => x.ids.length);
  const byId = new Map(rows.map((r) => [r.id, r]));

  return (
    <SettingsScreen title={currencies ? 'Show amounts in' : 'Country'}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: c.fill }}>
        <Icon ios="magnifyingglass" android="search" size={20} color={c.inkSoft} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={currencies ? 'Search currencies' : 'Search countries'}
          placeholderTextColor={c.inkSoft}
          accessibilityLabel={currencies ? 'Search currencies' : 'Search countries'}
          autoCorrect={false}
          style={{ flex: 1, minWidth: 0, fontFamily: fonts.regular, fontSize: 15, color: c.ink, paddingVertical: 0 }}
        />
      </View>
      {sections.map((sec) => (
        <View key={sec.label || 'all'} style={{ gap: 8 }}>
          {sec.label ? (
            <Text variant="caption" soft style={{ paddingHorizontal: 4 }}>
              {sec.label}
            </Text>
          ) : null}
          <View accessibilityRole="radiogroup" style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
            {sec.ids.map((id, i) => {
              const r = byId.get(id)!;
              const on = id === chosen;
              return (
                <Pressable
                  key={id}
                  onPress={() => choose(id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${r.label}, ${r.sub}`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
                  {!currencies && <Flag code={id} />}
                  <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 64, paddingVertical: 10, paddingRight: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="body" numberOfLines={1}>
                        {r.label}
                      </Text>
                      <Text variant="caption" soft numberOfLines={1}>
                        {r.sub}
                      </Text>
                    </View>
                    {on && (
                      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
                        <Icon ios="checkmark" android="check" size={14} color={c.canvas} />
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </SettingsScreen>
  );
}

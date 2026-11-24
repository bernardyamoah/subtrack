import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Row } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { showToast } from '@/components/toast';
import { homePer } from '@/data/fx';
import { updateSettings, useSettings } from '@/data/settings';
import { COUNTRIES, CURRENCIES, currency } from '@/domain/currency';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/**
 * 02c Country (K44), and the currency list it shares a shape with. From onboarding, the country
 * sets the home currency too; from Settings it changes what's read, and `pick=currency`
 * changes the currency amounts are shown in. One-line rows: the name, then its currency mark.
 */
export default function CountryPicker() {
  const { c } = useTheme();
  const s = useSettings();
  const { current, pick } = useLocalSearchParams<{ current?: string; pick?: string }>();
  const currencies = pick === 'currency';
  const [q, setQ] = useState('');
  const [focused, setFocused] = useState(false);
  const chosen = currencies ? s.showIn : (current ?? s.country);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const all = currencies
      ? CURRENCIES.map((x) => ({ id: x.code, label: x.name, value: `${x.short.trim()}  ${x.code}`, find: x.code }))
      : COUNTRIES.map((x) => ({ id: x.code, label: x.name, value: currency(x.currency).short.trim(), find: currency(x.currency).short }));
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

  return (
    <SettingsScreen title={currencies ? 'Show amounts in' : 'Country'}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingHorizontal: 16, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: c.surface, borderWidth: 1, borderColor: focused ? c.ink : c.hairline }}>
        <Icon ios="magnifyingglass" android="search" size={20} color={c.inkSoft} />
        <TextInput
          value={q}
          onChangeText={setQ}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={currencies ? 'Search currencies' : 'Search countries'}
          placeholderTextColor={c.inkFaint}
          accessibilityLabel={currencies ? 'Search currencies' : 'Search countries'}
          style={{ flex: 1, fontFamily: fonts.regular, fontSize: 15, color: c.ink }}
        />
      </View>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        {rows.map((r, i) => (
          <Row
            key={r.id}
            first={!i}
            lead={null}
            label={r.label}
            value={r.value}
            onPress={() => choose(r.id)}
            right={
              <View style={{ width: 20, alignItems: 'center' }} accessibilityLabel={r.id === chosen ? 'Selected' : undefined}>
                {r.id === chosen && <Icon ios="checkmark" android="check" size={18} color={c.ink} />}
              </View>
            }
          />
        ))}
      </View>
    </SettingsScreen>
  );
}

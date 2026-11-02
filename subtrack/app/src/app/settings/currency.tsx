import { router } from 'expo-router';
import { useState } from 'react';
import { TextInput, View } from 'react-native';

import { Group, Row, RowIcon } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { setManualRate, useFx } from '@/data/fx';
import { updateSettings, useSettings } from '@/data/settings';
import { useTheme } from '@/theme/theme';
import { accent, border, fonts } from '@/theme/tokens';

// subtrack is cedi and dollar only. Amounts are kept in cedis and can be shown in dollars.
const currencies = [
  { id: 'GHS', sym: 'GH₵', name: 'Ghana cedi' },
  { id: 'USD', sym: 'US$', name: 'US dollar' },
] as const;

/** 19d Currency. Changes apply straight away (no save step), so no confirmation. */
export default function Currency() {
  const { c } = useTheme();
  const { usdInCedis, showIn } = useSettings();
  const choose = (id: 'GHS' | 'USD') => {
    if (id === showIn) return;
    if (id === 'USD' && !fx.usd) return showToast('No dollar rate yet');
    updateSettings({ showIn: id });
    showToast(id === 'USD' ? 'Showing amounts in dollars' : 'Showing amounts in cedis');
    // Every screen redraws with the new currency; you land back on Settings.
    setTimeout(() => router.navigate('/(tabs)/settings'), 0);
  };
  const fx = useFx();
  const [rate, setRate] = useState(fx.manual && fx.usd ? String(fx.usd) : '');
  return (
    <SettingsScreen title="Currency" sheet>
      <Group title="SHOW AMOUNTS IN">
        {currencies.map((x, i) => (
          <Row
            key={x.sym}
            first={!i}
            lead={
              <View style={{ width: 40, height: 28, borderRadius: 8, backgroundColor: c.paper2, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="label">{x.sym}</Text>
              </View>
            }
            label={x.name}
            onPress={() => choose(x.id)}
            right={
              x.id === showIn ? (
                <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: c.solid, borderWidth: border.width, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Selected">
                  <Icon ios="checkmark" android="check" size={14} color={accent.sun} />
                </View>
              ) : (
                <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: border.width, borderColor: c.line }} />
              )
            }
          />
        ))}
      </Group>
      <Group
        title="DOLLAR RATE"
        >
        <Row
          first
          lead={<RowIcon ios="dollarsign.circle" android="currency_exchange" />}
          label={fx.usd ? `₵${fx.usd} per $1` : 'No rate yet'}
          value={fx.manual ? 'Yours' : fx.fetchedAt ? 'Today' : undefined}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: c.inkFaint }}>
          <Text variant="body" style={{ flex: 1, fontFamily: 'DMSans_600SemiBold' }}>
            Use my own rate
          </Text>
          <TextInput
            value={rate}
            onChangeText={setRate}
            onEndEditing={() => {
              const n = Number(rate.replace(',', '.'));
              setManualRate(n > 0 ? n : null);
              showToast(n > 0 ? `Using ₵${n} per $1` : "Back to today's rate");
            }}
            inputMode="decimal"
            placeholder="₵ per $1"
            placeholderTextColor={c.inkSoft}
            accessibilityLabel="Your own dollar rate, cedis per dollar"
            style={{ width: 110, textAlign: 'right', paddingVertical: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: c.paper2, fontFamily: fonts.bodyStrong, fontSize: 16, color: c.ink }}
          />
        </View>
      </Group>
      <Group title="DOLLAR CHARGES">
        <Row
          first
          lead={<RowIcon ios="arrow.left.arrow.right" android="currency_exchange" />}
          label="Show dollar charges in cedis"
          right={
            <Toggle
              value={usdInCedis}
              onChange={(v) => {
                updateSettings({ usdInCedis: v });
                showToast(v ? 'Dollar charges shown in cedis' : 'Dollar charges shown in dollars');
              }}
              label="Show dollar charges in cedis"
            />
          }
        />
      </Group>
    </SettingsScreen>
  );
}

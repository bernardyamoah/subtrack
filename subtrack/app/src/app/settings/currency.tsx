import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { Chip, InkCard, Section } from '@/components/ink';
import { Row } from '@/components/settings-list';
import { SettingsScreen } from '@/components/settings-screen';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { homePer, setManualRate, useFx } from '@/data/fx';
import { useSettings } from '@/data/settings';
import { country, CURRENCIES, currency } from '@/domain/currency';
import { original } from '@/domain/money';
import { useTheme } from '@/theme/theme';
import { fonts, motion, radius } from '@/theme/tokens';

/**
 * 19d Currency (K45). The rate people check most on the ink card, then where you are and what
 * amounts show in, then what the other currencies are worth. Changes apply straight away (no save
 * step), so no confirmation.
 */
export default function Currency() {
  const { c } = useTheme();
  const s = useSettings();
  const fx = useFx();
  const place = country(s.country);
  const shown = currency(s.showIn);
  // The rate people check most: the dollar, or the euro when the dollar is home.
  const other = s.home === 'USD' ? 'EUR' : 'USD';
  const mark = currency(other).short.trim();
  const per = homePer(other);
  const mine = fx.manual[other];
  const [rate, setRate] = useState(mine ? String(mine) : '');
  const [editing, setEditing] = useState(false);
  const [focused, setFocused] = useState(false);
  const group = { backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous' as const, overflow: 'hidden' as const };
  const others = CURRENCIES.filter((x) => x.code !== s.home && x.code !== other);

  const commit = () => {
    const n = Number(rate.replace(',', '.'));
    setManualRate(n > 0 ? n : null, other);
    showToast(n > 0 ? `Using ${original(n, s.home)} per ${mark}1` : "Back to today's rate");
  };

  return (
    <SettingsScreen title="Currency" sheet>
      <InkCard>
        <View style={{ gap: 4 }}>
          <Text variant="caption" color={c.heroSoft}>
            {mine ? `${mark}1 · your rate` : `${mark}1 today`}
          </Text>
          <Text variant="display" color={per ? c.heroInk : c.heroSoft}>
            {per ? original(per, s.home) : 'No rate yet'}
          </Text>
        </View>
        <Pressable onPress={() => setEditing((e) => !e)} accessibilityRole="button" accessibilityState={{ expanded: editing }} accessibilityLabel="Use my own rate" hitSlop={10} style={{ alignSelf: 'flex-start' }}>
          <Chip label={mine ? 'Change my rate' : 'Use my own rate'} tone="hero" />
        </Pressable>
      </InkCard>

      {(editing || !!mine) && (
        <Animated.View entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} style={[group, { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16 }]}>
          <Text variant="body" style={{ flex: 1 }}>
            My rate
          </Text>
          <TextInput
            value={rate}
            onChangeText={setRate}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onEndEditing={commit}
            autoFocus={editing && !mine}
            inputMode="decimal"
            placeholder={`${currency(s.home).short.trim()} per ${mark}1`}
            placeholderTextColor={c.inkFaint}
            accessibilityLabel={`Your own rate, ${currency(s.home).name} per ${currency(other).name}`}
            style={{ width: 132, height: 40, textAlign: 'right', paddingHorizontal: 12, borderRadius: radius.md, borderWidth: 1, borderColor: focused ? c.ink : c.hairline, fontFamily: fonts.bodySemi, fontSize: 15, color: c.ink, fontVariant: ['tabular-nums'] }}
          />
        </Animated.View>
      )}

      <View style={group}>
        <Row first lead={null} label="Country" value={place.name} onPress={() => router.push({ pathname: '/settings/country', params: { from: 'settings' } })} />
        <Row lead={null} label="Show in" value={`${shown.short.trim()}  ${shown.name}`} onPress={() => router.push({ pathname: '/settings/country', params: { pick: 'currency' } })} />
      </View>

      <Section title="Other currencies">
        <View style={group}>
          {others.map((x, i) => {
            const r = homePer(x.code);
            return <Row key={x.code} first={!i} lead={null} label={x.name} value={r ? original(r, s.home) : 'No rate yet'} />;
          })}
        </View>
      </Section>
    </SettingsScreen>
  );
}

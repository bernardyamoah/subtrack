import { useLocalSearchParams } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { paidFrom } from '@/components/expense-row';
import { IconButton } from '@/components/icon-button';
import { InkCard, InkFigure, Section } from '@/components/ink';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { useExpenses } from '@/data/spending';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { FEE_LABEL, feeKinds } from '@/domain/safe';
import { FEES, inMonth, monthOf, total } from '@/domain/spending';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';

const monthName = (key: string, style: 'short' | 'long') => new Date(key + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: style, timeZone: 'UTC' });
const prevMonth = (key: string, n: number) => {
  const d = new Date(key + '-01T00:00:00Z');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 7);
};
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * 35 Fees (K53): what moving money cost this month, on the ink card with its share of all
 * spending. Then by kind (E-levy, transfer fees, bank charges), by account, and the months before.
 */
export default function Fees() {
  const { month: m } = useLocalSearchParams<{ month?: string }>();
  const today = useToday();
  const month = m ?? monthOf(today);
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  useAmountsHidden();
  const expenses = useExpenses();
  const fees = useMemo(() => expenses.filter((e) => e.category === FEES), [expenses]);
  const list = inMonth(fees, month);
  const sum = total(list);
  const spent = total(inMonth(expenses, month));
  const share = spent > 0 ? (sum / spent) * 100 : 0;
  const year = total(fees.filter((e) => e.date.slice(0, 4) === month.slice(0, 4)));
  const kinds = feeKinds(list);
  const accounts = [...list.reduce((acc, e) => acc.set(e.source, (acc.get(e.source) ?? 0) + e.amount), new Map<string, number>())].sort((a, b) => b[1] - a[1]);
  // The months before this one, newest first (this month is the figure on the card).
  const earlier = Array.from({ length: 5 }, (_, k) => prevMonth(month, k + 1)).map((k) => ({ key: k, value: total(inMonth(fees, k)) }));

  const rows = (items: { key: string; lead?: ReactNode; label: string; sub?: string; value: number }[]) => (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
      {items.map((r, i) => (
        <View key={r.key} accessibilityLabel={`${r.label}${r.sub ? `, ${r.sub}` : ''}: ${cedi(r.value)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: r.lead || r.sub ? 12 : 10, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
          {r.lead}
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="body">{r.label}</Text>
            {r.sub ? (
              <Text variant="caption" soft>
                {r.sub}
              </Text>
            ) : null}
          </View>
          <Text variant="label">{cedi(r.value)}</Text>
        </View>
      ))}
    </View>
  );

  return (
    <ScrollView style={{ backgroundColor: c.canvas }} contentContainerStyle={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 10, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 32, gap: space.section }}>
      <View style={{ flexDirection: 'row' }}>
        <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
      </View>

      <InkCard>
        <InkFigure label={`Fees in ${monthName(month, 'long')}`} value={cedi(sum)} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text variant="caption" color={c.heroSoft}>
            {count(list.length, 'payment', 'payments')}
          </Text>
          {share > 0 && (
            <Text variant="label" color={c.heroInk}>
              {share < 10 ? share.toFixed(1) : Math.round(share)}% of spending
            </Text>
          )}
        </View>
      </InkCard>

      {kinds.length > 0 && (
        <Section title="By kind">{rows(kinds.map((k) => ({ key: k.kind, label: FEE_LABEL[k.kind], sub: k.kind === 'bank' ? count(k.count, 'charge', 'charges') : count(k.count, 'payment', 'payments'), value: k.amount })))}</Section>
      )}
      {accounts.length > 0 && (
        <Section title="By account">
          {rows(accounts.map(([s, v]) => ({ key: s, lead: <BrandIcon slug={s} label={paidFrom(s as never)} size={36} />, label: paidFrom(s as never), value: Math.round(v * 100) / 100 })))}
        </Section>
      )}
      {/* The year so far sits on the heading, once. */}
      <Section title="Earlier months" right={`${cedi(year)} in ${month.slice(0, 4)}`}>
        {rows(earlier.map((x) => ({ key: x.key, label: monthName(x.key, 'long'), value: x.value })))}
      </Section>
    </ScrollView>
  );
}

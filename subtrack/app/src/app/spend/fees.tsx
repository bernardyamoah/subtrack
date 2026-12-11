import { useLocalSearchParams } from 'expo-router';
import { useMemo, type ReactNode } from 'react';
import { View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { paidFrom } from '@/components/expense-row';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { useExpenses } from '@/data/spending';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { FEE_LABEL, feeKinds } from '@/domain/safe';
import { FEES, inMonth, monthOf, total } from '@/domain/spending';
import { monthName } from '@/domain/today';
import { Band, BandPage, Heading, StatTile } from '@/screens/band';
import { figure, group } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';

const prevMonth = (key: string, n: number) => {
  const d = new Date(key + '-01T00:00:00Z');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 7);
};
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * 35 Fees (E08): what moving money cost this month on the band, with the year so far, its share of all spending and
 * the split by kind (E-levy, transfer fees, bank charges). Then by account, and the months before.
 */
export default function Fees() {
  'use no memo';
  const { month: m } = useLocalSearchParams<{ month?: string }>();
  const today = useToday();
  const month = m ?? monthOf(today);
  const { c } = useTheme();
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
  // The months before this one, newest first (this month is the figure on the band).
  const earlier = Array.from({ length: 5 }, (_, k) => prevMonth(month, k + 1)).map((k) => ({ key: k, value: total(inMonth(fees, k)) }));

  const rows = (items: { key: string; lead?: ReactNode; label: string; sub?: string; value: number }[]) => (
    <View style={[group(c), { paddingHorizontal: 16 }]}>
      {items.map((r, i) => (
        <View key={r.key} accessible accessibilityLabel={`${r.label}${r.sub ? `, ${r.sub}` : ''}: ${cedi(r.value)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: r.lead || r.sub ? 12 : 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline }}>
          {r.lead}
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="body" color={c.aText}>
              {r.label}
            </Text>
            {r.sub ? (
              <Text variant="caption" color={c.aText2}>
                {r.sub}
              </Text>
            ) : null}
          </View>
          <Text variant="body" color={c.aText}>
            {cedi(r.value)}
          </Text>
        </View>
      ))}
    </View>
  );

  const band = (
    <Band>
      <View style={{ gap: 4 }}>
        <Text variant="bodyRegular" color={c.aBandText2} accessibilityRole="header" style={{ fontSize: 14, lineHeight: 18 }}>
          Fees and E-levy in {monthName(month, 'long')}
        </Text>
        <Text color={c.aBandText} numberOfLines={1} style={figure(cedi(sum))}>
          {cedi(sum)}
        </Text>
        <Text variant="body" color={c.aViolet} style={{ fontSize: 14, lineHeight: 18 }}>
          {cedi(year)} so far in {month.slice(0, 4)}
        </Text>
      </View>
      {/* By kind, three to a row. */}
      {[0, 3].map((at) =>
        kinds.length > at ? (
          <View key={at} style={{ flexDirection: 'row', gap: 8 }}>
            {kinds.slice(at, at + 3).map((k) => (
              <StatTile key={k.kind} onBand label={`${FEE_LABEL[k.kind]} · ${k.kind === 'bank' ? count(k.count, 'charge', 'charges') : count(k.count, 'payment', 'payments')}`} value={cedi(k.amount)} />
            ))}
          </View>
        ) : null,
      )}
      <Text variant="caption" color={c.aBandText2}>
        {count(list.length, 'payment', 'payments')}
        {share > 0 ? ` · ${share < 10 ? share.toFixed(1) : Math.round(share)}% of spending` : ''}
      </Text>
    </Band>
  );

  return (
    <BandPage band={band}>
      {accounts.length > 0 && (
        <View style={{ gap: 12 }}>
          <Heading title="By account" />
          {rows(accounts.map(([s, v]) => ({ key: s, lead: <BrandIcon slug={s} label={paidFrom(s as never)} size={36} />, label: paidFrom(s as never), value: Math.round(v * 100) / 100 })))}
        </View>
      )}
      <View style={{ gap: 12 }}>
        <Heading title="Earlier months" />
        {rows(earlier.map((x) => ({ key: x.key, label: monthName(x.key, 'long'), value: x.value })))}
      </View>
    </BandPage>
  );
}

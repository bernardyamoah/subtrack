import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { CountUp } from '@/components/count-up';
import { ExpenseRow } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { categoryOf, useCategories, useExpenses } from '@/data/spending';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { byPlace, inMonth, monthOf, TO_SORT, total } from '@/domain/spending';
import { monthName } from '@/domain/today';
import { Band, BandIcon, BandPage, GrowBar, Heading, StatTile } from '@/screens/band';
import { figure, group } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';

const prevMonth = (key: string, n = 1) => {
  const d = new Date(key + '-01T00:00:00Z');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 7);
};
const BARS = 64;

/** 34 One category (E06): the month's total and six months of bars on the band, three figures, where it went, and every payment. */
export default function CategoryView() {
  'use no memo';
  const { id, month: m } = useLocalSearchParams<{ id: string; month?: string }>();
  const today = useToday();
  const month = m ?? monthOf(today);
  const { c } = useTheme();
  useAmountsHidden();
  const categories = useCategories();
  const expenses = useExpenses();
  const cat = categoryOf(id, categories);
  const mine = useMemo(() => expenses.filter((e) => e.category === id), [expenses, id]);
  const list = inMonth(mine, month);
  const sum = total(list);
  const before = total(inMonth(mine, prevMonth(month)));
  const delta = sum - before;
  const months = Array.from({ length: 6 }, (_, k) => prevMonth(month, 5 - k));
  const bars = months.map((k) => total(inMonth(mine, k)));
  const peak = Math.max(1, ...bars);
  const places = byPlace(list);
  const sofar = month === monthOf(today);
  const custom = categories.some((k) => k.id === id);
  const day = (iso: string) => (iso === today ? 'Today' : new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }));
  const biggest = list.reduce<(typeof list)[number] | undefined>((a, e) => (!a || e.amount > a.amount ? e : a), undefined);
  const avg = bars.reduce((n, v) => n + v, 0) / bars.length;

  const band = (
    <Band actions={custom && id !== TO_SORT ? <BandIcon ios="pencil" android="edit" label={`Edit ${cat.label}`} onPress={() => router.push({ pathname: '/spend/categories', params: { edit: id } })} /> : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.aBandFill, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios={cat.ios as never} android={cat.android as never} size={20} color={c.aBandText} />
        </View>
        <Text variant="body" color={c.aBandText} accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontSize: 20, lineHeight: 26 }}>
          {cat.label}
        </Text>
      </View>
      <View style={{ gap: 4 }}>
        <Text variant="bodyRegular" color={c.aBandText2} style={{ fontSize: 14, lineHeight: 18 }}>
          {sofar ? 'This month' : monthName(month, 'long')}
        </Text>
        <CountUp value={sum} color={c.aBandText} style={figure(cedi(sum))} />
        {/* Against last month, kept quiet: one caption line. */}
        {before > 0 && Math.round(delta) !== 0 && (
          <Text variant="caption" color={delta > 0 ? c.aViolet : c.aBandText2}>
            {cedi(Math.abs(delta))} {delta > 0 ? 'more' : 'less'} than {monthName(prevMonth(month), 'short')}
          </Text>
        )}
      </View>
      <View accessibilityLabel={`Last six months: ${months.map((k, i) => `${monthName(k, 'long')} ${cedi(bars[i])}`).join(', ')}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
        {months.map((k, i) => {
          const on = k === month;
          return (
            <View key={k} style={{ flex: 1, alignItems: 'center', gap: 8 }}>
              <GrowBar index={i} style={{ alignSelf: 'stretch', height: Math.max(6, (bars[i] / peak) * BARS), borderRadius: 8, borderCurve: 'continuous', backgroundColor: on ? c.aViolet : c.aBandFill }} />
              <Text variant="caption" color={on ? c.aBandText : c.aBandText2} style={{ fontSize: 11, lineHeight: 14 }}>
                {monthName(k, 'short')}
              </Text>
            </View>
          );
        })}
      </View>
    </Band>
  );

  return (
    <BandPage band={band}>
      {list.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <StatTile label="Payments" value={String(list.length)} />
          {biggest && <StatTile label="Biggest" sub={biggest.name} value={cedi(biggest.amount)} />}
          <StatTile label="6-month avg" value={cedi(Math.round(avg))} />
        </View>
      )}

      {places.length > 1 && (
        <View style={{ gap: 12 }}>
          <Heading title="Where" right={`${places.length} places`} />
          <View style={[group(c), { paddingHorizontal: 16 }]}>
            {places.slice(0, 5).map((p, i) => (
              <View key={p.name} accessible accessibilityLabel={`${p.name}, ${p.count} payment${p.count === 1 ? '' : 's'}, ${cedi(p.amount)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="body" color={c.aText} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text variant="caption" color={c.aText2}>
                    {p.cash ? 'Cash · ' : ''}
                    {p.count} payment{p.count === 1 ? '' : 's'}
                  </Text>
                </View>
                <Text variant="body" color={c.aText}>
                  {cedi(p.amount)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View style={{ gap: 12 }}>
        <Heading title={list.length ? `${list.length} payment${list.length === 1 ? '' : 's'}` : `Nothing here in ${monthName(month, 'long')}`} />
        {list.length > 0 && (
          <View style={group(c)}>
            {list.map((e, i) => (
              <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} sub={`${day(e.date)}${e.note ? ` · “${e.note}”` : ''}`} />
            ))}
          </View>
        )}
      </View>
    </BandPage>
  );
}

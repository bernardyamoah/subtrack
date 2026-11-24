import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CountUp } from '@/components/count-up';
import { ExpenseRow } from '@/components/expense-row';
import { IconButton } from '@/components/icon-button';
import { InkCard, Section } from '@/components/ink';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { categoryOf, useCategories, useExpenses } from '@/data/spending';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { byPlace, inMonth, monthOf, TO_SORT, total } from '@/domain/spending';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, layout, radius, space } from '@/theme/tokens';

const monthName = (key: string, style: 'short' | 'long') => new Date(key + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: style, timeZone: 'UTC' });
const prevMonth = (key: string, n = 1) => {
  const d = new Date(key + '-01T00:00:00Z');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 7);
};
const BARS = 64;

/** 34 One category (K51): the month's total and six months of bars on the ink card, where it went, and every payment. */
export default function CategoryView() {
  const { id, month: m } = useLocalSearchParams<{ id: string; month?: string }>();
  const today = useToday();
  const month = m ?? monthOf(today);
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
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
  const group = { backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous' as const, overflow: 'hidden' as const };
  const day = (iso: string) => (iso === today ? 'Today' : new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }));

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView contentContainerStyle={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 10, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 40, gap: space.section }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
          <Text variant="heading" accessibilityRole="header">
            {cat.label}
          </Text>
          {custom && id !== TO_SORT ? <IconButton ios="pencil" android="edit" label={`Edit ${cat.label}`} onPress={() => router.push({ pathname: '/spend/categories', params: { edit: id } })} /> : <View style={{ width: 48 }} />}
        </View>

        <InkCard>
          <View style={{ gap: 4 }}>
            <Text variant="caption" color={c.heroSoft}>
              {sofar ? `${monthName(month, 'long')} so far` : monthName(month, 'long')}
            </Text>
            <CountUp value={sum} color={c.heroInk} />
            {/* Against last month, kept quiet: one caption line. */}
            {before > 0 && Math.round(delta) !== 0 && (
              <Text variant="caption" color={delta > 0 ? c.heroDanger : c.heroSoft}>
                {cedi(Math.abs(delta))} {delta > 0 ? 'more' : 'less'} than {monthName(prevMonth(month), 'short')}
              </Text>
            )}
          </View>
          <View accessibilityLabel={`Last six months: ${months.map((k, i) => `${monthName(k, 'long')} ${cedi(bars[i])}`).join(', ')}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
            {months.map((k, i) => {
              const on = k === month;
              return (
                <View key={k} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <View style={{ alignSelf: 'stretch', height: Math.max(4, (bars[i] / peak) * BARS), borderRadius: 4, backgroundColor: on ? accent.sun : c.heroFill }} />
                  <Text variant="micro" color={on ? c.heroInk : c.heroSoft}>
                    {monthName(k, 'short')}
                  </Text>
                </View>
              );
            })}
          </View>
        </InkCard>

        {places.length > 1 && (
          <Section title="Where">
            <View style={group}>
              {places.slice(0, 5).map((p, i) => (
                <View key={p.name} accessibilityLabel={`${p.name}, ${p.count} payment${p.count === 1 ? '' : 's'}, ${cedi(p.amount)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body" numberOfLines={1}>
                      {p.name}
                    </Text>
                    <Text variant="caption" soft>
                      {p.cash ? 'Cash · ' : ''}
                      {p.count} payment{p.count === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <Text variant="body">{cedi(p.amount)}</Text>
                </View>
              ))}
            </View>
          </Section>
        )}

        <Section title={list.length ? `${list.length} payment${list.length === 1 ? '' : 's'}` : `Nothing here in ${monthName(month, 'long')}`}>
          {list.length > 0 && (
            <View style={group}>
              {list.map((e, i) => (
                <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} sub={`${day(e.date)}${e.note ? ` · “${e.note}”` : ''}`} />
              ))}
            </View>
          )}
        </Section>
      </ScrollView>
    </View>
  );
}

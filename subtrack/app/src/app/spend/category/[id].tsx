import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryIcon } from '@/components/category-icon';
import { ExpenseRow, paidFrom } from '@/components/expense-row';
import { IconButton } from '@/components/icon-button';
import { CountUp } from '@/components/count-up';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { categoryOf, useCategories, useExpenses } from '@/data/spending';
import { useToday } from '@/data/today';
import { cedi, cediShort } from '@/domain/money';
import { byPlace, inMonth, monthOf, TO_SORT, total } from '@/domain/spending';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { border, elevation, layout, radius, space } from '@/theme/tokens';

const monthName = (key: string, style: 'short' | 'long') => new Date(key + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: style, timeZone: 'UTC' });
const prevMonth = (key: string, n = 1) => {
  const d = new Date(key + '-01T00:00:00Z');
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - n, 1)).toISOString().slice(0, 7);
};
const pretty = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/** 34 One category: the month's total against last month, six months of bars, where it went, and every payment. */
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

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 40, gap: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
          <Text variant="name" accessibilityRole="header">
            {cat.label}
          </Text>
          {custom && id !== TO_SORT ? <IconButton ios="pencil" android="edit" label={`Edit ${cat.label}`} onPress={() => router.push({ pathname: '/spend/categories', params: { edit: id } })} /> : <View style={{ width: 48 }} />}
        </View>

        <View style={{ padding: 18, gap: 14, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: border.width, borderColor: c.line, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}` }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <CategoryIcon category={cat} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="label" soft>
                {sofar ? `${monthName(month, 'long')} so far` : monthName(month, 'long')}
              </Text>
              <CountUp value={sum} style={{ fontSize: 30, lineHeight: 33, letterSpacing: -0.8 }} />
            </View>
            {before > 0 && Math.round(delta) !== 0 && (
              <View style={{ paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, backgroundColor: delta > 0 ? c.tomatoSoft : c.mintSoft }}>
                <Text variant="label">
                  {cediShort(Math.abs(delta))} {delta > 0 ? 'more' : 'less'} than {monthName(prevMonth(month), 'short')}
                </Text>
              </View>
            )}
          </View>
          <View accessibilityLabel={`Last six months: ${months.map((k, i) => `${monthName(k, 'long')} ${cedi(bars[i])}`).join(', ')}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, height: 96 }}>
            {months.map((k, i) => {
              const on = k === month;
              return (
                <View key={k} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <View style={{ width: '100%', height: Math.max(6, (bars[i] / peak) * 70), borderRadius: 8, backgroundColor: on ? cat.color : c.paper2, borderWidth: on ? border.soft : 0, borderColor: c.line }} />
                  <Text variant="label" soft={!on} style={{ fontSize: 11 }}>
                    {monthName(k, 'short')}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {places.length > 1 && (
          <>
            <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
              WHERE
            </Text>
            <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
              {places.slice(0, 5).map((p, i) => (
                <View key={p.name} style={{ paddingVertical: 12, paddingHorizontal: 14, gap: 8, borderTopWidth: i ? 1 : 0, borderTopColor: c.inkFaint }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="name" style={{ fontSize: 15 }} numberOfLines={1}>
                        {p.name}
                      </Text>
                      <Text variant="detail" soft>
                        {p.cash ? 'Cash · ' : ''}
                        {p.count} payment{p.count === 1 ? '' : 's'}
                      </Text>
                    </View>
                    <Text variant="name" style={{ fontSize: 15 }}>
                      {cedi(p.amount)}
                    </Text>
                  </View>
                  <View style={{ height: 6, borderRadius: 3, backgroundColor: c.paper2, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.round((p.amount / Math.max(sum, 1)) * 100)}%`, height: 6, borderRadius: 3, backgroundColor: cat.color }} />
                  </View>
                </View>
              ))}
            </View>
          </>
        )}

        <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
          {list.length ? `ALL ${list.length} PAYMENT${list.length === 1 ? '' : 'S'}` : `NOTHING HERE IN ${monthName(month, 'long').toUpperCase()}`}
        </Text>
        {list.length > 0 && (
          <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
            {list.map((e, i) => (
              <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} sub={`${pretty(e.date)} · ${paidFrom(e.source)}${e.note ? ` · “${e.note}”` : ''}`} />
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

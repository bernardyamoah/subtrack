import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { CategoryIcon } from '@/components/category-icon';
import { ChipRow } from '@/components/chip-row';
import { ExpenseRow } from '@/components/expense-row';
import { IconButton } from '@/components/icon-button';
import { Mascot } from '@/components/mascot';
import { Screen } from '@/components/screen';
import { CountUp } from '@/components/count-up';
import { Text } from '@/components/text';
import { ToSortRow } from '@/components/to-sort-row';
import { useAmountsHidden } from '@/data/privacy';
import { categoryOf, useCategories, useExpenses, useToSort, type Expense } from '@/data/spending';
import { useToday } from '@/data/today';
import { cedi, cediShort } from '@/domain/money';
import { byCategory, FEES, inMonth, monthOf, SUBSCRIPTIONS, total } from '@/domain/spending';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, motion, radius, space } from '@/theme/tokens';

const MONTHS = 5;
const monthName = (key: string, style: 'short' | 'long') => new Date(key + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: style, timeZone: 'UTC' });
const dayLabel = (iso: string, today: string) => {
  const d = new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).toUpperCase();
  return iso === today ? `TODAY · ${d}` : d;
};

/**
 * 30 Spending (from Insights › All spending, or Home's card): everything that left your accounts this month. One loud number (the month's
 * total) with its split by category; what needs filing is a quiet row; the payments below
 * are grouped by day. Fees on a day collapse into one row.
 */
export default function Spending() {
  const today = useToday();
  const { c } = useTheme();
  useAmountsHidden();
  const expenses = useExpenses();
  const categories = useCategories();
  const toSort = useToSort();

  const months = useMemo(() => {
    const t = new Date(today + 'T00:00:00Z');
    return Array.from({ length: MONTHS }, (_, i) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  }, [today]);
  const [month, setMonth] = useState(months[0]);

  const list = useMemo(() => inMonth(expenses, month), [expenses, month]);
  const split = useMemo(() => byCategory(list), [list]);
  const sum = total(list);
  const subs = split.find((s) => s.category === SUBSCRIPTIONS)?.amount ?? 0;
  const sofar = month === monthOf(today);
  const days = [...new Set(list.map((e) => e.date))];

  // The split bar: the biggest five categories, then the rest in grey.
  const bar = split.slice(0, 5).map((s) => ({ color: categoryOf(s.category, categories).color, value: s.amount }));
  const rest = split.slice(5).reduce((n, s) => n + s.amount, 0);
  if (rest > 0) bar.push({ color: '#B8AFA4', value: rest });

  return (
    <Screen tabBar={false}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
        <Text variant="name" accessibilityRole="header">
          Spending
        </Text>
        <View style={{ width: 48 }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ marginHorizontal: -space.gutter, flexGrow: 0 }} contentContainerStyle={{ flexDirection: 'row', gap: 8, paddingHorizontal: space.gutter }}>
        {months.map((m) => {
          const on = m === month;
          return (
            <Pressable
              key={m}
              onPress={() => {
                haptic.select();
                setMonth(m);
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={monthName(m, 'long')}
              style={{ paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: on ? c.solid : c.surface, borderWidth: on ? border.width : border.soft, borderColor: c.line }}>
              <Text variant="label" color={on ? accent.sun : c.ink} style={{ fontSize: 14 }}>
                {monthName(m, 'short')}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {!list.length ? (
        <Animated.View key={month} entering={FadeIn.duration(motion.base)} style={{ alignItems: 'center', gap: 6, paddingTop: 40, paddingHorizontal: 12 }}>
          <Mascot state="sleepy" size="md" />
          <Text variant="heading" accessibilityRole="header" style={{ textAlign: 'center', marginTop: 6 }}>
            {sofar ? `Nothing spent yet in ${monthName(month, 'long')}` : `Nothing spent in ${monthName(month, 'long')}`}
          </Text>
          <View style={{ alignSelf: 'stretch', paddingTop: 14 }}>
            <Button label="Log a payment" onPress={() => router.push('/spend/log')} />
          </View>
        </Animated.View>
      ) : (
        <>
          <View style={{ padding: 18, gap: 10, borderRadius: radius.lg, backgroundColor: accent.mint, borderWidth: border.width, borderColor: accent.lineOnAccent, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}` }}>
            <Text variant="label" color="#1E1712B3" style={{ fontSize: 13 }}>
              {sofar ? `Spent so far in ${monthName(month, 'long')}` : `Spent in ${monthName(month, 'long')}`}
            </Text>
            <CountUp value={sum} color={accent.onAccent} />
            <View style={{ flexDirection: 'row', height: 12, borderRadius: 999, overflow: 'hidden', borderWidth: border.soft, borderColor: accent.lineOnAccent }}>
              {bar.map((b, i) => (
                <View key={i} style={{ flex: b.value, backgroundColor: b.color === '#1E1712' ? '#1E1712' : b.color, borderLeftWidth: i ? 1 : 0, borderLeftColor: accent.lineOnAccent }} />
              ))}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {subs > 0 && (
                <View style={{ paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, backgroundColor: '#1E1712' }}>
                  <Text variant="label" color={accent.sun}>
                    {cediShort(subs)} on subscriptions
                  </Text>
                </View>
              )}
              <Text variant="label" color="#1E1712B3" style={{ fontSize: 13 }}>
                {list.length} payment{list.length === 1 ? '' : 's'}
              </Text>
            </View>
          </View>

          <ToSortRow count={toSort.length} />

          <ChipRow>
            {split.map((s) => {
              const cat = categoryOf(s.category, categories);
              return (
                <Pressable
                  key={s.category}
                  onPress={() => router.push({ pathname: '/spend/category/[id]', params: { id: s.category, month } })}
                  accessibilityRole="button"
                  accessibilityLabel={`${cat.label}, ${cedi(s.amount)}`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 7, paddingLeft: 10, paddingRight: 12, borderRadius: 999, backgroundColor: pressed ? c.paper2 : c.surface, borderWidth: border.soft, borderColor: c.line })}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: cat.color, borderWidth: 1, borderColor: c.line }} />
                  <Text variant="label" style={{ fontSize: 13 }}>
                    {cat.label}
                  </Text>
                  <Text variant="label" soft style={{ fontSize: 13 }}>
                    {cediShort(s.amount)}
                  </Text>
                </Pressable>
              );
            })}
          </ChipRow>

          {days.map((d) => (
            <Day key={month + d} day={d} label={dayLabel(d, today)} list={list.filter((e) => e.date === d)} month={month} />
          ))}
        </>
      )}
    </Screen>
  );
}

function Day({ day, label, list, month }: { day: string; label: string; list: Expense[]; month: string }) {
  const { c } = useTheme();
  const categories = useCategories();
  const fees = list.filter((e) => e.category === FEES && e.origin === 'sms');
  const rows = list.filter((e) => !fees.includes(e));
  const feeTotal = total(fees);
  return (
    <Animated.View entering={FadeIn.duration(motion.fast)} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
          {label}
        </Text>
        <Text variant="label" soft>
          {cedi(total(list))}
        </Text>
      </View>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
        {rows.map((e, i) => (
          <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} />
        ))}
        {fees.length > 0 && (
          // A day's fees and E-levy read as one line; tapping shows every fee this month.
          <Pressable
            onPress={() => router.push({ pathname: '/spend/category/[id]', params: { id: FEES, month } })}
            accessibilityRole="button"
            accessibilityLabel={`Fees and E-levy, ${cedi(feeTotal)}`}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: rows.length ? 1 : 0, borderTopColor: c.inkFaint, backgroundColor: pressed ? c.paper2 : 'transparent' })}>
            <CategoryIcon category={categoryOf(FEES, categories)} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="name" style={{ fontSize: 15 }}>
                MoMo fees & E-levy
              </Text>
              <Text variant="detail" soft>
                Fees · {fees.length} payment{fees.length === 1 ? '' : 's'}
              </Text>
            </View>
            <Text variant="name" style={{ fontSize: 15 }}>
              {cedi(feeTotal)}
            </Text>
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { BrandIcon } from '@/components/brand-icon';
import { EmptyState } from '@/components/empty-state';
import { Burst } from '@/components/burst';
import { CategoryDonut } from '@/components/charts/category-donut';
import { SpendBars } from '@/components/charts/spend-bars';
import { PressCard } from '@/components/press-card';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { CountUp } from '@/components/count-up';
import { Text } from '@/components/text';
import { categoryLabels } from '@/data/categories';
import { useToday } from '@/data/today';
import { chargeHistory } from '@/domain/history';
import { usePriceChanges, useSubscriptions } from '@/data/store';
import { cedi, cediShort, monthlyEquivalent } from '@/domain/money';
import type { Subscription } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, motion, radius } from '@/theme/tokens';
import { useAmountsHidden } from '@/data/privacy';
import { categoryOf, useCategories, useExpenses, useToSort, type Category, type Expense } from '@/data/spending';
import { ExpenseRow } from '@/components/expense-row';
import { ToSortRow } from '@/components/to-sort-row';
import { CategoryIcon } from '@/components/category-icon';
import { byCategory, inMonth, monthOf, total } from '@/domain/spending';

type Range = 'Week' | 'Month' | 'Year';
type Scope = 'Subscriptions' | 'All spending';
const DAY = 86_400_000;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const factor: Record<Range, number> = { Week: 12 / 52, Month: 1, Year: 12 };
const rangeLabel: Record<Range, string> = { Week: 'This week', Month: 'This month', Year: 'This year' };

export default function Insights() {
  const today = useToday();
  const { c } = useTheme();
  useAmountsHidden(); // re-render when amounts are hidden or shown
  const subscriptions = useSubscriptions();
  const priceChanges = usePriceChanges();
  const expenses = useExpenses();
  const categories = useCategories();
  // Home's spending card opens this tab on All spending (?scope=all).
  const q = useLocalSearchParams<{ scope?: string }>();
  const [scope, setScope] = useState<Scope>(q.scope === 'all' ? 'All spending' : 'Subscriptions');
  // The tab stays mounted, so a later tap on the card has to switch it too (set during render, not in an effect).
  const [asked, setAsked] = useState(q.scope);
  if (q.scope !== asked) {
    setAsked(q.scope);
    if (q.scope === 'all') setScope('All spending');
  }
  const toSort = useToSort();
  const all = scope === 'All spending' && expenses.length > 0;
  const monthly = subscriptions.reduce((n, s) => n + monthlyEquivalent(s), 0);
  // What the bars show for each range, from the actual charge history (so it agrees with History).
  const series = useMemo(() => {
    const t = new Date(today + 'T00:00:00Z');
    const all = chargeHistory(subscriptions, '2024-01-01', today);
    const sum = (from: string, to: string) => Math.round(all.filter((ch) => ch.date >= from && ch.date <= to).reduce((n, ch) => n + ch.amount, 0));
    const day = (d: Date) => d.toISOString().slice(0, 10);
    const weeks = Array.from({ length: 6 }, (_, k) => {
      const end = new Date(t.getTime() - (5 - k) * 7 * 86_400_000);
      const start = new Date(end.getTime() - 6 * 86_400_000);
      return { label: k === 5 ? 'Now' : `${start.getUTCDate()}/${start.getUTCMonth() + 1}`, value: sum(day(start), day(end)) };
    });
    const months = Array.from({ length: 6 }, (_, k) => {
      const m = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - (5 - k), 1));
      const last = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0));
      return { label: m.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }).slice(0, 3), value: sum(day(m), day(last)) };
    });
    const years = [2024, 2025, 2026].map((y) => ({ label: y === t.getUTCFullYear() ? `${y} so far` : String(y), value: sum(`${y}-01-01`, `${y}-12-31`) }));
    return { Week: weeks, Month: months, Year: years } as Record<Range, { label: string; value: number }[]>;
  }, [subscriptions, today]);
  // All spending: what actually left your accounts, over the same ranges.
  const spendSeries = useMemo(() => {
    const t = new Date(today + 'T00:00:00Z');
    const sum = (from: string, to: string) => Math.round(total(expenses.filter((e) => e.date >= from && e.date <= to)));
    const weeks = Array.from({ length: 6 }, (_, k) => {
      const end = new Date(t.getTime() - (5 - k) * 7 * DAY);
      const start = new Date(end.getTime() - 6 * DAY);
      return { label: k === 5 ? 'Now' : `${start.getUTCDate()}/${start.getUTCMonth() + 1}`, value: sum(isoDay(start), isoDay(end)) };
    });
    const months = Array.from({ length: 6 }, (_, k) => {
      const m = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - (5 - k), 1));
      return { label: m.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }).slice(0, 3), value: Math.round(total(inMonth(expenses, isoDay(m).slice(0, 7)))) };
    });
    const years = [2024, 2025, 2026].map((y) => ({ label: y === t.getUTCFullYear() ? `${y} so far` : String(y), value: sum(`${y}-01-01`, `${y}-12-31`) }));
    return { Week: weeks, Month: months, Year: years } as Record<Range, { label: string; value: number }[]>;
  }, [expenses, today]);
  const spendFrom = (r: Range) => (r === 'Week' ? isoDay(new Date(Date.parse(today) - 6 * DAY)) : r === 'Month' ? monthOf(today) + '-01' : today.slice(0, 4) + '-01-01');
  const inRange = (r: Range) => expenses.filter((e) => e.date >= spendFrom(r) && e.date <= today);
  // The category that's already past last month's whole total by the most (10% at least).
  const thisMonth = inMonth(expenses, monthOf(today));
  const lastKey = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 2, 1)).toISOString().slice(0, 7);
  const lastMonth = inMonth(expenses, lastKey);
  const rise = byCategory(thisMonth)
    .map((x) => ({ ...x, before: total(lastMonth.filter((e) => e.category === x.category)) }))
    .filter((x) => x.before > 0 && x.amount > x.before * 1.1)
    .sort((a, b) => b.amount / b.before - a.amount / a.before)[0];

  const subSlices = Object.entries(subscriptions.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.category]: (acc[s.category] ?? 0) + monthlyEquivalent(s) }), {}))
    .map(([k, v]) => ({ key: k as Subscription['category'], value: Math.round(v) }))
    .sort((a, b) => b.value - a.value);
  const [range, setRange] = useState<Range>('Year');
  const [slice, setSlice] = useState<number | null>(null);
  const change = priceChanges.find((p) => subscriptions.some((s) => s.id === p.id));
  const changed = change && subscriptions.find((s) => s.id === change.id);
  const pct = change ? Math.round(((change.to - change.from) / change.from) * 100) : 0;

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="title">Insights</Text>
        {(subscriptions.length > 0 || all) && (
          <Segmented options={['Week', 'Month', 'Year'] as const} value={range} onChange={setRange} />
        )}
      </View>

      {expenses.length > 0 && (
        // Same sliding pill as Week/Month/Year: one way to show "chosen" on this screen.
        <Segmented
          fill
          options={['Subscriptions', 'All spending'] as const}
          value={scope}
          onChange={(k) => {
            setScope(k);
            setSlice(null);
          }}
        />
      )}

      {/* Switching scope crossfades the view below (150ms); the totals count to their new value. */}
      <Animated.View key={all ? 'all' : 'subs'} entering={FadeIn.duration(motion.fast)} style={{ gap: 16 }}>
      {all ? (
        <AllSpending
          label={range === 'Year' ? 'Spent this year' : range === 'Month' ? 'Spent this month' : 'Spent this week'}
          amount={total(inRange(range))}
          series={spendSeries[range]}
          slices={(() => {
            const split = byCategory(inRange(range));
            const top = split.slice(0, 4).map((x) => {
              const k = categoryOf(x.category, categories);
              return { key: x.category, label: k.label, value: Math.round(x.amount), color: k.color === '#1E1712' ? c.ink : k.color };
            });
            const rest = Math.round(split.slice(4).reduce((n, x) => n + x.amount, 0));
            return rest > 0 ? [...top, { key: 'rest', label: 'Everything else', value: rest, color: '#B8AFA4' }] : top;
          })()}
          centre={{ value: cediShort(total(inRange(range))), label: range === 'Year' ? 'this year' : range === 'Month' ? 'this month' : 'this week' }}
          slice={slice}
          onSlice={setSlice}
          toSort={toSort.length}
          latest={expenses.slice(0, 4)}
          categories={categories}
          rise={rise && { category: categoryOf(rise.category, categories), now: rise.amount, before: rise.before, lastMonth: new Date(lastKey + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }) }}
        />
      ) : !subscriptions.length ? (
        <EmptyState state="searching" title="Nothing to chart yet" action={{ label: 'Add a subscription', onPress: () => router.push('/add') }} />
      ) : (
        <>
          <View style={{ backgroundColor: accent.grape, borderRadius: radius.lg, borderWidth: border.width, borderColor: accent.lineOnAccent, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}`, padding: 18, gap: 12, overflow: 'hidden' }}>
            <Text variant="label" color="#FFFFFFCC">
              {rangeLabel[range]}
            </Text>
            <CountUp value={monthly * factor[range]} color="#FFFFFF" />
            <SpendBars data={series[range]} />
          </View>

          <Text variant="heading">Where it goes</Text>
          <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.width, borderColor: c.line, padding: 16, overflow: 'hidden' }}>
            <CategoryDonut
              slices={subSlices.map((b) => ({ key: b.key, label: categoryLabels[b.key].label, value: b.value, color: categoryLabels[b.key].color }))}
              selected={slice}
              onSelect={setSlice}
              centre={{ value: cediShort(monthly), label: 'a month' }}
            />
          </View>

          {change && changed && (
            <PressCard
              onPress={() => router.push(`/sub/${change.id}`)}
              fill={c.tomatoSoft}
              accessibilityLabel={`${changed.name} went up ${pct} percent`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, overflow: 'visible' }}>
              <BrandIcon slug={changed.brand} size={42} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="name">{`${changed.name} went up ${pct}%`}</Text>
                <Text variant="detail" soft>
                  {cedi(change.from)} → {cedi(change.to)} since {new Date(change.sinceDate + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })}
                </Text>
              </View>
              <View style={{ position: 'absolute', right: -6, top: -18 }}>
                <Burst label={`+${pct}%`} size={56} />
              </View>
            </PressCard>
          )}
        </>
      )}
      </Animated.View>
    </Screen>
  );
}

/** Insights for everything you spent: the same card, chart and alert, over the spending log. */
function AllSpending({ label, amount, series, slices, centre, slice, onSlice, rise, toSort, latest, categories }: { label: string; amount: number; series: { label: string; value: number }[]; slices: { key: string; label: string; value: number; color: string }[]; centre: { value: string; label: string }; slice: number | null; onSlice: (i: number | null) => void; rise?: { category: Category; now: number; before: number; lastMonth: string }; toSort: number; latest: Expense[]; categories: Category[] }) {
  const { c } = useTheme();
  const pct = rise ? Math.round(((rise.now - rise.before) / rise.before) * 100) : 0;
  return (
    <>
      <View style={{ backgroundColor: accent.grape, borderRadius: radius.lg, borderWidth: border.width, borderColor: accent.lineOnAccent, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}`, padding: 18, gap: 12, overflow: 'hidden' }}>
        <Text variant="label" color="#FFFFFFCC">
          {label}
        </Text>
        <CountUp value={amount} color="#FFFFFF" />
        <SpendBars data={series} />
      </View>

      <Text variant="heading">Where it goes</Text>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.width, borderColor: c.line, padding: 16, overflow: 'hidden' }}>
        <CategoryDonut slices={slices} selected={slice} onSelect={onSlice} centre={centre} />
      </View>

      {rise && (
        <PressCard
          onPress={() => router.push({ pathname: '/spend/category/[id]', params: { id: rise.category.id } })}
          fill={c.tomatoSoft}
          accessibilityLabel={`${rise.category.label} is up ${pct} percent`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, overflow: 'visible' }}>
          <CategoryIcon category={rise.category} size={42} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="name">{`${rise.category.label} is up ${pct}%`}</Text>
            <Text variant="detail" soft>
              {cedi(rise.now)} so far, {cedi(rise.before)} in all of {rise.lastMonth}
            </Text>
          </View>
          <View style={{ position: 'absolute', right: -6, top: -18 }}>
            <Burst label={`+${pct}%`} size={56} />
          </View>
        </PressCard>
      )}

      <ToSortRow count={toSort} />

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8 }}>
        <Text variant="heading">Latest payments</Text>
        <Pressable onPress={() => router.push('/spend')} accessibilityRole="button" accessibilityLabel="See all payments" hitSlop={10}>
          <Text variant="label" style={{ fontSize: 14 }}>
            See all
          </Text>
        </Pressable>
      </View>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
        {latest.map((e, i) => (
          <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} sub={`${categoryOf(e.category, categories).label} · ${new Date(e.date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}`} />
        ))}
      </View>
    </>
  );
}

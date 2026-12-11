import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { BrandIcon } from '@/components/brand-icon';
import { CategoryIcon } from '@/components/category-icon';
import { SpendBars } from '@/components/charts/spend-bars';
import { CountUp } from '@/components/count-up';
import { EmptyState } from '@/components/empty-state';
import { ScreenHeader } from '@/components/header';
import { ExpenseRow } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { Chip, InkCard, Section } from '@/components/ink';
import { Menu } from '@/components/menu';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { Text } from '@/components/text';
import { ToSortRow } from '@/components/to-sort-row';
import { categoryLabels } from '@/data/categories';
import { useAmountsHidden } from '@/data/privacy';
import { categoryOf, useCategories, useExpenses, useToSort, type Category, type Expense } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cutList, namesOf, overlapTitle, type Cut } from '@/domain/cut-list';
import { chargeHistory } from '@/domain/history';
import { cedi, monthlyEquivalent } from '@/domain/money';
import { byCategory, inMonth, monthOf, total } from '@/domain/spending';
import type { Subscription } from '@/domain/types';
import { weekdayDate } from '@/domain/today';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, fonts, motion, radius } from '@/theme/tokens';

type Range = 'Week' | 'Month' | 'Year';
type Scope = 'Subscriptions' | 'All spending';
type Point = { label: string; value: number };
const DAY = 86_400_000;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const factor: Record<Range, number> = { Week: 12 / 52, Month: 1, Year: 12 };
const rangeLabel: Record<Range, string> = { Week: 'This week', Month: 'This month', Year: 'This year' };
const spentLabel: Record<Range, string> = { Week: 'Spent this week', Month: 'Spent this month', Year: 'Spent this year' };
// Single-hue legend (DESIGN.md › Charts): the largest row is sun, the rest ink at stepped opacity.
const STEPS = ['FF', '59', '47', '33', '24'];

/** Change of the latest period on the one before it: "+21% on 2025". Nothing when there's no earlier figure. */
function versus(series: Point[], range: Range) {
  const now = series[series.length - 1];
  const before = series[series.length - 2];
  if (!now || !before || before.value <= 0) return null;
  const pct = Math.round(((now.value - before.value) / before.value) * 100);
  const on = range === 'Year' ? before.label : range === 'Month' ? before.label : 'last week';
  return `${pct >= 0 ? '+' : '−'}${Math.abs(pct)}% on ${on}`;
}

/** "Subscriptions ⌄" beside the title (M03): switches what the screen counts. Only there when spending is logged. */
function ScopeChip({ scope, onPress }: { scope: Scope; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`Showing ${scope.toLowerCase()}. Change`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingLeft: 14, paddingRight: 12, borderRadius: radius.pill, backgroundColor: pressed ? c.hairline : c.fill })}>
      <Text variant="label" color={c.ink}>
        {scope === 'Subscriptions' ? 'Subscriptions' : 'All spending'}
      </Text>
      <Icon ios="chevron.down" android="expand_more" size={16} color={c.inkSoft} />
    </Pressable>
  );
}

/** A figure tile (M03): label over a 24 px figure, half the width, radius 24. */
function Tile({ label, value, tone }: { label: string; value: string; tone?: string }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flex: 1, gap: 4, padding: 16, borderRadius: 24, borderCurve: 'continuous', backgroundColor: c.surface }}>
      <Text variant="caption" soft numberOfLines={1}>
        {label}
      </Text>
      <Text variant="title" color={tone ?? c.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 20, lineHeight: 26, letterSpacing: -0.3 }}>
        {value}
      </Text>
    </View>
  );
}

/** The one ink card: the range's total and its bars (M03); a foot line only on All spending. */
function TotalCard({ label, amount, series, foot = [null, null] }: { label: string; amount: number; series: Point[]; foot?: [string | null, string | null] }) {
  const { c } = useTheme();
  return (
    <InkCard>
      <View style={{ gap: 4 }}>
        <Text variant="caption" color={c.heroSoft}>
          {label}
        </Text>
        <CountUp value={amount} color={c.heroInk} />
      </View>
      <SpendBars data={series} ink={c.heroInk} />
      {(foot[0] || foot[1]) && (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
          <Text variant="caption" color={c.heroSoft}>
            {foot[0] ?? ''}
          </Text>
          {foot[1] && (
            <Text variant="label" color={c.heroInk}>
              {foot[1]}
            </Text>
          )}
        </View>
      )}
    </InkCard>
  );
}

/** "Where it goes": a list with the amount and a thin single-hue bar, largest first. */
function WhereItGoes({ rows, unit }: { rows: { key: string; label: string; value: number }[]; unit: string }) {
  const { c } = useTheme();
  const max = Math.max(...rows.map((r) => r.value), 1);
  if (!rows.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 4 }}>
        <Text variant="section" accessibilityRole="header">
          Where it goes
        </Text>
        <Text variant="caption" soft>
          {unit}
        </Text>
      </View>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        {rows.map((r, i) => (
          <Fragment key={r.key}>
            {i > 0 && <View style={{ height: 1, backgroundColor: c.hairline, marginLeft: 16 }} />}
            <View accessible accessibilityLabel={`${r.label}, ${cedi(r.value)} ${unit}`} style={{ paddingVertical: 14, paddingHorizontal: 16, gap: 10 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Text variant="body" numberOfLines={1} style={{ flexShrink: 1 }}>
                  {r.label}
                </Text>
                <Text variant="body" style={{ fontFamily: fonts.bodySemi }}>
                  {cedi(r.value)}
                </Text>
              </View>
              <View style={{ height: 6, width: `${Math.max(4, (r.value / max) * 100)}%`, borderRadius: 3, backgroundColor: i === 0 ? accent.sun : `${c.ink}${STEPS[Math.min(i, STEPS.length - 1)]}` }} />
            </View>
          </Fragment>
        ))}
      </View>
    </View>
  );
}

const monthName = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });

/**
 * K03c Worth a look: the cut list (domain/cut-list.ts), biggest saving first. Plans that do the
 * same job (opens the overlap sheet), price rises and plans gone quiet (open the plan). Nothing to
 * say, no section.
 */
function WorthALook({ cuts }: { cuts: Cut[] }) {
  const { c } = useTheme();
  if (!cuts.length) return null;
  const row = (cut: Cut) => {
    if (cut.kind === 'overlap')
      return {
        lead: (
          // Two of the plans' logos, stacked, in the 48 px slot.
          <View style={{ width: 48, height: 48 }}>
            <View style={{ position: 'absolute', left: 0, top: 0 }}>
              <BrandIcon slug={cut.subs[0].brand} label={cut.subs[0].name} size={34} />
            </View>
            <View style={{ position: 'absolute', left: 12, top: 12, borderRadius: 12, borderWidth: 2, borderColor: c.surface }}>
              <BrandIcon slug={cut.subs[1].brand} label={cut.subs[1].name} size={34} />
            </View>
          </View>
        ),
        tag: 'overlap' as const,
        title: overlapTitle(cut.category, cut.subs.length),
        detail: `Keep one, save ${cedi(cut.upTo)} a year`,
        label: `${overlapTitle(cut.category, cut.subs.length)}: ${namesOf(cut.subs)}. Keep one, save up to ${cedi(cut.upTo)} a year`,
        go: () => router.push({ pathname: '/overlap/[category]', params: { category: cut.category } }),
      };
    if (cut.kind === 'rise') {
      const pct = Math.round(((cut.rise.to - cut.rise.from) / cut.rise.from) * 100);
      return {
        lead: <BrandIcon slug={cut.sub.brand} label={cut.sub.name} size={48} />,
        tag: 'rise' as const,
        title: `${cut.sub.name} went up ${pct}%`,
        detail: `${cedi(cut.rise.from)} to ${cedi(cut.rise.to)} since ${monthName(cut.rise.sinceDate)}`,
        label: `${cut.sub.name} went up ${pct} percent`,
        go: () => router.push(`/sub/${cut.sub.id}`),
      };
    }
    return {
      lead: <BrandIcon slug={cut.sub.brand} label={cut.sub.name} size={48} />,
      tag: 'quiet' as const,
      title: cut.sub.name,
      detail: `No charge since ${monthName(cut.lastCharge)}`,
      label: `${cut.sub.name}: no charge since ${monthName(cut.lastCharge)}`,
      go: () => router.push(`/sub/${cut.sub.id}`),
    };
  };
  // The tag on each row (M03): what kind of saving it is, in its own tint.
  const tags = { overlap: ['Overlap', c.successSoft, c.success], rise: ['Price up', c.dangerSoft, c.danger], quiet: ['Quiet', c.fill, c.ink] } as const;
  return (
    <View style={{ gap: 8 }}>
      <Text variant="section" accessibilityRole="header" style={{ paddingHorizontal: 4 }}>
        Worth a look
      </Text>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        {cuts.map((cut, i) => {
          const r = row(cut);
          return (
            <Pressable
              key={cut.key}
              onPress={r.go}
              accessibilityRole="button"
              accessibilityLabel={r.label}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
              {r.lead}
              <View style={{ flex: 1, gap: 4, minHeight: 80, justifyContent: 'center', paddingVertical: 14, paddingRight: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Text variant="body" style={{ fontFamily: fonts.bodySemi, flexShrink: 1 }} numberOfLines={1}>
                    {r.title}
                  </Text>
                  <View style={{ height: 28, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: tags[r.tag][1] }}>
                    <Text variant="micro" color={tags[r.tag][2]} style={{ fontFamily: fonts.bodySemi }}>
                      {tags[r.tag][0]}
                    </Text>
                  </View>
                </View>
                <Text variant="caption" soft numberOfLines={1}>
                  {r.detail}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

/** A rise worth knowing: a plain row with the danger chip, opening what went up. */
function RiseRow({ lead, title, detail, pct, label, onPress }: { lead: ReactNode; title: string; detail: string; pct: number; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 80, paddingVertical: 14, paddingHorizontal: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: pressed ? c.fill : c.surface })}>
      {lead}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" soft>
          {detail}
        </Text>
      </View>
      <Chip tone="danger" label={`+${pct}%`} />
      <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />
    </Pressable>
  );
}

export default function Insights() {
  const { c } = useTheme();
  const today = useToday();
  useAmountsHidden(); // re-render when amounts are hidden or shown
  const subscriptions = useSubscriptions();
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
  const [picking, setPicking] = useState(false);
  const toSort = useToSort();
  const all = scope === 'All spending' && expenses.length > 0;
  const monthly = subscriptions.reduce((n, s) => n + monthlyEquivalent(s), 0);
  // What the bars show for each range, from the actual charge history (so it agrees with History).
  const series = useMemo(() => {
    const t = new Date(today + 'T00:00:00Z');
    const all = chargeHistory(subscriptions, '2024-01-01', today);
    const sum = (from: string, to: string) => Math.round(all.filter((ch) => ch.date >= from && ch.date <= to).reduce((n, ch) => n + ch.amount, 0));
    const weeks = Array.from({ length: 6 }, (_, k) => {
      const end = new Date(t.getTime() - (5 - k) * 7 * DAY);
      const start = new Date(end.getTime() - 6 * DAY);
      return { label: k === 5 ? 'Now' : `${start.getUTCDate()}/${start.getUTCMonth() + 1}`, value: sum(isoDay(start), isoDay(end)) };
    });
    const months = Array.from({ length: 6 }, (_, k) => {
      const m = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - (5 - k), 1));
      const last = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 0));
      return { label: m.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }).slice(0, 3), value: sum(isoDay(m), isoDay(last)) };
    });
    const years = [2024, 2025, 2026].map((y) => ({ label: y === t.getUTCFullYear() ? `${y} so far` : String(y), value: sum(`${y}-01-01`, `${y}-12-31`) }));
    return { Week: weeks, Month: months, Year: years } as Record<Range, Point[]>;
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
    return { Week: weeks, Month: months, Year: years } as Record<Range, Point[]>;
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

  const subRows = Object.entries(subscriptions.reduce<Record<string, number>>((acc, s) => ({ ...acc, [s.category]: (acc[s.category] ?? 0) + monthlyEquivalent(s) }), {}))
    .map(([k, v]) => ({ key: k, label: categoryLabels[k as Subscription['category']].label, value: Math.round(v) }))
    .sort((a, b) => b.value - a.value);
  const [range, setRange] = useState<Range>('Year');
  // Insights › Worth a look: overlaps, price rises, plans gone quiet.
  const cuts = useMemo(() => cutList(subscriptions, today), [subscriptions, today]);
  const scopeChip =
    expenses.length > 0 ? (
      <ScopeChip
        scope={all ? 'All spending' : 'Subscriptions'}
        onPress={() => {
          haptic.select();
          setPicking(true);
        }}
      />
    ) : undefined;

  // M03 tiles: plans, the average plan a month, what's due in the next seven days, what dropping overlaps saves a month.
  const weekEnd = new Date(Date.parse(today) + 6 * DAY).toISOString().slice(0, 10);
  const dueWeek = subscriptions.filter((s) => s.nextCharge >= today && s.nextCharge <= weekEnd).reduce((n, s) => n + s.amount, 0);
  const couldSave = cuts.reduce((n, x) => n + (x.kind === 'overlap' ? x.upTo : 0), 0) / 12;

  return (
    <Screen>
      <ScreenHeader title="Insights" actions={scopeChip} />
      {(subscriptions.length > 0 || all) && <Segmented fill options={['Week', 'Month', 'Year'] as const} value={range} onChange={setRange} />}

      <Menu
        open={picking}
        onClose={() => setPicking(false)}
        title="Show"
        items={(['Subscriptions', 'All spending'] as const).map((k) => {
          const on = k === (all ? 'All spending' : 'Subscriptions');
          return { label: k, ios: on ? 'checkmark.circle.fill' : 'circle', android: on ? 'check_circle' : 'radio_button_unchecked', onPress: () => setScope(k) };
        })}
      />

      {/* Switching scope crossfades the view below (150ms); the totals count to their new value. */}
      <Animated.View key={all ? 'all' : 'subs'} entering={FadeIn.duration(motion.fast)} style={{ gap: 24, flexGrow: 1 }}>
        {all ? (
          <AllSpending
            range={range}
            amount={total(inRange(range))}
            series={spendSeries[range]}
            rows={(() => {
              const split = byCategory(inRange(range));
              const top = split.slice(0, 4).map((x) => ({ key: x.category, label: categoryOf(x.category, categories).label, value: Math.round(x.amount) }));
              const rest = Math.round(split.slice(4).reduce((n, x) => n + x.amount, 0));
              return rest > 0 ? [...top, { key: 'rest', label: 'Everything else', value: rest }] : top;
            })()}
            toSort={toSort.length}
            latest={expenses.slice(0, 4)}
            categories={categories}
            rise={rise && { category: categoryOf(rise.category, categories), now: rise.amount, before: rise.before, lastMonth: new Date(lastKey + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' }) }}
          />
        ) : !subscriptions.length ? (
          <EmptyState state="searching" title="Nothing to chart yet" action={{ label: 'Add a subscription', onPress: () => router.push('/add') }} />
        ) : (
          <>
            <TotalCard label={rangeLabel[range]} amount={monthly * factor[range]} series={series[range]} />
            {range === 'Year' && (
              <Pressable
                onPress={() => router.push('/year')}
                accessibilityRole="button"
                accessibilityLabel="Year of rings"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.aHairline, opacity: pressed ? 0.6 : 1 })}>
                <Text color={c.aText} style={{ flex: 1, fontFamily: fonts.body, fontSize: 15, lineHeight: 20 }}>
                  Year of rings
                </Text>
                <Icon ios="chevron.right" android="chevron_right" size={18} color={c.aText3} />
              </Pressable>
            )}

            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Tile label="Plans" value={String(subscriptions.length)} />
                <Tile label="Average plan" value={cedi(Math.round(monthly / subscriptions.length))} />
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Tile label="Due this week" value={cedi(dueWeek)} />
                <Tile label="Could save" value={cedi(Math.round(couldSave))} tone={couldSave > 0 ? c.success : undefined} />
              </View>
            </View>

            <WorthALook cuts={cuts} />

            <WhereItGoes rows={subRows} unit="a month" />
          </>
        )}
      </Animated.View>
    </Screen>
  );
}

/** Insights for everything you spent: the same card, list and alert, over the spending log. */
function AllSpending({
  range,
  amount,
  series,
  rows,
  rise,
  toSort,
  latest,
  categories,
}: {
  range: Range;
  amount: number;
  series: Point[];
  rows: { key: string; label: string; value: number }[];
  rise?: { category: Category; now: number; before: number; lastMonth: string };
  toSort: number;
  latest: Expense[];
  categories: Category[];
}) {
  const { c } = useTheme();
  const pct = rise ? Math.round(((rise.now - rise.before) / rise.before) * 100) : 0;
  return (
    <>
      <TotalCard label={spentLabel[range]} amount={amount} series={series} foot={[null, versus(series, range)]} />

      <WhereItGoes rows={rows} unit={rangeLabel[range].toLowerCase()} />

      {rise && (
        <RiseRow
          lead={<CategoryIcon category={rise.category} size={48} />}
          title={`${rise.category.label} is up`}
          detail={`${cedi(rise.now)} so far, ${cedi(rise.before)} in all of ${rise.lastMonth}`}
          pct={pct}
          label={`${rise.category.label} is up ${pct} percent`}
          onPress={() => router.push({ pathname: '/spend/category/[id]', params: { id: rise.category.id } })}
        />
      )}

      <ToSortRow count={toSort} />

      {latest.length > 0 && (
        <Section>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4 }}>
            <Text variant="section" accessibilityRole="header">
              Latest payments
            </Text>
            <Pressable onPress={() => router.push('/spend')} accessibilityRole="button" accessibilityLabel="See all payments" hitSlop={14}>
              <Text variant="caption" soft>
                See all
              </Text>
            </Pressable>
          </View>
          <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
            {latest.map((e, i) => (
              <ExpenseRow
                key={e.id}
                e={e}
                categories={categories}
                first={i === 0}
                sub={`${categoryOf(e.category, categories).label} · ${weekdayDate(e.date)}`}
              />
            ))}
          </View>
        </Section>
      )}
    </>
  );
}

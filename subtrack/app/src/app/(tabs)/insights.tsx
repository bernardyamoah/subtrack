import { router, useLocalSearchParams } from 'expo-router';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { BrandIcon } from '@/components/brand-icon';
import { CategoryIcon } from '@/components/category-icon';
import { CountUp } from '@/components/count-up';
import { SpendBars } from '@/components/charts/spend-bars';
import { EmptyState } from '@/components/empty-state';
import { ExpenseRow } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { AaveScreen, AHeading, APill } from '@/components/aave';
import { Menu } from '@/components/menu';
import { PressCard } from '@/components/press-card';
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
import { fitFont, shareArcs } from '@/domain/rings';
import { SegmentRing } from '@/features/rings/segment-ring';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, motion, radius } from '@/theme/tokens';

type Range = 'Week' | 'Month' | 'Year';
type Scope = 'Subscriptions' | 'All spending';
type Point = { label: string; value: number };
const DAY = 86_400_000;
const out = Easing.bezier(...motion.easing.out);
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const factor: Record<Range, number> = { Week: 12 / 52, Month: 1, Year: 12 };
const rangeLabel: Record<Range, string> = { Week: 'This week', Month: 'This month', Year: 'This year' };
const spentLabel: Record<Range, string> = { Week: 'Spent this week', Month: 'Spent this month', Year: 'Spent this year' };

/** Change of the latest period on the one before it: "+21% on 2025". Nothing when there's no earlier figure. */
function versus(series: Point[], range: Range) {
  const now = series[series.length - 1];
  const before = series[series.length - 2];
  if (!now || !before || before.value <= 0) return null;
  const pct = Math.round(((now.value - before.value) / before.value) * 100);
  const on = range === 'Year' ? before.label : range === 'Month' ? before.label : 'last week';
  return `${pct >= 0 ? '+' : '−'}${Math.abs(pct)}% on ${on}`;
}

/** "Subscriptions ⌄" under the title (M03): switches what the screen counts. Only there when spending is logged. */
function ScopeChip({ scope, onPress }: { scope: Scope; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ alignSelf: 'flex-start' }}>
      <PressCard
        onPress={onPress}
        hitSlop={6}
        accessibilityLabel={`Showing ${scope.toLowerCase()}. Change`}
        fill={c.aFill}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingLeft: 14, paddingRight: 12, borderRadius: radius.pill }}>
        <Text variant="body" color={c.aText} style={{ fontSize: 14 }}>
          {scope === 'Subscriptions' ? 'Subscriptions' : 'All spending'}
        </Text>
        <Icon ios="chevron.down" android="expand_more" size={16} color={c.aText3} />
      </PressCard>
    </View>
  );
}

const tileFigure = { fontFamily: fonts.body, fontSize: 22, lineHeight: 28, letterSpacing: -0.8 } as const;

/** A figure tile (M03): label over a 22 px figure, half the width, `aSurface`, radius 20. Money (`amount`) counts to its value. */
function Tile({ label, value, amount, tone }: { label: string; value?: string; amount?: number; tone?: string }) {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${value ?? cedi(amount ?? 0)}`} style={{ flex: 1, gap: 4, padding: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.aSurface }}>
      <Text variant="caption" color={c.aText2} numberOfLines={1}>
        {label}
      </Text>
      {amount === undefined ? (
        <Text variant="body" color={tone ?? c.aText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={tileFigure}>
          {value}
        </Text>
      ) : (
        // CountUp's native field can't adjustsFontSizeToFit; a big amount steps down to fit the ~140 wide half tile.
        <CountUp value={amount} color={tone ?? c.aText} style={{ ...tileFigure, fontSize: fitFont(cedi(amount), 140, 22, 15), lineHeight: 28 }} />
      )}
    </View>
  );
}

/** A legend row: the pick fades its `aFill` in over 150ms ease-out, and a press shows the same fill. */
function LegendRow({ on, first, plain, children, ...press }: { on: boolean; first: boolean; plain: boolean; children: ReactNode; onPress: () => void; disabled: boolean; accessibilityLabel: string }) {
  const { c } = useTheme();
  const sel = useSharedValue(on ? 1 : 0);
  const pressed = useSharedValue(0);
  useEffect(() => {
    sel.set(withTiming(on ? 1 : 0, { duration: motion.fast, easing: out }));
  }, [on, sel]);
  const fill = useAnimatedStyle(() => ({ opacity: Math.max(sel.get(), pressed.get()) }));
  return (
    <Pressable
      {...press}
      onPressIn={() => pressed.set(withTiming(1, { duration: motion.press, easing: out }))}
      onPressOut={() => pressed.set(withTiming(0, { duration: motion.release, easing: out }))}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 46, paddingHorizontal: 8, marginHorizontal: -8, borderTopWidth: first ? 0 : 1, borderTopColor: plain ? c.aHairline : 'transparent' }}>
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: first || plain ? 0 : -1, bottom: 0, left: 0, right: 0, borderRadius: radius.md, backgroundColor: c.aFill }, fill]} />
      {children}
    </Pressable>
  );
}

type Row = { key: string; label: string; value: number };

/**
 * The one loud element (B03c): where the money goes as a ring of categories, the total in the middle, then the
 * legend with each share and amount. The ring sweeps in once on mount.
 */
function WhereItGoes({ rows, label, amount, foot, of }: { rows: Row[]; label: string; amount: number; foot: string; of: 'plans' | 'spending' }) {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  const { c } = useTheme();
  const [picked, setPicked] = useState<string | null>(null);
  const tones = [c.aViolet, c.aText, c.aText3, c.aVioletSoft, c.aBorder, c.aVioletText, c.aFill];
  const sum = rows.reduce((n, r) => n + r.value, 0);
  const pct = (v: number) => (sum ? Math.round((v / sum) * 100) : 0);
  const arcs = shareArcs(
    rows.map((r) => r.value),
    0.012,
  ).flatMap((a, i) => (a ? [{ ...a, key: rows[i].key, color: tones[i % tones.length], label: `${rows[i].label}, ${cedi(rows[i].value)}` }] : []));
  // A picked category takes the middle: its name, amount and share; else the total.
  const row = rows.find((r) => r.key === picked && r.value > 0);
  // A pick whose category has nothing in this range is dropped (set during render, not in an effect).
  if (picked !== null && !row) setPicked(null);
  const centre = row ? { label: row.label, value: row.value, figure: cedi(row.value), foot: `${pct(row.value)}% of ${of}` } : { label, value: amount, figure: cedi(amount), foot };
  // The middle is 200 wide inside the 236 hole; the figure steps down to stay whole on one line.
  const size = fitFont(centre.figure, 200, 44);
  const pick = (key: string | null) => {
    if (key !== picked) haptic.select();
    setPicked(key);
  };
  return (
    <View style={{ gap: 20 }}>
      <SegmentRing arcs={arcs} size={280} stroke={22} motion="sweep" selected={picked} onSelect={setPicked} label="Categories">
        <View accessible accessibilityLabel={`${centre.label}: ${centre.figure}, ${centre.foot}`} style={{ alignItems: 'center', gap: 2, width: 200 }}>
          {/* A pick crossfades the words in (150ms); the figure counts to its new value. */}
          <Animated.View key={`label:${centre.label}`} entering={FadeIn.duration(motion.fast)}>
            <Text variant="caption" color={c.aText2} numberOfLines={2} style={{ textAlign: 'center' }}>
              {centre.label}
            </Text>
          </Animated.View>
          <CountUp value={centre.value} style={{ fontFamily: fonts.body, fontSize: size, lineHeight: size + 6, letterSpacing: -size * 0.05 }} />
          <Animated.View key={`foot:${centre.label}`} entering={FadeIn.duration(motion.fast)}>
            <Text variant="caption" color={c.aText3} numberOfLines={2} style={{ fontSize: 12, lineHeight: 16, textAlign: 'center' }}>
              {centre.foot}
            </Text>
          </Animated.View>
        </View>
      </SegmentRing>
      {rows.length > 0 && (
        <View>
          {rows.map((r, i) => {
            const on = r.key === row?.key;
            return (
              <LegendRow key={r.key} on={on} first={!i} plain={!on && rows[i - 1]?.key !== row?.key} onPress={() => pick(on ? null : r.key)} disabled={r.value <= 0} accessibilityLabel={`${r.label}, ${pct(r.value)} percent, ${cedi(r.value)}`}>
                <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: tones[i % tones.length] }} />
                <Text variant="body" color={c.aText} numberOfLines={1} style={{ flex: 1 }}>
                  {r.label}
                </Text>
                <Text variant="caption" color={c.aText3}>
                  {pct(r.value)}%
                </Text>
                <Text variant="body" color={c.aText} style={{ minWidth: 88, textAlign: 'right' }}>
                  {cedi(r.value)}
                </Text>
              </LegendRow>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** How the range moved, as quiet bars under the ring. */
function OverTime({ series }: { series: Point[] }) {
  'use no memo'; // SpendBars' figures read the hide-amounts flag at call time
  const { c } = useTheme();
  if (!series.some((p) => p.value > 0)) return null;
  return (
    <View style={{ gap: 12 }}>
      <AHeading>Over time</AHeading>
      <View style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', padding: 16 }}>
        <SpendBars data={series} ink={c.aText} />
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
  'use no memo'; // cedi() reads the hide-amounts flag at call time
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
            <View style={{ position: 'absolute', left: 12, top: 12, borderRadius: 12, borderWidth: 2, borderColor: c.aCanvas }}>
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
  const tags = { overlap: ['Overlap', c.aVioletSoft, c.aVioletText], rise: ['Price up', c.aDangerSoft, c.aDanger], quiet: ['Quiet', c.aFill, c.aText] } as const;
  return (
    <View style={{ gap: 4 }}>
      <AHeading>Worth a look</AHeading>
      <View>
        {cuts.map((cut, i) => {
          const r = row(cut);
          return (
            <Pressable
              key={cut.key}
              onPress={r.go}
              accessibilityRole="button"
              accessibilityLabel={r.label}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 8, marginHorizontal: -8, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: pressed ? c.aFill : 'transparent' })}>
              {r.lead}
              <View style={{ flex: 1, gap: 4, minHeight: 76, justifyContent: 'center', paddingVertical: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Text variant="body" color={c.aText} style={{ flexShrink: 1 }} numberOfLines={1}>
                    {r.title}
                  </Text>
                  <APill label={tags[r.tag][0]} bg={tags[r.tag][1]} fg={tags[r.tag][2]} />
                </View>
                <Text variant="caption" color={c.aText3} numberOfLines={1}>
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
    <PressCard onPress={onPress} accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 80, paddingVertical: 14, paddingHorizontal: 16 }}>
      {lead}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" color={c.aText} numberOfLines={1}>
          {title}
        </Text>
        <Text variant="caption" color={c.aText3}>
          {detail}
        </Text>
      </View>
      <APill label={`+${pct}%`} bg={c.aDangerSoft} fg={c.aDanger} />
      <Icon ios="chevron.right" android="chevron_right" size={18} color={c.aText3} />
    </PressCard>
  );
}

export default function Insights() {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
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
        onPress={() => setPicking(true)} // PressCard gives the haptic
      />
    ) : undefined;

  // M03 tiles: plans, the average plan a month, what's due in the next seven days, what dropping overlaps saves a month.
  const weekEnd = new Date(Date.parse(today) + 6 * DAY).toISOString().slice(0, 10);
  const dueWeek = subscriptions.filter((s) => s.nextCharge >= today && s.nextCharge <= weekEnd).reduce((n, s) => n + s.amount, 0);
  const couldSave = cuts.reduce((n, x) => n + (x.kind === 'overlap' ? x.upTo : 0), 0) / 12;

  return (
    <AaveScreen tab title="Insights" actions={(subscriptions.length > 0 || all) && <Segmented aave small options={['Week', 'Month', 'Year'] as const} value={range} onChange={setRange} />}>
      {scopeChip}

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
            <WhereItGoes
              rows={subRows.map((r) => ({ ...r, value: Math.round(r.value * factor[range]) }))}
              label="Plans cost you"
              of="plans"
              amount={monthly * factor[range]}
              foot={range === 'Month' ? 'a month' : `${range === 'Year' ? 'a year' : 'a week'} · ${cedi(Math.round(monthly))} a month`}
            />
            {range === 'Year' && (
              <Animated.View entering={FadeIn.duration(motion.fast)}>
                <Pressable
                  onPress={() => router.push('/year')}
                  accessibilityRole="button"
                  accessibilityLabel="Year of rings"
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    minHeight: 56,
                    paddingHorizontal: 8,
                    marginHorizontal: -8,
                    borderTopWidth: 1,
                    borderBottomWidth: 1,
                    borderColor: c.aHairline,
                    backgroundColor: pressed ? c.aFill : 'transparent',
                  })}>
                  <Text variant="body" color={c.aText} style={{ flex: 1 }}>
                    Year of rings
                  </Text>
                  <Icon ios="chevron.right" android="chevron_right" size={18} color={c.aText3} />
                </Pressable>
              </Animated.View>
            )}

            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Tile label="Plans" value={String(subscriptions.length)} />
                <Tile label="Average plan" amount={Math.round(monthly / subscriptions.length)} />
              </View>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Tile label="Due this week" amount={dueWeek} />
                <Tile label="Could save" amount={Math.round(couldSave)} tone={couldSave > 0 ? c.aSuccess : undefined} />
              </View>
            </View>

            <WorthALook cuts={cuts} />

            <OverTime series={series[range]} />
          </>
        )}
      </Animated.View>
    </AaveScreen>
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
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  const { c } = useTheme();
  const pct = rise ? Math.round(((rise.now - rise.before) / rise.before) * 100) : 0;
  return (
    <>
      <WhereItGoes rows={rows} of="spending" label={spentLabel[range]} amount={amount} foot={versus(series, range) ?? rangeLabel[range]} />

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

      <OverTime series={series} />

      {latest.length > 0 && (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AHeading>Latest payments</AHeading>
            <PressCard onPress={() => router.push('/spend')} accessibilityLabel="See all payments" hitSlop={14} fill="transparent">
              <Text variant="caption" color={c.aText3}>
                See all
              </Text>
            </PressCard>
          </View>
          <View style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
            {latest.map((e, i) => (
              <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} sub={`${categoryOf(e.category, categories).label} · ${weekdayDate(e.date)}`} />
            ))}
          </View>
        </View>
      )}
    </>
  );
}

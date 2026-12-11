import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, LayoutAnimationConfig, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ARoundButton, StatusScrim } from '@/components/aave';
import { CategoryIcon } from '@/components/category-icon';
import { CountUp } from '@/components/count-up';
import { EmptyState } from '@/components/empty-state';
import { BrandIcon } from '@/components/brand-icon';
import { ExpenseRow, paidFrom, sourceLogo } from '@/components/expense-row';
import { SortButton } from '@/components/filter-button';
import { Icon } from '@/components/icon';
import { Menu } from '@/components/menu';
import { PressCard, ScalePress } from '@/components/press-card';
import { Text } from '@/components/text';
import { ToSortRow } from '@/components/to-sort-row';
import { setPrefs, usePrefs } from '@/data/prefs';
import { useAmountsHidden } from '@/data/privacy';
import { categoryOf, useCategories, useChargeGroups, useExpenses, useRefunded, useSpending, useToSort, type Category, type Expense } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { sortRows } from '@/domain/list-sort';
import { spentIn, spentList } from '@/domain/month-feed';
import { cedi } from '@/domain/money';
import { byCategory, FEES, inMonth, matchesSearch, monthOf, SUBSCRIPTIONS, total, twiceLabel } from '@/domain/spending';
import { monthName } from '@/domain/today';
import { haptic } from '@/lib/haptics';
import { BandPage, GrowBar, Heading, PageTop } from '@/screens/band';
import { figure } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius, space } from '@/theme/tokens';

const MONTHS = 5;
const out = Easing.bezier(...motion.easing.out);
const dayLabel = (iso: string, today: string) =>
  iso === today ? 'Today' : new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(iso.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}), timeZone: 'UTC' });
/** Converted amounts (dollars and other currencies) make a sum approximate. */
const approx = (list: Expense[]) => (list.some((e) => e.usd || e.fx) ? '≈ ' : '');
/** Newest first within a day: by the time of day where it's known. */
const byTime = (a: Expense, b: Expense) => (b.at ?? '').localeCompare(a.at ?? '');
/** Search shows at most this many payments; the line above still counts them all. */
const SHOWN = 150;

/** A link pill under the figure ("GH₵ 38 fees ›"): `aFill`, 32 high, a 48 hit area. */
function BandLink({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <ScalePress
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={8}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingLeft: 12, paddingRight: 8, borderRadius: radius.pill, backgroundColor: c.aFill }}>
      <Text variant="body" color={c.aText} style={{ fontSize: 13, lineHeight: 18 }}>
        {label}
      </Text>
      <Icon ios="chevron.right" android="chevron_right" size={14} color={c.aText3} />
    </ScalePress>
  );
}

/**
 * The month pulse: a bar per day of the month, as tall as what went out that day. Today is violet and the days still
 * to come are faint; a past month has its biggest day in violet. The bars grow in on mount.
 */
function Pulse({ month, list, today }: { month: string; list: Expense[]; today: string }) {
  const { c } = useTheme();
  const [y, m] = month.split('-').map(Number);
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const perDay = Array.from({ length }, () => 0);
  for (const e of list) perDay[Number(e.date.slice(8)) - 1] += e.amount;
  const max = Math.max(...perDay, 1);
  const now = month === monthOf(today) ? Number(today.slice(8)) - 1 : -1;
  const top = perDay.indexOf(Math.max(...perDay));
  const hot = now >= 0 ? now : top;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Spending by day${max > 1 ? `, most on day ${top + 1}` : ''}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 56 }}>
      {perDay.map((v, i) => (
        <GrowBar key={i} index={i} style={{ flex: 1, height: Math.max(4, Math.round((v / max) * 56)), borderRadius: 3, backgroundColor: i === hot ? c.aViolet : now >= 0 && i > now ? c.aFill : c.aBorder }} />
      ))}
    </View>
  );
}

/** A category as a card in the side-scrolling row: a hairline outline, glyph on a round, the amount, the name. Plans lead in violet. */
function CategoryCard({ cat, amount, month }: { cat: Category; amount: number; month: string }) {
  'use no memo';
  const { c } = useTheme();
  const loud = cat.id === SUBSCRIPTIONS;
  return (
    <PressCard
      onPress={() => router.push({ pathname: '/spend/category/[id]', params: { id: cat.id, month } })}
      accessibilityLabel={`${cat.label}, ${cedi(amount)}`}
      fill="transparent"
      outline={c.aHairline}
      style={{ width: 140, padding: 16, gap: 14 }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: loud ? c.aVioletSoft : c.aFill, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios={cat.ios as never} android={cat.android as never} size={18} color={loud ? c.aVioletText : c.aText} />
      </View>
      <View style={{ gap: 2 }}>
        <Text variant="body" color={c.aText} numberOfLines={1} style={{ fontSize: 17, lineHeight: 22, letterSpacing: -0.3 }}>
          {cedi(amount)}
        </Text>
        <Text variant="caption" color={c.aText2} numberOfLines={1}>
          {cat.label}
        </Text>
      </View>
    </PressCard>
  );
}

/**
 * 30 Spending (E01; from Insights › All spending, or Home's card): everything that left your accounts this month.
 * The band holds the month's total, against last month, and the day-by-day pulse; categories are cards (each opens
 * its page); what needs filing is a quiet row; the payments below are grouped by day. Fees on a day collapse into one
 * row. The payments follow the sort pill (Newest, Oldest, Biggest); Biggest is one flat list with each row's day.
 */
export default function Spending() {
  // cedi() reads the hide-amounts flag at call time, which the React Compiler can't see.
  'use no memo';
  const today = useToday();
  const { c } = useTheme();
  useAmountsHidden();
  const expenses = useExpenses();
  const refunded = useRefunded();
  const groups = useChargeGroups();
  const categories = useCategories();
  const toSort = useToSort();
  // null: not searching. While searching, the month view gives way to every month's matches (E02).
  const [query, setQuery] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const searching = query !== null;
  // Android's back closes the search first, then the screen.
  useFocusEffect(
    useCallback(() => {
      if (!searching) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setQuery(null);
        return true;
      });
      return () => sub.remove();
    }, [searching]),
  );
  // The later charge of a group made minutes apart says so ("Twice in 4 min"); the earlier ones stay plain.
  const flagOf = (e: Expense) => {
    const g = groups.get(e.id);
    return g && g.at(-1)!.id === e.id ? twiceLabel(g) : undefined;
  };

  const months = useMemo(() => {
    const t = new Date(today + 'T00:00:00Z');
    return Array.from({ length: MONTHS + 1 }, (_, i) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  }, [today]);
  const [month, setMonth] = useState(months[0]);

  const subs = useSubscriptions();
  // Every row the header adds up: payments, and plan charges due with no payment logged (they open their plan).
  const list = useMemo(() => spentList(month, today, subs, expenses), [month, today, subs, expenses]);
  const back = useMemo(() => inMonth(refunded, month), [refunded, month]);
  const split = useMemo(() => byCategory(list), [list]);
  // The one "spent" figure (as Home, Calendar and Insights), the sum of the rows below.
  const sum = total(list);
  const prev = months[months.indexOf(month) + 1];
  const before = prev ? spentIn(prev, today, subs, expenses) : 0;
  const change = before > 0 ? Math.round(((sum - before) / before) * 100) : null;
  const fees = split.find((s) => s.category === FEES)?.amount ?? 0;
  const sofar = month === monthOf(today);
  const sort = usePrefs((p) => p.spendSort);
  // Grouped by day (refunded rows stay in their day); Biggest is one flat list of what counts.
  const rows = sortRows(sort === 'biggest' ? list : [...list, ...back], sort, (e) => e);

  if (searching) return <Search query={query} onChange={setQuery} categories={categories} today={today} flagOf={flagOf} />;

  const band = (
    <PageTop
      title="Spending"
      actions={
        <>
          <ARoundButton ios="magnifyingglass" android="search" label="Search spending" onPress={() => setQuery('')} />
          {/* Shares the month being viewed; with nothing spent there is nothing to share. */}
          {list.length > 0 && <ARoundButton ios="square.and.arrow.up" android="ios_share" label={`Share ${monthName(month, 'long')} spending`} onPress={() => router.push({ pathname: '/share', params: { kind: 'spending', month } })} />}
        </>
      }
      right={
        <ScalePress
          onPress={() => {
            haptic.select();
            setPicking(true);
          }}
          accessibilityRole="button"
          accessibilityLabel={`${monthName(month, 'long')}. Change month`}
          hitSlop={8}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingLeft: 14, paddingRight: 10, borderRadius: radius.pill, backgroundColor: c.aFill }}>
          <Text variant="body" color={c.aText} style={{ fontSize: 14, lineHeight: 18 }}>
            {monthName(month, 'long')}
          </Text>
          <Icon ios="chevron.down" android="expand_more" size={16} color={c.aText3} />
        </ScalePress>
      }>
      {list.length || back.length ? (
        <>
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text variant="bodyRegular" color={c.aText2} style={{ fontSize: 14, lineHeight: 18 }}>
                {sofar ? 'Out this month' : `Out in ${monthName(month, 'long')}`}
              </Text>
              {back.length > 0 && (
                <Text variant="caption" color={c.aText2} numberOfLines={1} style={{ flexShrink: 1 }}>
                  {approx(back)}
                  {cedi(total(back))} refunded
                </Text>
              )}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
              <CountUp value={sum} color={c.aText} style={{ ...figure(cedi(sum)), flexShrink: 1 }} />
              {change !== null && change !== 0 && (
                <Text variant="body" color={c.aVioletText} style={{ fontSize: 14, lineHeight: 18, paddingBottom: 8 }}>
                  {change > 0 ? '+' : '−'}
                  {Math.abs(change)}% vs {monthName(prev, 'short')}
                </Text>
              )}
            </View>
          </View>
          <Pulse key={month} month={month} list={list} today={today} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <Text variant="caption" color={c.aText3}>
              {list.length} payment{list.length === 1 ? '' : 's'}
            </Text>
            {/* What the month cost in fees and E-levy (35 Fees). */}
            {fees > 0 && <BandLink label={`${cedi(fees)} fees`} a11y={`${cedi(fees)} in fees. See fees`} onPress={() => router.push({ pathname: '/spend/fees', params: { month } })} />}
          </View>
        </>
      ) : null}
    </PageTop>
  );

  return (
    <>
      <BandPage onCanvas band={band}>
        {!list.length && !back.length ? (
          <EmptyState key={month} state="sleepy" title={sofar ? `Nothing spent yet in ${monthName(month, 'long')}` : `Nothing spent in ${monthName(month, 'long')}`} action={{ label: 'Log a payment', onPress: () => router.push('/spend/log') }} />
        ) : (
          <>
            {split.length > 0 && (
              <View style={{ gap: 12 }}>
                <Heading title="By category" right="All" onRight={() => router.push('/spend/categories')} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.gutter, flexGrow: 0 }} contentContainerStyle={{ gap: 10, paddingHorizontal: space.gutter }}>
                  {split.map((s) => (
                    <CategoryCard key={s.category} cat={categoryOf(s.category, categories)} amount={s.amount} month={month} />
                  ))}
                </ScrollView>
              </View>
            )}

            <ToSortRow count={toSort.length} flat />

            <Heading title="Payments" action={<SortButton value={sort} onChange={(s) => setPrefs({ spendSort: s })} />} />

            {/* A month's rows show at once (keyed, entering skipped); a payment added, filed or removed fades and the rest slide. */}
            <LayoutAnimationConfig key={month + sort} skipEntering>
              {rows.map((g) =>
                g.date === null ? (
                  <View key="biggest" style={{ marginHorizontal: -space.gutter }}>
                    {g.items.map((e, i) => (
                      <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} flag={flagOf(e)} date={dayLabel(e.date, today)} />
                    ))}
                  </View>
                ) : (
                  <Day key={month + g.date} day={g.date} label={dayLabel(g.date, today)} list={g.items.filter((e) => !e.refunded)} back={g.items.filter((e) => e.refunded)} month={month} flagOf={flagOf} oldest={sort === 'oldest'} />
                ),
              )}
            </LayoutAnimationConfig>
          </>
        )}
      </BandPage>
      <Menu
        open={picking}
        onClose={() => setPicking(false)}
        title="Month"
        items={months.slice(0, MONTHS).map((m) => ({
          label: monthName(m, 'long'),
          ios: m === month ? 'checkmark' : 'calendar',
          android: m === month ? 'check' : 'calendar_today',
          onPress: () => setMonth(m),
        }))}
      />
    </>
  );
}

/**
 * Search (E02): the field and Cancel on top, then one dark card counting what's shown and summing what counts
 * (refunded charges show, crossed out, and don't count), then the payments by day. Nothing typed, nothing shown.
 */
function Search({ query, onChange, categories, today, flagOf }: { query: string; onChange: (v: string | null) => void; categories: Category[]; today: string; flagOf: (e: Expense) => string | undefined }) {
  'use no memo';
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const all = useSpending((s) => s.expenses);
  const found = useMemo(() => {
    if (!query.trim()) return [];
    return all.filter((e) => matchesSearch(e, query, [categoryOf(e.category, categories).label, paidFrom(e.source)])).sort((a, b) => b.date.localeCompare(a.date) || byTime(a, b));
  }, [all, query, categories]);
  const counted = found.filter((e) => !e.refunded);
  const back = found.length - counted.length;
  const shown = found.slice(0, SHOWN);
  const days = [...new Set(shown.map((e) => e.date))];
  return (
    <Animated.View entering={FadeIn.duration(motion.fast)} style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingHorizontal: space.gutter, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: insets.top + 12 }}>
          <SearchField value={query} onChange={onChange} />
          <ScalePress onPress={() => onChange(null)} accessibilityRole="button" accessibilityLabel="Close search" hitSlop={12}>
            <Text variant="body" color={c.aText}>
              Cancel
            </Text>
          </ScalePress>
        </View>
        {!query.trim() ? null : !found.length ? (
          <EmptyState state="searching" title="Nothing matches" />
        ) : (
          <>
            <View accessibilityLiveRegion="polite" style={{ paddingHorizontal: 4, gap: 2 }}>
              <Text variant="caption" color={c.aText3} style={{ fontSize: 12, lineHeight: 16 }}>
                {counted.length} payment{counted.length === 1 ? '' : 's'}
                {back ? ` · ${back} refunded` : ''}
              </Text>
              <Text color={c.aText} style={{ fontFamily: fonts.body, fontSize: 22, lineHeight: 28, letterSpacing: -0.6 }}>
                {approx(counted)}
                {cedi(total(counted))}
              </Text>
            </View>
            {days.map((d) => (
              <View key={d} style={{ gap: 8 }}>
                <Text variant="caption" color={c.aText3} style={{ paddingHorizontal: 4 }}>
                  {dayLabel(d, today)}
                </Text>
                <View style={{ marginHorizontal: -space.gutter }}>
                  {shown
                    .filter((e) => e.date === d)
                    .map((e, i) => (
                      <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} flag={flagOf(e)} />
                    ))}
                </View>
              </View>
            ))}
          </>
        )}
        <View style={{ height: insets.bottom + 16 }} />
      </ScrollView>
      <StatusScrim />
    </Animated.View>
  );
}

/** The search box (E02): 52 high pill on `aSurface`, a violet ring while typing, a clear button with a 48 tap area. */
function SearchField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, paddingLeft: 16, borderRadius: radius.pill, borderWidth: 1.5, borderColor: c.aViolet, backgroundColor: c.aSurface }}>
      <Icon ios="magnifyingglass" android="search" size={18} color={c.aText2} />
      <TextInput
        autoFocus
        value={value}
        onChangeText={onChange}
        placeholder="Search"
        placeholderTextColor={c.aText3}
        cursorColor={c.aViolet}
        selectionColor={c.aViolet}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel="Search spending"
        style={{ flex: 1, height: 50, fontFamily: fonts.body, fontSize: 15, color: c.aText, padding: 0 }}
      />
      {value ? (
        <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Clear search" style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: c.aFill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="xmark" android="close" size={12} color={c.aText2} />
          </View>
        </Pressable>
      ) : (
        <View style={{ width: 10 }} />
      )}
    </View>
  );
}

function Day({ day, label, list, back, month, flagOf, oldest }: { day: string; label: string; list: Expense[]; back: Expense[]; month: string; flagOf: (e: Expense) => string | undefined; oldest?: boolean }) {
  'use no memo';
  const { c } = useTheme();
  const categories = useCategories();
  const fees = list.filter((e) => e.category === FEES && e.origin === 'sms');
  // Refunded charges stay in their day at their time, crossed out; the day's total leaves them out.
  const rows = [...list.filter((e) => !fees.includes(e)), ...back].sort((a, b) => (oldest ? -1 : 1) * byTime(a, b));
  const feeTotal = total(fees);
  // The day's fees all from one wallet or bank show its logo; a mix keeps the fees icon.
  const feeLogo = sourceLogo(fees);
  return (
    // A day label over flat rows (ExpenseRow pads itself, so the rows run edge to edge); the label opens the day as a slip (E10).
    <View style={{ gap: 4 }}>
      <ScalePress
        onPress={() => router.push({ pathname: '/spend/day', params: { date: day } })}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${cedi(total(list))}. See the day's slip`}
        hitSlop={8}
        style={{ alignSelf: 'flex-start', paddingHorizontal: 4 }}>
        <Text variant="caption" color={c.aText3}>
          {label}
        </Text>
      </ScalePress>
      <View style={{ marginHorizontal: -space.gutter }}>
        {rows.map((e, i) => (
          <Animated.View key={e.id} entering={FadeIn.duration(motion.base)} exiting={FadeOut.duration(motion.fast)} layout={LinearTransition.duration(motion.base).easing(out)}>
            <ExpenseRow e={e} categories={categories} first={i === 0} flag={flagOf(e)} />
          </Animated.View>
        ))}
        {fees.length > 0 && (
          // A day's fees and E-levy read as one line; tapping shows every fee this month.
          <Pressable
            onPress={() => router.push({ pathname: '/spend/fees', params: { month } })}
            accessibilityRole="button"
            accessibilityLabel={`Fees and E-levy, ${cedi(feeTotal)}`}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 14,
              minHeight: 76,
              paddingVertical: 14,
              paddingHorizontal: 16,
              borderTopWidth: rows.length ? 1 : 0,
              borderTopColor: c.aHairline,
              backgroundColor: pressed ? c.aFill : 'transparent',
            })}>
            {feeLogo ? <BrandIcon slug={feeLogo} size={44} /> : <CategoryIcon category={categoryOf(FEES, categories)} size={44} />}
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="body" color={c.aText}>
                Fees and E-levy
              </Text>
              <Text variant="caption" color={c.aText2}>
                {fees.length} payment{fees.length === 1 ? '' : 's'}
              </Text>
            </View>
            <Text variant="body" color={c.aText}>
              {cedi(feeTotal)}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

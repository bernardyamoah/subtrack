import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, TextInput, View } from 'react-native';

import { CategoryIcon } from '@/components/category-icon';
import { ChipRow } from '@/components/chip-row';
import { CountUp } from '@/components/count-up';
import { EmptyState } from '@/components/empty-state';
import { BrandIcon } from '@/components/brand-icon';
import { ExpenseRow, paidFrom, sourceLogo } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { ScreenHeader } from '@/components/header';
import { IconButton } from '@/components/icon-button';
import { Chip, InkCard } from '@/components/ink';
import { Screen } from '@/components/screen';
import { Text } from '@/components/text';
import { ToSortRow } from '@/components/to-sort-row';
import { useAmountsHidden } from '@/data/privacy';
import { categoryOf, useCategories, useChargeGroups, useExpenses, useRefunded, useSpending, useToSort, type Category, type Expense } from '@/data/spending';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { byCategory, FEES, inMonth, matchesSearch, monthOf, SUBSCRIPTIONS, total, twiceLabel } from '@/domain/spending';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, fonts, radius, space } from '@/theme/tokens';

const MONTHS = 5;
const monthName = (key: string, style: 'short' | 'long') => new Date(key + '-01T00:00:00Z').toLocaleDateString('en-GB', { month: style, timeZone: 'UTC' });
const dayLabel = (iso: string, today: string) =>
  iso === today ? 'Today' : new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(iso.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}), timeZone: 'UTC' });
/** Converted amounts (dollars and other currencies) make a sum approximate. */
const approx = (list: Expense[]) => (list.some((e) => e.usd || e.fx) ? '≈ ' : '');
/** Newest first within a day: by the time of day where it's known. */
const byTime = (a: Expense, b: Expense) => (b.at ?? '').localeCompare(a.at ?? '');
/** Search shows at most this many payments; the line above still counts them all. */
const SHOWN = 150;

/** A link pill on the ink card ("GH₵ 38 fees ›"): heroFill, 36 high, a 48 hit area. */
function CardLink({ label, a11y, onPress }: { label: string; a11y: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={10}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingLeft: 14, paddingRight: 12, borderRadius: radius.pill, backgroundColor: c.heroFill, opacity: pressed ? 0.7 : 1 })}>
      <Text variant="label" color={c.heroInk}>
        {label}
      </Text>
      <Icon ios="chevron.right" android="chevron_right" size={16} color={c.heroSoft} />
    </Pressable>
  );
}

/**
 * The month pulse (M05): a bar per day of the month, as tall as what went out that day. Today is sun and the days
 * still to come are faint; a past month has its biggest day in sun.
 */
function Pulse({ month, list, today }: { month: string; list: Expense[]; today: string }) {
  const { c } = useTheme();
  const [y, m] = month.split('-').map(Number);
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const perDay = Array.from({ length }, () => 0);
  for (const e of list) perDay[Number(e.date.slice(8)) - 1] += e.amount;
  const max = Math.max(...perDay, 1);
  const now = month === monthOf(today) ? Number(today.slice(8)) - 1 : -1;
  const sun = now >= 0 ? now : perDay.indexOf(Math.max(...perDay));
  const top = perDay.indexOf(Math.max(...perDay));
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Spending by day${max > 1 ? `, most on day ${top + 1}` : ''}`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 64 }}>
      {perDay.map((v, i) => (
        <View key={i} style={{ flex: 1, height: Math.max(4, Math.round((v / max) * 64)), borderRadius: 2, backgroundColor: i === sun ? accent.sun : now >= 0 && i > now ? c.heroFill : `${c.heroInk}73` }} />
      ))}
    </View>
  );
}

/**
 * 30 Spending (K05; from Insights › All spending, or Home's card): everything that left your
 * accounts this month. The ink card holds the month's total and its split; categories are chips
 * with their amounts (each opens its page); what needs filing is a quiet row; the payments below
 * are grouped by day. Fees on a day collapse into one row.
 */
export default function Spending() {
  const today = useToday();
  const { c } = useTheme();
  useAmountsHidden();
  const expenses = useExpenses();
  const refunded = useRefunded();
  const groups = useChargeGroups();
  const categories = useCategories();
  const toSort = useToSort();
  // null: not searching. While searching, the month view gives way to every month's matches (K05s).
  const [query, setQuery] = useState<string | null>(null);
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
    return Array.from({ length: MONTHS }, (_, i) => new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - i, 1)).toISOString().slice(0, 7));
  }, [today]);
  const [month, setMonth] = useState(months[0]);

  const list = useMemo(() => inMonth(expenses, month), [expenses, month]);
  const back = useMemo(() => inMonth(refunded, month), [refunded, month]);
  const split = useMemo(() => byCategory(list), [list]);
  const sum = total(list);
  const subs = split.find((s) => s.category === SUBSCRIPTIONS)?.amount ?? 0;
  const fees = split.find((s) => s.category === FEES)?.amount ?? 0;
  const sofar = month === monthOf(today);
  const days = [...new Set([...list, ...back].map((e) => e.date))].sort((a, b) => b.localeCompare(a));


  return (
    <Screen tabBar={false}>
      {searching ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Close search" onPress={() => setQuery(null)} />
          <SearchField value={query} onChange={setQuery} />
        </View>
      ) : (
        <ScreenHeader
          title="Spending"
          onBack={() => goBack()}
          actions={
            <>
              <IconButton ios="magnifyingglass" android="search" label="Search spending" onPress={() => setQuery('')} />
              {/* Shares the month being viewed; with nothing spent there is nothing to share. */}
              {list.length > 0 && <IconButton ios="square.and.arrow.up" android="ios_share" label={`Share ${monthName(month, 'long')} spending`} onPress={() => router.push({ pathname: '/share', params: { kind: 'spending', month } })} />}
            </>
          }
        />
      )}

      {searching ? (
        <Results query={query} categories={categories} today={today} flagOf={flagOf} />
      ) : (
        <>
          {/* Months oldest to newest, left to right; the newest sits at the end like the design. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" style={{ marginHorizontal: -space.gutter, flexGrow: 0 }} contentContainerStyle={{ flexDirection: 'row', gap: 8, paddingHorizontal: space.gutter }}>
            {[...months].reverse().map((m) => {
              const on = m === month;
              return (
                <Pressable
                  key={m}
                  onPress={() => {
                    haptic.select();
                    setMonth(m);
                  }}
                  hitSlop={10}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={monthName(m, 'long')}>
                  <Chip label={monthName(m, 'short')} tone={on ? 'ink' : 'fill'} />
                </Pressable>
              );
            })}
          </ScrollView>

          {!list.length && !back.length ? (
            <EmptyState key={month} state="sleepy" title={sofar ? `Nothing spent yet in ${monthName(month, 'long')}` : `Nothing spent in ${monthName(month, 'long')}`} action={{ label: 'Log a payment', onPress: () => router.push('/spend/log') }} />
          ) : (
            <>
              <InkCard>
                <View style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                    <Text variant="caption" color={c.heroSoft}>
                      {sofar ? 'Spent so far' : `Spent in ${monthName(month, 'long')}`}
                    </Text>
                    {back.length > 0 && (
                      <Text variant="caption" color={c.heroSoft} numberOfLines={1} style={{ flexShrink: 1 }}>
                        {approx(back)}
                        {cedi(total(back))} refunded
                      </Text>
                    )}
                  </View>
                  <CountUp value={sum} color={c.heroInk} />
                </View>
                <Pulse month={month} list={list} today={today} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {subs > 0 && <CardLink label={`${cedi(subs)} plans`} a11y={`${cedi(subs)} on subscriptions. See subscriptions`} onPress={() => router.push({ pathname: '/spend/category/[id]', params: { id: SUBSCRIPTIONS, month } })} />}
                  {fees > 0 ? (
                    // What the month cost in fees and E-levy (35 Fees).
                    <CardLink label={`${cedi(fees)} fees`} a11y={`${cedi(fees)} in fees. See fees`} onPress={() => router.push({ pathname: '/spend/fees', params: { month } })} />
                  ) : (
                    <Text variant="caption" color={c.heroSoft}>
                      {list.length} payment{list.length === 1 ? '' : 's'}
                    </Text>
                  )}
                </View>
              </InkCard>

              <ChipRow>
                {split.map((s) => {
                  const cat = categoryOf(s.category, categories);
                  return (
                    <Pressable
                      key={s.category}
                      onPress={() => router.push({ pathname: '/spend/category/[id]', params: { id: s.category, month } })}
                      accessibilityRole="button"
                      accessibilityLabel={`${cat.label}, ${cedi(s.amount)}`}
                      style={({ pressed }) => ({ minHeight: 61, justifyContent: 'center', gap: 2, paddingVertical: 10, paddingHorizontal: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: pressed ? c.fill : c.surface })}>
                      <Text variant="micro" soft numberOfLines={1} style={{ fontFamily: fonts.regular }}>
                        {cat.label}
                      </Text>
                      <Text variant="body" style={{ fontFamily: fonts.bodySemi }}>
                        {cedi(s.amount)}
                      </Text>
                    </Pressable>
                  );
                })}
              </ChipRow>

              <ToSortRow count={toSort.length} />

              {days.map((d) => (
                <Day key={month + d} day={d} label={dayLabel(d, today)} list={list.filter((e) => e.date === d)} back={back.filter((e) => e.date === d)} month={month} flagOf={flagOf} />
              ))}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

/** The search box (K05s): 52 high, focused border in ink, a clear button with a 48 tap area. */
function SearchField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 52, paddingLeft: 14, borderRadius: radius.md, borderCurve: 'continuous', borderWidth: 1, borderColor: c.ink, backgroundColor: c.surface }}>
      <Icon ios="magnifyingglass" android="search" size={18} color={c.inkSoft} />
      <TextInput
        autoFocus
        value={value}
        onChangeText={onChange}
        placeholder="Search"
        placeholderTextColor={c.inkFaint}
        cursorColor={c.ink}
        selectionColor={c.inkSoft}
        returnKeyType="search"
        autoCorrect={false}
        accessibilityLabel="Search spending"
        style={{ flex: 1, height: 50, fontFamily: fonts.body, fontSize: 15, color: c.ink, padding: 0 }}
      />
      {value ? (
        <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Clear search" style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="xmark" android="close" size={12} color={c.inkSoft} />
          </View>
        </Pressable>
      ) : (
        <View style={{ width: 6 }} />
      )}
    </View>
  );
}

/**
 * What you typed, across every month (K05s): one caption line counts what's shown and sums what
 * counts (refunded charges show, crossed out, and don't count), then the payments by day with no
 * day totals. Nothing typed, nothing shown.
 */
function Results({ query, categories, today, flagOf }: { query: string; categories: Category[]; today: string; flagOf: (e: Expense) => string | undefined }) {
  const { c } = useTheme();
  const all = useSpending((s) => s.expenses);
  const found = useMemo(() => {
    if (!query.trim()) return [];
    return all.filter((e) => matchesSearch(e, query, [categoryOf(e.category, categories).label, paidFrom(e.source)])).sort((a, b) => b.date.localeCompare(a.date) || byTime(a, b));
  }, [all, query, categories]);
  if (!query.trim()) return null;
  if (!found.length) return <EmptyState state="searching" title="Nothing matches" />;
  const counted = found.filter((e) => !e.refunded);
  const back = found.length - counted.length;
  const shown = found.slice(0, SHOWN);
  const days = [...new Set(shown.map((e) => e.date))];
  return (
    <>
      <Text variant="caption" soft style={{ paddingHorizontal: 4 }} accessibilityLiveRegion="polite">
        {counted.length} payment{counted.length === 1 ? '' : 's'}
        {back ? ` · ${back} refunded` : ''} · {approx(counted)}
        {cedi(total(counted))}
      </Text>
      {days.map((d) => (
        <View key={d} style={{ gap: 8 }}>
          <Text variant="caption" soft style={{ paddingHorizontal: 4 }}>
            {dayLabel(d, today)}
          </Text>
          <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
            {shown
              .filter((e) => e.date === d)
              .map((e, i) => (
                <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} flag={flagOf(e)} />
              ))}
          </View>
        </View>
      ))}
    </>
  );
}

function Day({ day, label, list, back, month, flagOf }: { day: string; label: string; list: Expense[]; back: Expense[]; month: string; flagOf: (e: Expense) => string | undefined }) {
  const { c } = useTheme();
  const categories = useCategories();
  const fees = list.filter((e) => e.category === FEES && e.origin === 'sms');
  // Refunded charges stay in their day at their time, crossed out; the day's total leaves them out.
  const rows = [...list.filter((e) => !fees.includes(e)), ...back].sort(byTime);
  const feeTotal = total(fees);
  // The day's fees all from one wallet or bank show its logo; a mix keeps the fees icon.
  const feeLogo = sourceLogo(fees);
  return (
    <View style={{ gap: 8 }}>
      {/* The day as a slip (K55). */}
      <Pressable
        onPress={() => router.push({ pathname: '/spend/day', params: { date: day } })}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${cedi(total(list))}. See the day's slip`}
        hitSlop={12}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 4, opacity: pressed ? 0.6 : 1 })}>
        <Text variant="section" style={{ flex: 1 }}>
          {label}
        </Text>
        <Text variant="body" soft>
          {cedi(total(list))}
        </Text>
        <Icon ios="chevron.right" android="chevron_right" size={16} color={c.inkSoft} />
      </Pressable>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        {rows.map((e, i) => (
          <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} flag={flagOf(e)} />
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
              borderTopColor: c.hairline,
              backgroundColor: pressed ? c.fill : 'transparent',
            })}>
            {feeLogo ? <BrandIcon slug={feeLogo} size={48} /> : <CategoryIcon category={categoryOf(FEES, categories)} size={48} />}
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="body">Fees and E-levy</Text>
              <Text variant="caption" soft>
                {fees.length} payment{fees.length === 1 ? '' : 's'}
              </Text>
            </View>
            <Text variant="body" style={{ fontFamily: fonts.bodySemi }}>
              {cedi(feeTotal)}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

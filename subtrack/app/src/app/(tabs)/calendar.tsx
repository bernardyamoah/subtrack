import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, LinearTransition, withTiming } from 'react-native-reanimated';

import { BrandIcon } from '@/components/brand-icon';
import { EmptyState } from '@/components/empty-state';
import { ExpenseRow } from '@/components/expense-row';
import { useCategories, useExpenses, type Expense } from '@/data/spending';
import { SUBSCRIPTIONS } from '@/domain/spending';
import { Icon } from '@/components/icon';
import { Mascot } from '@/components/mascot';
import { Menu } from '@/components/menu';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { SubRow } from '@/components/sub-row';
import { Text } from '@/components/text';
import { useToday } from '@/data/today';
import { useSubscriptions } from '@/data/store';
import { cedi, cediShort } from '@/domain/money';
import type { Subscription } from '@/domain/types';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, motion, radius } from '@/theme/tokens';
import { useAmountsHidden } from '@/data/privacy';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';

const out = Easing.bezier(...motion.easing.out);
/** Charges that land on each day of a month. Monthly plans repeat; yearly ones only in their month. */
function chargesFor(subscriptions: Subscription[], year: number, month: number) {
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const byDay = new Map<number, Subscription[]>();
  for (const s of subscriptions) {
    const d = new Date(s.nextCharge + 'T00:00:00Z');
    if (s.cycle === 'yearly' && d.getUTCMonth() !== month) continue;
    const day = Math.min(d.getUTCDate(), days);
    byDay.set(day, [...(byDay.get(day) ?? []), s]);
  }
  return { days, byDay };
}

// Tint deepens with the day's total: under ₵100 · ₵100–300 · over ₵300.
const tintFor = (total: number, c: ReturnType<typeof useTheme>['c']) => (total > 300 ? c.tint3 : total >= 100 ? c.tint2 : c.tint1);

/** Direction-aware month change: next slides in from the right, previous from the left. */
const monthEntering = (dir: number) => () => {
  'worklet';
  return {
    initialValues: { opacity: 0, transform: [{ translateX: dir * 24 }] },
    animations: {
      opacity: withTiming(1, { duration: motion.move, easing: out }),
      transform: [{ translateX: withTiming(0, { duration: motion.move, easing: out }) }],
    },
  };
};

function DayCell({ day, subs, spent, selected, isToday, past, onPress }: { day: number; subs: Subscription[]; spent: number; selected: boolean; isToday: boolean; past: boolean; onPress: () => void }) {
  const { c } = useTheme();
  useAmountsHidden(); // re-render when amounts are hidden or shown
  // Shaded by everything that went out that day (charges and payments), so big days stand out.
  const total = subs.reduce((n, s) => n + s.amount, 0) + spent;
  const tint = total > 0 ? tintFor(total, c) : 'transparent';
  const shown = subs.slice(0, 2);
  const extra = subs.length - shown.length;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${day}${subs.length ? `, ${subs.length} charge${subs.length > 1 ? 's' : ''}` : ''}${spent ? `, ${cedi(spent)} spent` : ''}`}
      style={{
        flex: 1,
        height: 52,
        alignItems: 'center',
        paddingTop: 5,
        gap: 3,
        borderRadius: 12,
        borderCurve: 'continuous',
        backgroundColor: tint,
        borderWidth: selected || isToday ? border.width : 0,
        borderColor: selected ? c.line : c.ink,
        boxShadow: selected ? `0 ${elevation.offset}px 0 ${c.shadow}` : undefined,
      }}>
      <Text variant={selected || isToday ? 'name' : 'detail'} color={tint === c.tint3 ? accent.onAccent : past ? c.inkSoft : c.ink} style={{ fontSize: 13, lineHeight: 16 }}>
        {day}
      </Text>
      {/* A day with payments but no charges shows what went out; charge days keep their logos. */}
      {!shown.length && spent > 0 && (
        <Text variant="label" color={tint === c.tint3 ? accent.onAccent : c.inkSoft} style={{ fontSize: 9, lineHeight: 11 }} numberOfLines={1}>
          {cediShort(spent)}
        </Text>
      )}
      {shown.length > 0 && (
        <View style={{ flexDirection: 'row' }}>
          {shown.map((s, i) => (
            <View key={s.id} style={{ marginLeft: i ? -9 : 0 }}>
              <BrandIcon slug={s.brand} size={20} />
            </View>
          ))}
          {extra > 0 && (
            <View style={{ marginLeft: -6, width: 20, height: 20, borderRadius: 10, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="label" color={c.paper} style={{ fontSize: 9 }}>
                +{extra}
              </Text>
            </View>
          )}
        </View>
      )}
    </Pressable>
  );
}

const filters: { id: Subscription['category'] | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'streaming', label: 'Streaming' },
  { id: 'music', label: 'Music' },
  { id: 'ai-work', label: 'Work & AI' },
  { id: 'internet', label: 'Bills & data' },
  { id: 'health', label: 'Health' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'other', label: 'Other' },
];
const SHOWS = ['All', 'Subscriptions', 'Spending'] as const;
type Show = (typeof SHOWS)[number];
const isoOf = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/**
 * 14 Calendar: a month of charges as a heat-tinted grid (or a week-by-week list), filtered by
 * category. Opens on today; swipe or use the arrows for other months; tap a day for its charges,
 * or add one on that day.
 */
export default function Calendar() {
  const todayIso = useToday();
  const today = useMemo(() => new Date(todayIso + 'T00:00:00Z'), [todayIso]);
  const { c } = useTheme();
  useAmountsHidden(); // re-render when amounts are hidden or shown
  const [cursor, setCursor] = useState({ y: today.getUTCFullYear(), m: today.getUTCMonth(), dir: 0 });
  const [selected, setSelected] = useState(today.getUTCDate());
  const [view, setView] = useState<'month' | 'list'>('month');
  const [filter, setFilter] = useState<(typeof filters)[number]['id']>('all');
  const [picking, setPicking] = useState(false);
  // All (charges and payments), Subscriptions (with the category filter), or Spending.
  const [show, setShow] = useState<Show>('All');
  const all = useSubscriptions();
  const subscriptions = useMemo(() => (show === 'Spending' ? [] : show === 'Subscriptions' && filter !== 'all' ? all.filter((s) => s.category === filter) : all), [all, filter, show]);
  const { days, byDay } = useMemo(() => chargesFor(subscriptions, cursor.y, cursor.m), [subscriptions, cursor.y, cursor.m]);
  // Payments from the spending log land on their day too (subscription charges are already the rows above).
  const expenses = useExpenses();
  const categories = useCategories();
  const spentByDay = useMemo(() => {
    const m = new Map<number, Expense[]>();
    if (show === 'Subscriptions') return m;
    const key = `${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}`;
    for (const e of expenses) if (e.date.startsWith(key) && e.category !== SUBSCRIPTIONS) m.set(Number(e.date.slice(8)), [...(m.get(Number(e.date.slice(8))) ?? []), e]);
    return m;
  }, [expenses, cursor.y, cursor.m, show]);

  const monthTotal = [...byDay.values()].flat().reduce((n, s) => n + s.amount, 0);
  const count = [...byDay.values()].flat().length;
  const payments = [...spentByDay.values()].flat();
  const spentTotal = payments.reduce((n, e) => n + e.amount, 0);
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const summary =
    show === 'Spending'
      ? `${plural(payments.length, 'payment')} · ${cedi(spentTotal)}`
      : show === 'Subscriptions'
        ? `${plural(count, 'charge')} · ${cedi(monthTotal)}`
        : [cedi(monthTotal + spentTotal), count ? plural(count, 'charge') : null, payments.length ? plural(payments.length, 'payment') : null].filter(Boolean).join(' · ');
  const label = new Date(Date.UTC(cursor.y, cursor.m, 1)).toLocaleDateString('en-GB', { month: 'long', year: cursor.y === today.getUTCFullYear() ? undefined : 'numeric', timeZone: 'UTC' });
  const lead = (new Date(Date.UTC(cursor.y, cursor.m, 1)).getUTCDay() + 6) % 7; // Monday-first
  const cells = [...Array(lead).fill(0), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(0);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));

  const isThisMonth = cursor.y === today.getUTCFullYear() && cursor.m === today.getUTCMonth();
  const monthIsPast = cursor.y < today.getUTCFullYear() || (cursor.y === today.getUTCFullYear() && cursor.m < today.getUTCMonth());
  const dayIsPast = (d: number) => monthIsPast || (isThisMonth && d < today.getUTCDate());
  // Paid so far vs still to come this month (a charge due today counts as paid: the SMS lands in the morning).
  const paid = [...byDay.entries()].filter(([d]) => monthIsPast || (isThisMonth && d <= today.getUTCDate())).reduce((n, [, l]) => n + l.reduce((m, s) => m + s.amount, 0), 0);
  const day = Math.min(selected, days);
  const daySubs = byDay.get(day) ?? [];
  const daySpent = spentByDay.get(day) ?? [];
  const dayTotal = daySubs.reduce((n, s) => n + s.amount, 0) + daySpent.reduce((n, e) => n + e.amount, 0);
  const selDate = new Date(Date.UTC(cursor.y, cursor.m, day));
  const onToday = isThisMonth && day === today.getUTCDate();

  const go = (dir: number) => {
    haptic.select();
    setCursor((p) => {
      const d = new Date(Date.UTC(p.y, p.m + dir, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth(), dir };
    });
    setSelected(1);
  };
  const toToday = () => {
    haptic.select();
    setCursor({ y: today.getUTCFullYear(), m: today.getUTCMonth(), dir: isThisMonth ? 0 : cursor.y * 12 + cursor.m > today.getUTCFullYear() * 12 + today.getUTCMonth() ? -1 : 1 });
    setSelected(today.getUTCDate());
  };
  // Swipe the grid sideways for the next or previous month; vertical drags scroll the page.
  const swipe = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onEnd((e) => {
      'worklet';
      if (e.translationX < -60 || e.velocityX < -500) toJS(go, 1);
      else if (e.translationX > 60 || e.velocityX > 500) toJS(go, -1);
    });

  const chip = (on: boolean, text: string, onPress: () => void, ios?: string, android?: string) => (
    <Pressable
      key={text}
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: on ? c.solid : c.surface, borderWidth: on ? border.width : border.soft, borderColor: c.line }}>
      {ios && <Icon ios={ios as never} android={android as never} size={14} color={on ? accent.sun : c.ink} />}
      <Text variant="label" color={on ? accent.sun : c.ink} style={{ fontSize: 13 }}>
        {text}
      </Text>
    </Pressable>
  );

  const filterLabel = filters.find((f) => f.id === filter)!.label;

  // Nothing tracked at all: an empty month grid says nothing, so say it plainly instead.
  if (!all.length && !expenses.length)
    return (
      <Screen gap={14}>
        <Text variant="title" style={{ fontSize: 28, lineHeight: 32 }} accessibilityRole="header">
          {label}
        </Text>
        <EmptyState
          state="sleepy"
          title="A quiet month"
          action={{ label: 'Add a subscription', onPress: () => router.push('/new/brand') }}
          secondary={{ label: 'Log a payment', onPress: () => router.push('/spend/log') }}
        />
      </Screen>
    );

  return (
    <Screen gap={14}>
      {/* Header: month on the left, arrows together on the right; a thin paid / to-come line under the total. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="title" style={{ fontSize: 28, lineHeight: 32 }} accessibilityRole="header">
            {label}
          </Text>
          <Text variant="label" soft numberOfLines={1}>
            {summary}
          </Text>
        </View>
      </View>
      <Segmented
        options={SHOWS}
        value={show}
        fill
        onChange={(v) => {
          setShow(v);
          // The category filter is for subscriptions only.
          if (v !== 'Subscriptions') setFilter('all');
        }}
      />
      {show === 'Subscriptions' && count > 0 && (
        <View style={{ height: 4, borderRadius: 2, backgroundColor: c.paper2, overflow: 'hidden', marginTop: -6 }} accessible accessibilityLabel={`Paid ${cedi(paid)}, still to come ${cedi(monthTotal - paid)}`}>
          <Animated.View layout={LinearTransition.duration(motion.move)} style={{ width: `${monthTotal ? (paid / monthTotal) * 100 : 0}%`, height: '100%', backgroundColor: accent.mint }} />
        </View>
      )}

      {/* One quiet row of controls. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', alignItems: 'center', height: 36, padding: 2, gap: 2, borderRadius: 18, backgroundColor: c.paper2 }}>
          {(['month', 'list'] as const).map((v) => {
            const on = v === view;
            return (
              <Pressable
                key={v}
                onPress={() => {
                  haptic.select();
                  setView(v);
                }}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={v === 'month' ? 'Month view' : 'List view'}
                style={{ width: 40, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.surface : 'transparent', borderWidth: on ? border.soft : 0, borderColor: c.line }}>
                <Icon ios={v === 'month' ? 'calendar' : 'list.bullet'} android={v === 'month' ? 'calendar_month' : 'view_list'} size={16} color={c.ink} />
              </Pressable>
            );
          })}
        </View>
        {show === 'Subscriptions' && chip(filter !== 'all', filterLabel, () => setPicking(true), 'line.3.horizontal.decrease', 'filter_list')}
        <View style={{ flex: 1 }} />
        {/* Month arrows live in the toolbar with everything else, not beside the title; Today sits between them when you've moved away. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 36, padding: 2, gap: 2, borderRadius: 18, backgroundColor: c.paper2 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous month" hitSlop={6} onPress={() => go(-1)} style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.surface : 'transparent' })}>
            <Icon ios="chevron.left" android="chevron_left" size={16} color={c.ink} />
          </Pressable>
          {!onToday && (
            <Pressable accessibilityRole="button" accessibilityLabel="Back to today" onPress={toToday} style={{ height: 32, paddingHorizontal: 10, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, borderWidth: border.soft, borderColor: c.line }}>
              <Text variant="label">Today</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel="Next month" hitSlop={6} onPress={() => go(1)} style={({ pressed }) => ({ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? c.surface : 'transparent' })}>
            <Icon ios="chevron.right" android="chevron_right" size={16} color={c.ink} />
          </Pressable>
        </View>
      </View>
      <Menu
        open={picking}
        onClose={() => setPicking(false)}
        title="Show"
        items={filters.map((f) => ({ label: f.label, ios: f.id === filter ? 'checkmark.circle.fill' : 'circle', android: f.id === filter ? 'check_circle' : 'radio_button_unchecked', onPress: () => setFilter(f.id) }))}
      />

      {view === 'month' ? (
        <GestureDetector gesture={swipe}>
          <Animated.View
            key={`${cursor.y}-${cursor.m}-${filter}-${show}`}
            entering={cursor.dir ? monthEntering(cursor.dir) : undefined}
            style={{ backgroundColor: c.surface, borderWidth: border.width, borderColor: c.line, borderRadius: radius.lg, padding: 10, gap: 4, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}` }}>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                <Text key={i} variant="label" soft style={{ flex: 1, textAlign: 'center' }}>
                  {d}
                </Text>
              ))}
            </View>
            {weeks.map((w, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 4 }}>
                {w.map((d, j) =>
                  d ? (
                    <DayCell
                      key={j}
                      day={d}
                      subs={byDay.get(d) ?? []}
                      spent={(spentByDay.get(d) ?? []).reduce((n, e) => n + e.amount, 0)}
                      selected={d === day}
                      isToday={isThisMonth && d === today.getUTCDate()}
                      past={dayIsPast(d)}
                      onPress={() => {
                        haptic.select();
                        setSelected(d);
                      }}
                    />
                  ) : (
                    <View key={j} style={{ flex: 1 }} />
                  ),
                )}
              </View>
            ))}
          </Animated.View>
        </GestureDetector>
      ) : (
        // List: the month week by week, with each week's total.
        <Animated.View key={`list-${cursor.y}-${cursor.m}-${filter}-${show}`} entering={cursor.dir ? monthEntering(cursor.dir) : FadeIn.duration(motion.fast)} style={{ gap: 16 }}>
          {weeks.map((w, i) => {
            const items = w.filter(Boolean).flatMap((d) => (byDay.get(d) ?? []).map((s) => ({ d, s })));
            const paidOut = w.filter(Boolean).flatMap((d) => spentByDay.get(d) ?? []);
            if (!items.length && !paidOut.length) return null;
            const first = w.find(Boolean)!;
            const last = [...w].reverse().find(Boolean)!;
            return (
              <View key={i} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
                    {first === last ? first : `${first}–${last}`} {new Date(Date.UTC(cursor.y, cursor.m, 1)).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }).toUpperCase()}
                  </Text>
                  <Text variant="label">{cedi(items.reduce((n, x) => n + x.s.amount, 0) + paidOut.reduce((n, e) => n + e.amount, 0))}</Text>
                </View>
                {items.map(({ d, s }) => (
                  <View key={`${d}-${s.id}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 36, alignItems: 'center' }}>
                      <Text variant="name" color={dayIsPast(d) ? c.inkSoft : c.ink} style={{ fontSize: 16 }}>
                        {d}
                      </Text>
                      <Text variant="label" soft style={{ fontSize: 10 }}>
                        {dayIsPast(d) ? 'Paid' : new Date(Date.UTC(cursor.y, cursor.m, d)).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}
                      </Text>
                    </View>
                    {/* Compact row: the date column already says when, so no due label here. */}
                    <Pressable
                      onPress={() => router.push(`/sub/${s.id}`)}
                      accessibilityRole="button"
                      accessibilityLabel={`${s.name}, ${cedi(s.amount)}, ${dayIsPast(d) ? 'paid' : 'due'}`}
                      style={({ pressed }) => ({
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        paddingVertical: 10,
                        paddingHorizontal: 12,
                        borderRadius: radius.md,
                        backgroundColor: pressed ? c.paper2 : c.surface,
                        borderWidth: border.soft,
                        borderColor: c.line,
                        opacity: dayIsPast(d) ? 0.6 : 1,
                      })}>
                      <BrandIcon slug={s.brand} label={s.name} size={36} />
                      <View style={{ flex: 1, gap: 1 }}>
                        <Text variant="name" style={{ fontSize: 15 }} numberOfLines={1}>
                          {s.name}
                        </Text>
                        <Text variant="detail" soft style={{ fontSize: 12 }} numberOfLines={1}>
                          {s.sourceLabel}
                        </Text>
                      </View>
                      <Text variant="name" style={{ fontSize: 15, fontVariant: ['tabular-nums'] }}>
                        {cedi(s.amount)}
                      </Text>
                    </Pressable>
                  </View>
                ))}
                {paidOut.length > 0 && (
                  <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
                    {paidOut.map((e, k) => (
                      <ExpenseRow key={e.id} e={e} categories={categories} first={k === 0} />
                    ))}
                  </View>
                )}
              </View>
            );
          })}
          {!count && !payments.length && (
            <Text variant="body" soft style={{ textAlign: 'center', paddingVertical: 24 }}>
              Nothing {filter === 'all' ? '' : 'in this category '}this month.
            </Text>
          )}
        </Animated.View>
      )}

      {view === 'month' && (
        // Day list crossfades when the selection changes (150ms)
        <Animated.View key={`${cursor.m}-${day}-${filter}-${show}`} entering={FadeIn.duration(motion.fast)} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <View>
              <Text variant="heading">{selDate.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</Text>
              <Text variant="label" soft>
                {[daySubs.length ? `${daySubs.length} charge${daySubs.length > 1 ? 's' : ''}` : null, daySpent.length ? `${daySpent.length} payment${daySpent.length > 1 ? 's' : ''}` : null, daySubs.length && dayIsPast(day) ? 'paid' : null].filter(Boolean).join(' · ') || (show === 'Spending' ? 'No payments' : 'No charges')}
              </Text>
            </View>
            {daySubs.length + daySpent.length > 0 ? (
              <Text variant="heading">{cedi(dayTotal)}</Text>
            ) : (
              !dayIsPast(day) && (
                <Pressable
                  onPress={() => {
                    haptic.press();
                    router.push({ pathname: '/new/brand', params: { next: isoOf(cursor.y, cursor.m, day) } });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Add a charge on ${selDate.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}`}
                  hitSlop={8}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingVertical: 6,
                    paddingHorizontal: 12,
                    borderRadius: 999,
                    borderWidth: border.soft,
                    borderColor: c.line,
                    backgroundColor: pressed ? c.paper2 : 'transparent',
                  })}>
                  <Icon ios="plus" android="add" size={14} color={c.ink} />
                  <Text variant="label" style={{ fontSize: 13 }}>
                    Add
                  </Text>
                </Pressable>
              )
            )}
          </View>
          {daySubs.map((s) => (
            <SubRow key={s.id} sub={s} onPress={() => router.push(`/sub/${s.id}`)} />
          ))}
          {daySpent.length > 0 && (
            <>
              {daySubs.length > 0 && (
                <Text variant="label" soft style={{ letterSpacing: 0.6, paddingTop: 6 }}>
                  SPENT
                </Text>
              )}
              <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
                {daySpent.map((e, i) => (
                  <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} />
                ))}
              </View>
            </>
          )}
          {!daySubs.length && !daySpent.length && (
            // A quiet day: the coin dozes, centred, with one line under it.
            <View style={{ alignItems: 'center', gap: 8, paddingTop: 12 }}>
              <Mascot state="sleepy" size="md" />
              <Text variant="detail" soft style={{ textAlign: 'center' }}>
                A free day.
              </Text>
            </View>
          )}
        </Animated.View>
      )}
    </Screen>
  );
}

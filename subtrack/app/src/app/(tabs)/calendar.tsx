import { router } from 'expo-router';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, withTiming } from 'react-native-reanimated';

import { BrandIcon } from '@/components/brand-icon';
import { EmptyState } from '@/components/empty-state';
import { ExpenseRow } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { InkCard, ProgressBar, Section } from '@/components/ink';
import { Menu } from '@/components/menu';
import { Screen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { SubRow } from '@/components/sub-row';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { useCategories, useExpenses, type Expense } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi, cediShort, daysUntil, dueLabel } from '@/domain/money';
import { SUBSCRIPTIONS } from '@/domain/spending';
import type { Subscription } from '@/domain/types';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, motion, radius } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);
/** Brand logos on the ink card get a light outer ring so dark logos hold (DESIGN.md › logoLine). */
const LOGO_RING = '#F5F5F247';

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

/** A day on the ink card: the number, then up to two 16 px logos (+N), or a short amount on payment-only days. */
function DayCell({ day, subs, spent, selected, isToday, onPress }: { day: number; subs: Subscription[]; spent: number; selected: boolean; isToday: boolean; onPress: () => void }) {
  const { c } = useTheme();
  useAmountsHidden(); // re-render when amounts are hidden or shown
  // Logos at 22 so the brand reads (13 read as dots): two fit a cell, or one and "+N".
  const shown = subs.slice(0, subs.length > 2 ? 1 : 2);
  const extra = subs.length - shown.length;
  const busy = subs.length > 0 || spent > 0;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${day}${isToday ? ', today' : ''}${subs.length ? `, ${subs.length} charge${subs.length > 1 ? 's' : ''}` : ''}${spent ? `, ${cedi(spent)} spent` : ''}`}
      style={{ flex: 1, height: 60, alignItems: 'center', paddingTop: 2, gap: 4 }}>
      <View
        style={{
          width: 30,
          height: 30,
          borderRadius: 15,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: isToday ? accent.sun : selected ? c.heroFill : 'transparent',
        }}>
        <Text variant={busy || isToday || selected ? 'body' : 'bodyRegular'} color={isToday ? accent.onSun : busy || selected ? c.heroInk : c.heroSoft} style={{ fontSize: 14, lineHeight: 18 }}>
          {day}
        </Text>
      </View>
      {shown.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {shown.map((s, i) => (
            <View key={s.id} style={{ marginLeft: i ? -8 : 0, width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: LOGO_RING, overflow: 'hidden', backgroundColor: c.hero }}>
              <BrandIcon slug={s.brand} label={s.name} size={19} outline="transparent" />
            </View>
          ))}
          {extra > 0 && (
            <View style={{ marginLeft: -4, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, backgroundColor: c.heroFill, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="micro" color={c.heroInk} style={{ fontSize: 10, lineHeight: 12 }}>
                +{extra}
              </Text>
            </View>
          )}
        </View>
      ) : spent > 0 ? (
        <Text variant="micro" color={c.heroSoft} style={{ fontSize: 10, lineHeight: 13 }} numberOfLines={1}>
          {cediShort(spent)}
        </Text>
      ) : null}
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

/** A white grouped list; rows inside it bring their own hairlines or get one from Divided. */
function Group({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>{children}</View>;
}
function Hairline() {
  const { c } = useTheme();
  return <View style={{ height: 1, backgroundColor: c.hairline, marginLeft: 16 }} />;
}

/** A pill-shaped toolbar control: 36 visual, 48 touch. */
function PillButton({ label, onPress, children, on }: { label: string; onPress: () => void; children: ReactNode; on?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => ({ height: 32, minWidth: 32, paddingHorizontal: 8, borderRadius: 16, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: on || pressed ? c.surface : 'transparent' })}>
      {children}
    </Pressable>
  );
}

/**
 * K02 Calendar: the month on the ink card, charge days marked with their logos, payment days
 * with a short amount. A list view groups the month by week. Opens on today; swipe or use the
 * arrows for other months; tap a day for its charges, or add one on that day.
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
  const label = new Date(Date.UTC(cursor.y, cursor.m, 1)).toLocaleDateString('en-GB', { month: 'long', year: cursor.y === today.getUTCFullYear() ? undefined : 'numeric', timeZone: 'UTC' });
  const monthShort = new Date(Date.UTC(cursor.y, cursor.m, 1)).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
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
  const freeDay = !daySubs.length && !daySpent.length;
  // A free day points at the next charge instead of sitting empty: the nearest one later this
  // month, else the earliest next charge after this day. Tapping it selects that day.
  const nextUp = useMemo(() => {
    if (!freeDay || show === 'Spending') return null;
    const later = [...byDay.entries()].filter(([d]) => d > day).sort((a, b) => a[0] - b[0])[0];
    if (later) return { sub: later[1][0], iso: isoOf(cursor.y, cursor.m, later[0]) };
    const selIso = isoOf(cursor.y, cursor.m, day);
    const s = [...subscriptions].filter((x) => x.nextCharge > selIso).sort((a, b) => a.nextCharge.localeCompare(b.nextCharge))[0];
    return s ? { sub: s, iso: s.nextCharge } : null;
  }, [freeDay, show, byDay, day, cursor.y, cursor.m, subscriptions]);
  const jumpTo = (iso: string) => {
    haptic.select();
    const d = new Date(iso + 'T00:00:00Z');
    if (d.getUTCFullYear() !== cursor.y || d.getUTCMonth() !== cursor.m) setCursor({ y: d.getUTCFullYear(), m: d.getUTCMonth(), dir: 1 });
    setSelected(d.getUTCDate());
  };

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

  const filterLabel = filters.find((f) => f.id === filter)!.label;
  const dateLabel = (d: Date, long = false) => d.toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' });

  // Nothing tracked at all: an empty month grid says nothing, so say it plainly instead.
  if (!all.length && !expenses.length)
    return (
      <Screen gap={16}>
        <Text variant="title" accessibilityRole="header">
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
    <Screen gap={16}>
      <View style={{ gap: 2 }}>
        <Text variant="title" accessibilityRole="header">
          {label}
        </Text>
        {/* Spending mode has no paid line, so the month's total spent sits quietly under the title. */}
        {show === 'Spending' && (
          <Text variant="caption" soft>
            {cedi(payments.reduce((n, e) => n + e.amount, 0))} spent · {payments.length} payment{payments.length === 1 ? '' : 's'}
          </Text>
        )}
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
        <View style={{ gap: 6 }} accessible accessibilityLabel={`${cedi(paid)} paid, ${cedi(monthTotal - paid)} to come`}>
          <ProgressBar value={monthTotal ? paid / monthTotal : 0} onInk={false} color={c.ink} height={4} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="caption">{cedi(paid)} paid</Text>
            <Text variant="caption" soft>
              {cedi(monthTotal - paid)} to come
            </Text>
          </View>
        </View>
      )}

      {/* One quiet row of controls. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', alignItems: 'center', height: 36, padding: 2, gap: 2, borderRadius: 18, backgroundColor: c.fill }}>
          {(['month', 'list'] as const).map((v) => {
            const on = v === view;
            return (
              <Pressable
                key={v}
                onPress={() => {
                  haptic.select();
                  setView(v);
                }}
                hitSlop={6}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={v === 'month' ? 'Month view' : 'List view'}
                style={{ width: 36, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? c.surface : 'transparent' }}>
                <Icon ios={v === 'month' ? 'calendar' : 'list.bullet'} android={v === 'month' ? 'calendar_month' : 'view_list'} size={16} color={on ? c.ink : c.inkSoft} />
              </Pressable>
            );
          })}
        </View>
        {show === 'Subscriptions' && (
          <Pressable
            onPress={() => {
              haptic.select();
              setPicking(true);
            }}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={`Show: ${filterLabel}`}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, height: 36, paddingLeft: 14, paddingRight: 10, borderRadius: 18, backgroundColor: filter !== 'all' ? c.ink : pressed ? c.hairline : c.fill })}>
            <Text variant="body" color={filter !== 'all' ? c.canvas : c.ink} style={{ fontSize: 14 }}>
              {filterLabel}
            </Text>
            <Icon ios="chevron.down" android="expand_more" size={14} color={filter !== 'all' ? c.canvas : c.ink} />
          </Pressable>
        )}
        <View style={{ flex: 1 }} />
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 36, padding: 2, gap: 2, borderRadius: 18, backgroundColor: c.fill }}>
          <PillButton label="Previous month" onPress={() => go(-1)}>
            <Icon ios="chevron.left" android="chevron_left" size={16} color={c.ink} />
          </PillButton>
          <PillButton label="Back to today" onPress={toToday} on={onToday}>
            <Text variant="body" style={{ fontSize: 14, paddingHorizontal: 2 }}>
              Today
            </Text>
          </PillButton>
          <PillButton label="Next month" onPress={() => go(1)}>
            <Icon ios="chevron.right" android="chevron_right" size={16} color={c.ink} />
          </PillButton>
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
          <Animated.View key={`${cursor.y}-${cursor.m}-${filter}-${show}`} entering={cursor.dir ? monthEntering(cursor.dir) : undefined}>
            <InkCard style={{ paddingHorizontal: 10, paddingVertical: 16, gap: 6 }}>
              <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                  <Text key={i} variant="micro" color={c.heroSoft} style={{ flex: 1, textAlign: 'center' }}>
                    {d}
                  </Text>
                ))}
              </View>
              {weeks.map((w, i) => (
                <View key={i} style={{ flexDirection: 'row' }}>
                  {w.map((d, j) =>
                    d ? (
                      <DayCell
                        key={j}
                        day={d}
                        subs={byDay.get(d) ?? []}
                        spent={(spentByDay.get(d) ?? []).reduce((n, e) => n + e.amount, 0)}
                        selected={d === day}
                        isToday={isThisMonth && d === today.getUTCDate()}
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
            </InkCard>
          </Animated.View>
        </GestureDetector>
      ) : (
        // List: the month week by week, with each week's total.
        <Animated.View key={`list-${cursor.y}-${cursor.m}-${filter}-${show}`} entering={cursor.dir ? monthEntering(cursor.dir) : undefined} style={{ gap: 20 }}>
          {weeks.map((w, i) => {
            const items = w.filter(Boolean).flatMap((d) => (byDay.get(d) ?? []).map((s) => ({ d, s })));
            const paidOut = w.filter(Boolean).flatMap((d) => spentByDay.get(d) ?? []);
            if (!items.length && !paidOut.length) return null;
            const first = w.find(Boolean)!;
            const last = [...w].reverse().find(Boolean)!;
            return (
              <Section key={i} title={`${first === last ? first : `${first}–${last}`} ${monthShort}`} right={cedi(items.reduce((n, x) => n + x.s.amount, 0) + paidOut.reduce((n, e) => n + e.amount, 0))}>
                {items.length > 0 && (
                  <Group>
                    {items.map(({ d, s }, k) => (
                      <Fragment key={`${d}-${s.id}`}>
                        {k > 0 && <Hairline />}
                        <Pressable
                          onPress={() => router.push(`/sub/${s.id}`)}
                          accessibilityRole="button"
                          accessibilityLabel={`${s.name}, ${cedi(s.amount)}, ${dayIsPast(d) ? 'paid' : 'due'} ${dateLabel(new Date(Date.UTC(cursor.y, cursor.m, d)), true)}`}
                          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
                          <View style={{ width: 32, alignItems: 'center' }}>
                            <Text variant="body" color={dayIsPast(d) ? c.inkSoft : c.ink}>
                              {d}
                            </Text>
                            <Text variant="micro" soft>
                              {dayIsPast(d) ? 'Paid' : new Date(Date.UTC(cursor.y, cursor.m, d)).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}
                            </Text>
                          </View>
                          <BrandIcon slug={s.brand} label={s.name} size={36} />
                          <View style={{ flex: 1, gap: 2 }}>
                            <Text variant="body" color={dayIsPast(d) ? c.inkSoft : c.ink} numberOfLines={1}>
                              {s.name}
                            </Text>
                            <Text variant="caption" soft numberOfLines={1}>
                              {s.sourceLabel}
                            </Text>
                          </View>
                          <Text variant="body" color={dayIsPast(d) ? c.inkSoft : c.ink}>
                            {cedi(s.amount)}
                          </Text>
                        </Pressable>
                      </Fragment>
                    ))}
                  </Group>
                )}
                {paidOut.length > 0 && (
                  <Group>
                    {paidOut.map((e, k) => (
                      <ExpenseRow key={e.id} e={e} categories={categories} first={k === 0} />
                    ))}
                  </Group>
                )}
              </Section>
            );
          })}
          {!count && !payments.length && (
            <Text variant="body" soft style={{ textAlign: 'center', paddingVertical: 24 }}>
              Nothing {filter === 'all' ? '' : 'in this category '}this month
            </Text>
          )}
        </Animated.View>
      )}

      {view === 'month' && (
        // Day list crossfades when the selection changes (150ms)
        <Animated.View key={`${cursor.m}-${day}-${filter}-${show}`} entering={FadeIn.duration(motion.fast)} style={{ gap: 8, paddingTop: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, minHeight: 40, paddingHorizontal: 4 }}>
            <Text variant="heading" accessibilityRole="header">
              {dateLabel(selDate)}
            </Text>
            {!freeDay ? (
              <Text variant="heading">{cedi(dayTotal)}</Text>
            ) : (
              !dayIsPast(day) && (
                <Pressable
                  onPress={() => {
                    haptic.press();
                    router.push({ pathname: '/new/brand', params: { next: isoOf(cursor.y, cursor.m, day) } });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Add a charge on ${dateLabel(selDate, true)}`}
                  hitSlop={6}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: 18, backgroundColor: pressed ? c.hairline : c.fill })}>
                  <Icon ios="plus" android="add" size={16} color={c.ink} />
                  <Text variant="body" style={{ fontSize: 14 }}>
                    Add
                  </Text>
                </Pressable>
              )
            )}
          </View>
          {daySubs.length > 0 && (
            <Group>
              {daySubs.map((s, i) => (
                <Fragment key={s.id}>
                  {i > 0 && <Hairline />}
                  <SubRow sub={s} onPress={() => router.push(`/sub/${s.id}`)} />
                </Fragment>
              ))}
            </Group>
          )}
          {daySpent.length > 0 && (
            <Section title={daySubs.length > 0 ? 'Spent' : undefined}>
              <Group>
                {daySpent.map((e, i) => (
                  <ExpenseRow key={e.id} e={e} categories={categories} first={i === 0} />
                ))}
              </Group>
            </Section>
          )}
          {freeDay && show === 'Spending' && (
            <Text variant="caption" soft style={{ paddingHorizontal: 4 }}>
              No payments
            </Text>
          )}
          {nextUp && (
            <Section title="Next up">
              <Group>
                <Pressable
                  onPress={() => jumpTo(nextUp.iso)}
                  accessibilityRole="button"
                  accessibilityLabel={`Next up: ${nextUp.sub.name}, ${cedi(nextUp.sub.amount)}, ${dueLabel(nextUp.iso, todayIso)}`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 12, paddingHorizontal: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
                  <BrandIcon slug={nextUp.sub.brand} label={nextUp.sub.name} size={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body" numberOfLines={1}>
                      {nextUp.sub.name}
                    </Text>
                    <Text variant="caption" soft numberOfLines={1}>
                      {nextUp.sub.sourceLabel}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Text variant="body">{cedi(nextUp.sub.amount)}</Text>
                    <Text variant="caption" color={daysUntil(nextUp.iso, todayIso) <= 2 ? c.danger : c.inkSoft}>
                      {dueLabel(nextUp.iso, todayIso)}
                    </Text>
                  </View>
                </Pressable>
              </Group>
            </Section>
          )}
        </Animated.View>
      )}
    </Screen>
  );
}

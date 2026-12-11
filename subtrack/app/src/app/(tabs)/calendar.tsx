import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AaveScreen, ARoundButton } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { EmptyState } from '@/components/empty-state';
import { ExpenseRow } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { Menu } from '@/components/menu';
import { PressCard } from '@/components/press-card';
import { Segmented } from '@/components/segmented';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { useCategories, useExpenses, type Expense } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi, cediShort, chargeDays } from '@/domain/money';
import { SUBSCRIPTIONS } from '@/domain/spending';
import type { Subscription } from '@/domain/types';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { layout, motion, radius, space } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);
const ROW = 64;
const BAND_AT = 140;

/** Past BAND_AT the grid moves at 35% of the finger: rubber-band resistance (as review.tsx). */
const band = (x: number) => {
  'worklet';
  const a = Math.abs(x);
  return Math.sign(x) * (a < BAND_AT ? a : BAND_AT + (a - BAND_AT) * 0.35);
};

/** Charges that land on each day of a month. Monthly plans repeat; yearly ones only in their month; weekly ones every 7 days. */
function chargesFor(subscriptions: Subscription[], year: number, month: number) {
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const byDay = new Map<number, Subscription[]>();
  for (const s of subscriptions) for (const day of chargeDays(s, year, month)) byDay.set(day, [...(byDay.get(day) ?? []), s]);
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

/** A day in the grid (B01c): the number (today on an `aInk` circle), then up to two 20 px logos (+N), or a short amount on payment-only days. */
function DayCell({ day, subs, spent, selected, isToday, past, onPress }: { day: number; subs: Subscription[]; spent: number; selected: boolean; isToday: boolean; past: boolean; onPress: () => void }) {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  const { c } = useTheme();
  useAmountsHidden(); // re-render when amounts are hidden or shown
  const shown = subs.slice(0, subs.length > 2 ? 1 : 2);
  const extra = subs.length - shown.length;
  const reduce = useReducedMotion();
  const pressed = useSharedValue(0);
  const press = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : 1 - pressed.get() * (1 - motion.pressScale) }] }));

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => pressed.set(withTiming(1, { duration: motion.press, easing: out }))}
      onPressOut={() => pressed.set(withTiming(0, { duration: motion.release, easing: out }))}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${day}${isToday ? ', today' : ''}${subs.length ? `, ${subs.length} charge${subs.length > 1 ? 's' : ''}` : ''}${spent ? `, ${cedi(spent)} spent` : ''}`}
      style={{ flex: 1, height: ROW, alignItems: 'center', paddingTop: 6, gap: 4 }}>
      <Animated.View style={[{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? c.aInk : 'transparent' }, press]}>
        <Text variant="body" color={isToday ? c.aOnInk : selected ? c.aVioletText : past ? c.aText3 : c.aText} style={{ fontSize: 14, lineHeight: 18 }}>
          {day}
        </Text>
      </Animated.View>
      {shown.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {shown.map((s, i) => (
            <View key={s.id} style={{ marginLeft: i ? -6 : 0, borderRadius: 7, borderWidth: 1.5, borderColor: c.aCanvas, overflow: 'hidden' }}>
              <BrandIcon slug={s.brand} label={s.name} size={20} outline="transparent" />
            </View>
          ))}
          {extra > 0 && (
            <View style={{ marginLeft: -4, minWidth: 20, height: 20, paddingHorizontal: 4, borderRadius: 10, backgroundColor: c.aFill, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="micro" color={c.aText} style={{ fontSize: 10, lineHeight: 12 }}>
                +{extra}
              </Text>
            </View>
          )}
        </View>
      ) : spent > 0 ? (
        <Text variant="micro" color={c.aVioletText} style={{ fontSize: 10, lineHeight: 13 }} numberOfLines={1}>
          {cediShort(spent)}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** The selected day's `aVioletSoft` tile behind the grid: it moves to the new day in 180 ms ease-out; reduced motion jumps. */
function SelectedTile({ col, row, w }: { col: number; row: number; w: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const x = useSharedValue(col * w);
  const y = useSharedValue(row * ROW);
  const placed = useRef(false);
  useEffect(() => {
    if (!w) return;
    // Lands in place the first time the grid is measured; slides after that.
    if (!placed.current || reduce) {
      placed.current = true;
      x.set(col * w);
      y.set(row * ROW);
      return;
    }
    const t = { duration: 180, easing: out };
    x.set(withTiming(col * w, t));
    y.set(withTiming(row * ROW, t));
  }, [col, row, w, reduce, x, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
  if (!w) return null;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: w, height: ROW, padding: 2 }, style]}>
      <View style={{ flex: 1, borderRadius: 14, borderCurve: 'continuous', backgroundColor: c.aVioletSoft }} />
    </Animated.View>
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
 * K02 Calendar (B01c): the month as a flat grid, charge days marked with their logos, payment days with a short
 * amount; under it every day of the month that has something, in order. Opens on today; swipe or use the arrows for
 * other months; tap a day to jump the list to it (a free day gets its own line, with Add when it's still to come).
 */
export default function Calendar() {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  const todayIso = useToday();
  const today = useMemo(() => new Date(todayIso + 'T00:00:00Z'), [todayIso]);
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  useAmountsHidden(); // re-render when amounts are hidden or shown
  const [cursor, setCursor] = useState({ y: today.getUTCFullYear(), m: today.getUTCMonth(), dir: 0 });
  const [selected, setSelected] = useState(today.getUTCDate());
  const [filter, setFilter] = useState<(typeof filters)[number]['id']>('all');
  const [picking, setPicking] = useState(false);
  const [gridW, setGridW] = useState(0);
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

  // Where each day's group sits in the list, so a tap on the grid can scroll to it.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const listY = useRef(0);
  const groupY = useRef(new Map<number, number>());
  const pending = useRef<number | null>(null);
  const scrollTo = (d: number) => {
    const y = groupY.current.get(d);
    if (pending.current !== d || y === undefined) return;
    scroll.current?.scrollTo({ y: Math.max(0, listY.current + y - 12), animated: !reduce });
  };
  // Asks for the list to scroll to a day's group: now if it's laid out, and again as the groups settle (a free day's
  // line is added, the last one's removed) for a moment after.
  const jump = (d: number, free: boolean) => {
    if (free) groupY.current.delete(d);
    pending.current = d;
    requestAnimationFrame(() => scrollTo(d));
    setTimeout(() => pending.current === d && (pending.current = null), 400);
  };

  const monthTotal = [...byDay.values()].flat().reduce((n, s) => n + s.amount, 0);
  const payments = [...spentByDay.values()].flat();
  const spent = payments.reduce((n, e) => n + e.amount, 0);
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
  const onToday = isThisMonth && day === today.getUTCDate();
  // The month's days that have something, plus the selected day so it always has a line (with Add).
  const listDays = [...new Set([...byDay.keys(), ...spentByDay.keys(), day])].sort((a, b) => a - b);

  const pick = (d: number) => {
    haptic.select();
    setSelected(d);
    jump(d, d !== day && !byDay.has(d) && !spentByDay.has(d));
  };
  // The arrows are PressCards (their own haptic); a swipe gets its tick in swipeGo.
  const go = (dir: number) => {
    setCursor((p) => {
      const d = new Date(Date.UTC(p.y, p.m + dir, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth(), dir };
    });
    setSelected(1);
  };
  // PressCard gives the Today pill its haptic.
  const toToday = () => {
    setCursor({ y: today.getUTCFullYear(), m: today.getUTCMonth(), dir: isThisMonth ? 0 : cursor.y * 12 + cursor.m > today.getUTCFullYear() * 12 + today.getUTCMonth() ? -1 : 1 });
    setSelected(today.getUTCDate());
    const t = today.getUTCDate();
    jump(t, !isThisMonth || (t !== day && !byDay.has(t) && !spentByDay.has(t)));
  };
  // Swipe the grid sideways for the next or previous month; it follows the finger (rubber-banded), vertical drags scroll the page.
  const dx = useSharedValue(0);
  const swipeGo = (dir: number) => {
    haptic.select();
    go(dir);
  };
  // The grid lets go of the finger only once the new month has mounted, so the old one never snaps back first.
  useEffect(() => {
    dx.set(withTiming(0, { duration: motion.fast, easing: out }));
  }, [cursor, dx]);
  const swipe = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .activeOffsetX([-14, 14])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      'worklet';
      if (!reduce) dx.set(band(e.translationX));
    })
    .onEnd((e) => {
      'worklet';
      const dir = e.translationX < -60 || e.velocityX < -500 ? 1 : e.translationX > 60 || e.velocityX > 500 ? -1 : 0;
      if (dir) toJS(swipeGo, dir);
      else dx.set(withSpring(0, { dampingRatio: 0.8, duration: 300, velocity: e.velocityX }));
    });
  const track = useAnimatedStyle(() => ({ transform: [{ translateX: dx.get() }] }));

  const filterLabel = filters.find((f) => f.id === filter)!.label;
  const dateLabel = (d: Date, long = false) => d.toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' });
  const relative = (d: number) => {
    const n = Math.round((Date.UTC(cursor.y, cursor.m, d) - today.getTime()) / 86_400_000);
    return n === 0 ? ' · Today' : n === 1 ? ' · Tomorrow' : n === -1 ? ' · Yesterday' : '';
  };

  // Nothing tracked at all: an empty month grid says nothing, so say it plainly instead.
  if (!all.length && !expenses.length)
    return (
      <AaveScreen tab title={label}>
        <EmptyState state="sleepy" title="A quiet month" action={{ label: 'Add a subscription', onPress: () => router.push('/new/brand') }} secondary={{ label: 'Log a payment', onPress: () => router.push('/spend/log') }} />
      </AaveScreen>
    );

  const toCome = monthTotal - paid;
  const summary = show === 'Spending' ? [`${cedi(spent)} spent`, `${payments.length} payment${payments.length === 1 ? '' : 's'}`] : [`${cedi(toCome)} to come`, `${cedi(paid)} paid`, ...(show === 'All' && spent ? [`${cedi(spent)} spent`] : [])];
  const selCell = lead + day - 1;

  return (
    <ScrollView ref={scroll} style={{ backgroundColor: c.aCanvas }} contentContainerStyle={{ paddingHorizontal: space.gutter, gap: 16, flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
      {/* The insets sit on spacers, not the content container, so nothing relays out under them. */}
      <View style={{ height: insets.top + 4 }} />
      <View style={{ gap: 6, paddingHorizontal: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="body" color={c.aText} accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontSize: 28, lineHeight: 34, letterSpacing: -1 }}>
            {label}
          </Text>
          {!onToday && (
            <PressCard onPress={toToday} accessibilityLabel="Back to today" hitSlop={4} fill={c.aFill} style={{ height: 40, paddingHorizontal: 14, borderRadius: radius.pill, justifyContent: 'center' }}>
              <Text variant="body" color={c.aText} style={{ fontSize: 14 }}>
                Today
              </Text>
            </PressCard>
          )}
          <ARoundButton ios="chevron.left" android="chevron_left" label="Previous month" onPress={() => go(-1)} />
          <ARoundButton ios="chevron.right" android="chevron_right" label="Next month" onPress={() => go(1)} />
        </View>
        <Text variant="caption" color={c.aText3} numberOfLines={1} accessibilityLabel={summary.join(', ')}>
          <Text variant="body" color={c.aText} style={{ fontSize: 14 }}>
            {summary[0]}
          </Text>
          {summary
            .slice(1)
            .map((s) => ` · ${s}`)
            .join('')}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Segmented
          aave
          fill
          options={SHOWS}
          value={show}
          style={{ flex: 1 }}
          onChange={(v) => {
            setShow(v);
            // The category filter is for subscriptions only.
            if (v !== 'Subscriptions') setFilter('all');
          }}
        />
        {show === 'Subscriptions' && (
          <PressCard
            onPress={() => setPicking(true)}
            hitSlop={6}
            accessibilityLabel={`Show: ${filterLabel}`}
            fill={filter !== 'all' ? c.aInk : c.aFill}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, paddingLeft: 14, paddingRight: 10, borderRadius: radius.pill }}>
            <Text variant="body" color={filter !== 'all' ? c.aOnInk : c.aText} style={{ fontSize: 14 }}>
              {filterLabel}
            </Text>
            <Icon ios="chevron.down" android="expand_more" size={14} color={filter !== 'all' ? c.aOnInk : c.aText} />
          </PressCard>
        )}
      </View>
      <Menu
        open={picking}
        onClose={() => setPicking(false)}
        title="Show"
        items={filters.map((f) => ({ label: f.label, ios: f.id === filter ? 'checkmark.circle.fill' : 'circle', android: f.id === filter ? 'check_circle' : 'radio_button_unchecked', onPress: () => setFilter(f.id) }))}
      />

      <GestureDetector gesture={swipe}>
        <Animated.View style={track}>
          <Animated.View key={`${cursor.y}-${cursor.m}-${filter}-${show}`} entering={cursor.dir ? monthEntering(cursor.dir) : undefined} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                <Text key={i} variant="caption" color={c.aText3} style={{ flex: 1, textAlign: 'center', fontSize: 12 }}>
                  {d}
                </Text>
              ))}
            </View>
            <View onLayout={(e) => setGridW(e.nativeEvent.layout.width / 7)}>
              <SelectedTile col={selCell % 7} row={Math.floor(selCell / 7)} w={gridW} />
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
                        past={dayIsPast(d)}
                        onPress={() => pick(d)}
                      />
                    ) : (
                      <View key={j} style={{ flex: 1 }} />
                    ),
                  )}
                </View>
              ))}
            </View>
          </Animated.View>
        </Animated.View>
      </GestureDetector>

      {/* Every day with something on it, in order; the selected day's line in violet. No entering motion on these rows. */}
      <View onLayout={(e) => (listY.current = e.nativeEvent.layout.y)} style={{ gap: 20, paddingTop: 8 }}>
        {listDays.map((d) => {
          const subs = byDay.get(d) ?? [];
          const paidOut = spentByDay.get(d) ?? [];
          const date = new Date(Date.UTC(cursor.y, cursor.m, d));
          const total = subs.reduce((n, s) => n + s.amount, 0) + paidOut.reduce((n, e) => n + e.amount, 0);
          const free = !subs.length && !paidOut.length;
          const on = d === day;
          return (
            <Animated.View
              // Keyed by month too: a new month remounts its groups, so onLayout fires and Today can scroll to its day.
              key={`${cursor.y}-${cursor.m}-${d}`}
              // A free day's line fades in and out; no layout transition (it would fight the onLayout scroll).
              entering={free ? FadeIn.duration(motion.fast) : undefined}
              exiting={free ? FadeOut.duration(100) : undefined}
              onLayout={(e) => {
                groupY.current.set(d, e.nativeEvent.layout.y);
                scrollTo(d);
              }}
              style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36, paddingHorizontal: 4 }}>
                <Text variant="body" color={on ? c.aVioletText : c.aText} accessibilityRole="header" numberOfLines={1} style={{ flex: 1, fontSize: 17, lineHeight: 22 }}>
                  {dateLabel(date)}
                  {relative(d)}
                </Text>
                {on && !dayIsPast(d) ? (
                  <PressCard
                    onPress={() => router.push({ pathname: '/new/brand', params: { next: isoOf(cursor.y, cursor.m, d) } })}
                    accessibilityLabel={`Add a charge on ${dateLabel(date, true)}`}
                    hitSlop={6}
                    fill={c.aFill}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: radius.pill }}>
                    <Icon ios="plus" android="add" size={16} color={c.aText} />
                    <Text variant="body" color={c.aText} style={{ fontSize: 14 }}>
                      Add
                    </Text>
                  </PressCard>
                ) : !free ? (
                  <Text variant="body" color={c.aText3} style={{ fontSize: 14 }}>
                    {cedi(total)}
                  </Text>
                ) : null}
              </View>
              {free ? (
                <Text variant="caption" color={c.aText3} style={{ paddingHorizontal: 4 }}>
                  {show === 'Spending' ? 'No payments' : 'Nothing on this day'}
                </Text>
              ) : (
                <View style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
                  {subs.map((s, k) => (
                    <Pressable
                      key={s.id}
                      onPress={() => router.push(`/sub/${s.id}`)}
                      accessibilityRole="button"
                      accessibilityLabel={`${s.name}, ${cedi(s.amount)}, ${dayIsPast(d) ? 'paid' : 'due'} ${dateLabel(date, true)}`}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, backgroundColor: pressed ? c.aFill : 'transparent' })}>
                      <BrandIcon slug={s.brand} label={s.name} size={40} />
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 12, paddingRight: 16, borderTopWidth: k ? 1 : 0, borderTopColor: c.aHairline }}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text variant="body" color={c.aText} numberOfLines={1}>
                            {s.name}
                          </Text>
                          <Text variant="caption" color={c.aText3} numberOfLines={1}>
                            {dayIsPast(d) ? `Paid · ${s.sourceLabel}` : s.sourceLabel}
                          </Text>
                        </View>
                        <Text variant="body" color={c.aText}>
                          {cedi(s.amount)}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                  {paidOut.map((e, k) => (
                    <ExpenseRow key={e.id} e={e} categories={categories} first={!subs.length && k === 0} />
                  ))}
                </View>
              )}
            </Animated.View>
          );
        })}
      </View>
      <View style={{ height: insets.bottom + 104 }} />
    </ScrollView>
  );
}

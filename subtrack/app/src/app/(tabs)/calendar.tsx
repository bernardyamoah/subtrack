import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AaveScreen, ARoundButton, StatusScrim } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { EmptyState } from '@/components/empty-state';
import { ExpenseRow } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { SortButton } from '@/components/filter-button';
import { setPrefs, usePrefs } from '@/data/prefs';
import { useAmountsHidden } from '@/data/privacy';
import { useCategories, useExpenses, type Expense } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi, cediShort, chargeDays } from '@/domain/money';
import { sortRows, type ListSort } from '@/domain/list-sort';
import { spentIn } from '@/domain/month-feed';
import type { Subscription } from '@/domain/types';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { layout, motion, radius, space } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);
// Day row: a 36 pt number circle + 4 pt; weeks with any logo or amount add a 16 pt mark slot.
const ROW = 40;
const MARK = 16;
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

/** A day in the grid (B01c): the number (today on an `aInk` circle), then up to two 14 px logos (+N), or a short amount on payment-only days. `height` is the week's row height. */
function DayCell({ day, subs, spent, selected, isToday, past, height, onPress }: { day: number; subs: Subscription[]; spent: number; selected: boolean; isToday: boolean; past: boolean; height: number; onPress: () => void }) {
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
      hitSlop={{ top: 2, bottom: 2 }}
      style={{ flex: 1, height, alignItems: 'center', paddingTop: 2 }}>
      <Animated.View style={[{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? c.aInk : 'transparent', borderWidth: isToday && selected ? 2 : 0, borderColor: c.aViolet }, press]}>
        <Text variant="body" color={isToday ? c.aOnInk : selected ? c.aVioletText : past ? c.aText3 : c.aText} style={{ fontSize: 14, lineHeight: 18 }}>
          {day}
        </Text>
      </Animated.View>
      {shown.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 16 }}>
          {shown.map((s, i) => (
            <View key={s.id} style={{ marginLeft: i ? -4 : 0, borderRadius: 5, borderWidth: 1, borderColor: c.aCanvas, overflow: 'hidden' }}>
              <BrandIcon slug={s.brand} label={s.name} size={14} outline="transparent" />
            </View>
          ))}
          {extra > 0 && (
            <View style={{ marginLeft: -3, minWidth: 16, height: 16, paddingHorizontal: 3, borderRadius: 8, backgroundColor: c.aFill, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="micro" color={c.aText} style={{ fontSize: 9, lineHeight: 11 }}>
                +{extra}
              </Text>
            </View>
          )}
        </View>
      ) : spent > 0 ? (
        <Text variant="micro" color={c.aVioletText} style={{ fontSize: 10, lineHeight: 14 }} numberOfLines={1}>
          {cediShort(spent)}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** The selected day's `aVioletSoft` circle behind its number (36 pt, as the number's): it slides to the new day in 200 ms ease-out; reduced motion jumps. */
function SelectedTile({ col, top, w }: { col: number; top: number; w: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  // Centred in the column, 2 pt down (the cell's top padding).
  const cx = col * w + (w - 36) / 2;
  const x = useSharedValue(cx);
  const y = useSharedValue(top + 2);
  const placed = useRef(false);
  useEffect(() => {
    if (!w) return;
    // Lands in place the first time the grid is measured; slides after that.
    if (!placed.current || reduce) {
      placed.current = true;
      x.set(cx);
      y.set(top + 2);
      return;
    }
    const t = { duration: 200, easing: out };
    x.set(withTiming(cx, t));
    y.set(withTiming(top + 2, t));
  }, [cx, top, w, reduce, x, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
  if (!w) return null;
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: 36, height: 36, borderRadius: 18, backgroundColor: c.aVioletSoft }, style]} />;
}

/** A plan charge in the list: logo, name over its line, amount; opens the plan. */
function PlanRow({ s, first, line, when }: { s: Subscription; first: boolean; line: string; when: string }) {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => router.push(`/sub/${s.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${s.name}, ${cedi(s.amount)}, ${when}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, backgroundColor: pressed ? c.aFill : 'transparent' })}>
      <BrandIcon slug={s.brand} label={s.name} size={40} />
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 68, paddingVertical: 12, paddingRight: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" color={c.aText} numberOfLines={1}>
            {s.name}
          </Text>
          <Text variant="caption" color={c.aText3} numberOfLines={1}>
            {line}
          </Text>
        </View>
        <Text variant="body" color={c.aText}>
          {cedi(s.amount)}
        </Text>
      </View>
    </Pressable>
  );
}

const dayName = (d: Date, long = false) => d.toLocaleDateString('en-GB', { weekday: long ? 'long' : 'short', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' });

/** The list under Biggest: every charge and payment of the month as one flat list, largest first, each with its day. */
function Biggest({ byDay, spentByDay, y, m, past }: { byDay: Map<number, Subscription[]>; spentByDay: Map<number, Expense[]>; y: number; m: number; past: (d: number) => boolean }) {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  const categories = useCategories();
  const flat = [...[...byDay].flatMap(([d, l]) => l.map((s) => ({ key: `p-${s.id}-${d}`, d, amount: s.amount, s, e: undefined }))), ...[...spentByDay].flatMap(([d, l]) => l.map((e) => ({ key: e.id, d, amount: e.amount, s: undefined, e })))];
  const rows = sortRows(flat, 'biggest', (f) => ({ date: '', amount: f.amount }))[0]?.items ?? [];
  return (
    <View style={{ marginHorizontal: -16 }}>
      {rows.map((f, k) => {
        const date = new Date(Date.UTC(y, m, f.d));
        const paid = past(f.d);
        if (f.s) return <PlanRow key={f.key} s={f.s} first={k === 0} line={`${dayName(date)} · ${paid ? `Paid · ${f.s.sourceLabel}` : f.s.sourceLabel}`} when={`${paid ? 'paid' : 'due'} ${dayName(date, true)}`} />;
        return f.e && <ExpenseRow key={f.key} e={f.e} categories={categories} first={k === 0} date={dayName(date)} />;
      })}
    </View>
  );
}

/** The row under the grid: the selected day's label in violet, then Sort and Add (days still to come); "Nothing on this day" under an empty one. */
function DayHeader({ date, relative, canAdd, empty, sort }: { date: Date; relative: string; canAdd: boolean; empty: boolean; sort: ListSort }) {
  const { c } = useTheme();
  return (
    <View style={{ paddingTop: 8, marginBottom: -8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingHorizontal: 4 }}>
        {/* No month (the grid above names it) and no truncation: "Sun 13 · Today". The pills keep their size. */}
        <Text variant="body" color={c.aVioletText} accessibilityRole="header" accessibilityLabel={`${dayName(date, true)}${relative}`} style={{ flex: 1, fontSize: 17, lineHeight: 22 }}>
          {date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })}
          {relative}
        </Text>
        <SortButton value={sort} onChange={(v) => setPrefs({ calendarSort: v })} />
        {canAdd && (
          <PressCard
            onPress={() => router.push({ pathname: '/new/brand', params: { next: date.toISOString().slice(0, 10) } })}
            accessibilityLabel={`Add a charge on ${dayName(date, true)}`}
            hitSlop={6}
            fill={c.aFill}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 14, borderRadius: radius.pill }}>
            <Icon ios="plus" android="add" size={16} color={c.aText} />
            <Text variant="body" color={c.aText} style={{ fontSize: 14 }}>
              Add
            </Text>
          </PressCard>
        )}
      </View>
      {empty && (
        <Text variant="caption" color={c.aText3} style={{ fontSize: 13, marginTop: 8, paddingHorizontal: 4 }}>
          Nothing on this day
        </Text>
      )}
    </View>
  );
}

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
  const [gridW, setGridW] = useState(0);
  const all = useSubscriptions();
  // Always everything: plan charges and logged payments together.
  const subscriptions = all;
  const { days, byDay } = useMemo(() => chargesFor(subscriptions, cursor.y, cursor.m), [subscriptions, cursor.y, cursor.m]);
  // Payments from the spending log land on their day too; a plan's own payments are its charge rows above.
  const expenses = useExpenses();
  const categories = useCategories();
  const spentByDay = useMemo(() => {
    const m = new Map<number, Expense[]>();
    const key = `${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}`;
    for (const e of expenses) if (e.date.startsWith(key) && !e.subId) m.set(Number(e.date.slice(8)), [...(m.get(Number(e.date.slice(8))) ?? []), e]);
    return m;
  }, [expenses, cursor.y, cursor.m]);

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
  // The one "spent" figure, as Home, Spending and Insights: payments plus plan charges due with no payment logged.
  const spent = spentIn(`${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}`, todayIso, all, expenses);
  const label = new Date(Date.UTC(cursor.y, cursor.m, 1)).toLocaleDateString('en-GB', { month: 'long', year: cursor.y === today.getUTCFullYear() ? undefined : 'numeric', timeZone: 'UTC' });
  const lead = (new Date(Date.UTC(cursor.y, cursor.m, 1)).getUTCDay() + 6) % 7; // Monday-first
  const cells = [...Array(lead).fill(0), ...Array.from({ length: days }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(0);
  const weeks = Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
  const spentOn = (d: number) => (spentByDay.get(d) ?? []).reduce((n, e) => n + e.amount, 0);
  // A week with no logo or amount in any cell drops the mark slot, so empty weeks stay short.
  const rowH = weeks.map((w) => (w.some((d) => d && ((byDay.get(d)?.length ?? 0) > 0 || spentOn(d) > 0)) ? ROW + MARK : ROW));
  const rowTop = rowH.map((_, i) => rowH.slice(0, i).reduce((n, h) => n + h, 0));

  const isThisMonth = cursor.y === today.getUTCFullYear() && cursor.m === today.getUTCMonth();
  const monthIsPast = cursor.y < today.getUTCFullYear() || (cursor.y === today.getUTCFullYear() && cursor.m < today.getUTCMonth());
  const dayIsPast = (d: number) => monthIsPast || (isThisMonth && d < today.getUTCDate());
  // Paid so far vs still to come this month (a charge due today counts as paid: the SMS lands in the morning).
  const paid = [...byDay.entries()].filter(([d]) => monthIsPast || (isThisMonth && d <= today.getUTCDate())).reduce((n, [, l]) => n + l.reduce((m, s) => m + s.amount, 0), 0);
  const day = Math.min(selected, days);
  const onToday = isThisMonth && day === today.getUTCDate();
  // The month's days that have something; the selected day's label and Add sit in the header row above them.
  const sort = usePrefs((p) => p.calendarSort);
  const listDays = [...new Set([...byDay.keys(), ...spentByDay.keys()])].sort((a, b) => (sort === 'oldest' ? a - b : b - a));
  // Biggest: every charge and payment of the month as one flat list, largest first, each with its day.

  const pick = (d: number) => {
    haptic.select();
    // A day only has a place in the grouped list: Biggest goes back to Newest, then the list scrolls there.
    if (sort === 'biggest') setPrefs({ calendarSort: 'newest' });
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

  const dateLabel = dayName;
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
  const summary = [`${cedi(toCome)} to come`, `${cedi(paid)} paid`, ...(spent ? [`${cedi(spent)} spent`] : [])];
  const selCell = lead + day - 1;

  return (
    <>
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

        <GestureDetector gesture={swipe}>
          <Animated.View style={track}>
            <Animated.View key={`${cursor.y}-${cursor.m}`} entering={cursor.dir ? monthEntering(cursor.dir) : undefined} style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                  <Text key={i} variant="caption" color={c.aText3} style={{ flex: 1, textAlign: 'center', fontSize: 12 }}>
                    {d}
                  </Text>
                ))}
              </View>
              <View onLayout={(e) => setGridW(e.nativeEvent.layout.width / 7)}>
                <SelectedTile col={selCell % 7} top={rowTop[Math.floor(selCell / 7)] ?? 0} w={gridW} />
                {weeks.map((w, i) => (
                  <View key={i} style={{ flexDirection: 'row' }}>
                    {w.map((d, j) =>
                      d ? (
                        <DayCell key={j} day={d} subs={byDay.get(d) ?? []} spent={spentOn(d)} selected={d === day} isToday={isThisMonth && d === today.getUTCDate()} past={dayIsPast(d)} height={rowH[i]} onPress={() => pick(d)} />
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
        {/* One row under the grid: the selected day (violet), then Sort and Add; an empty day says so under it. */}
        <DayHeader date={new Date(Date.UTC(cursor.y, cursor.m, day))} relative={relative(day)} canAdd={!dayIsPast(day)} empty={!byDay.has(day) && !spentByDay.has(day)} sort={sort} />
        {sort === 'biggest' ? (
          <Biggest byDay={byDay} spentByDay={spentByDay} y={cursor.y} m={cursor.m} past={dayIsPast} />
        ) : (
          <View onLayout={(e) => (listY.current = e.nativeEvent.layout.y)} style={{ gap: 20, paddingTop: 8 }}>
            {listDays.map((d) => {
              const subs = byDay.get(d) ?? [];
              const paidOut = [...(spentByDay.get(d) ?? [])].sort((a, b) => (sort === 'oldest' ? 1 : -1) * (a.at ?? '').localeCompare(b.at ?? ''));
              const date = new Date(Date.UTC(cursor.y, cursor.m, d));
              const total = subs.reduce((n, s) => n + s.amount, 0) + paidOut.reduce((n, e) => n + e.amount, 0);
              const on = d === day;
              return (
                <Animated.View
                  // Keyed by month too: a new month remounts its groups, so onLayout fires and Today can scroll to its day.
                  key={`${cursor.y}-${cursor.m}-${d}`}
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
                    <Text variant="body" color={c.aText3} style={{ fontSize: 14 }}>
                      {cedi(total)}
                    </Text>
                  </View>
                  {/* Flat rows with hairlines, as Home's list: the rows' own 16 inset lines them up with the page. */}
                  <View style={{ marginHorizontal: -16 }}>
                    {subs.map((s, k) => (
                      <PlanRow key={s.id} s={s} first={k === 0} line={dayIsPast(d) ? `Paid · ${s.sourceLabel}` : s.sourceLabel} when={`${dayIsPast(d) ? 'paid' : 'due'} ${dateLabel(date, true)}`} />
                    ))}
                    {paidOut.map((e, k) => (
                      <ExpenseRow key={e.id} e={e} categories={categories} first={!subs.length && k === 0} />
                    ))}
                  </View>
                </Animated.View>
              );
            })}
          </View>
        )}
        <View style={{ height: insets.bottom + 104 }} />
      </ScrollView>
      <StatusScrim />
    </>
  );
}

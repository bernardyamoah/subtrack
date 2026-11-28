import { router } from 'expo-router';
import { Fragment } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CountUp } from '@/components/count-up';
import { EmptyState } from '@/components/empty-state';
import { ExpenseRow } from '@/components/expense-row';
import { MeshBackground } from '@/components/mesh';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { BrandIcon } from '@/components/brand-icon';
import { ScreenHeader } from '@/components/header';
import { Chip, InkCard } from '@/components/ink';
import { SubRow } from '@/components/sub-row';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { useNotifications } from '@/data/notifications';
import { useSafe } from '@/data/safe';
import { categoryOf, useCategories, useExpenses } from '@/data/spending';
import { setAmountsHidden, useAmountsHidden } from '@/data/privacy';
import { usePending, useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cutList } from '@/domain/cut-list';
import { cedi, chargesInMonth, renewalDay } from '@/domain/money';
import { inMonth, monthOf, total } from '@/domain/spending';
import type { Subscription } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { fonts, layout, radius, space } from '@/theme/tokens';

// M01s Home (mobile layout, DESIGN.md › Mobile layout). The month as a large title; one ink card with everything
// spent this month (plans as a pill; only the plans' month when nothing is logged yet) and two pills; the week as a strip with each plan's logo under its day; two tiles (Safe to spend, Could
// save); what's waiting to review as a one-row group; "Coming up" as a rounded group of 76 high rows.

const DAY_MS = 86_400_000;
const LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const isoPlus = (iso: string, n: number) => new Date(Date.parse(iso + 'T00:00:00Z') + n * DAY_MS).toISOString().slice(0, 10);

/** What's waiting to review, as a one-row group under the tiles. Only shown when something is. */
function ReviewRow({ count }: { count: number }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => router.push('/review')}
      accessibilityRole="button"
      accessibilityLabel={`${count} new to review`}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 56,
        paddingHorizontal: 16,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        backgroundColor: pressed ? c.fill : c.surface,
      })}>
      <View style={{ minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: 14, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="caption" color={c.canvas} style={{ fontFamily: fonts.bodySemi }}>
          {count}
        </Text>
      </View>
      <Text variant="body" style={{ flex: 1 }}>
        New to review
      </Text>
      <Icon ios="chevron.right" android="chevron_right" size={20} color={c.inkSoft} />
    </Pressable>
  );
}

/** This week: today and the six days after it, today in `ink`; under each day the logo of a plan due then. */
function WeekStrip({ today, subs }: { today: string; subs: Subscription[] }) {
  const { c } = useTheme();
  const days = Array.from({ length: 7 }, (_, i) => isoPlus(today, i));
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 4 }}>
        <Text variant="section" accessibilityRole="header">
          This week
        </Text>
        <Pressable onPress={() => router.navigate('/(tabs)/calendar')} accessibilityRole="button" accessibilityLabel="Calendar" hitSlop={14} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
          <Text variant="caption" soft style={{ fontFamily: fonts.body }}>
            Calendar
          </Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        {days.map((d, i) => {
          const due = subs.filter((s) => s.nextCharge === d);
          const on = i === 0;
          const date = new Date(d + 'T00:00:00Z');
          const fg = on ? c.canvas : c.ink;
          return (
            <View
              key={d}
              accessible
              accessibilityLabel={`${date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}${on ? ', today' : ''}${due.length ? `: ${due.map((s) => s.name).join(', ')}` : ''}`}
              style={{ width: 46, height: 84, paddingVertical: 10, gap: 6, borderRadius: 23, borderCurve: 'continuous', alignItems: 'center', backgroundColor: on ? c.ink : 'transparent' }}>
              <Text variant="micro" color={on ? c.canvas : c.inkSoft}>
                {LETTER[date.getUTCDay()]}
              </Text>
              <Text variant="body" color={fg} style={{ fontFamily: fonts.bodySemi }}>
                {date.getUTCDate()}
              </Text>
              <View style={{ width: 18, height: 18 }}>{due[0] ? <BrandIcon slug={due[0].brand} label={due[0].name} size={18} /> : null}</View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** A summary tile: a glyph, a label, the figure, one line under it. Half the width, radius 24. */
function Tile({ ios, android, label, value, sub, danger, onPress }: { ios: string; android: string; label: string; value: string; sub: string; danger?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}, ${sub}`}
      style={({ pressed }) => ({ flex: 1, gap: 10, padding: 16, borderRadius: 24, borderCurve: 'continuous', backgroundColor: pressed ? c.fill : c.surface })}>
      <View style={{ width: 36, height: 36, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios={ios as never} android={android as never} size={20} color={c.ink} />
      </View>
      <View style={{ gap: 2 }}>
        <Text variant="caption" soft numberOfLines={1}>
          {label}
        </Text>
        <Text variant="title" color={danger ? c.danger : c.ink} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: 20, lineHeight: 26, letterSpacing: -0.3 }}>
          {value}
        </Text>
        <Text variant="micro" soft numberOfLines={1} style={{ fontFamily: fonts.regular }}>
          {sub}
        </Text>
      </View>
    </Pressable>
  );
}

/** Safe to spend today, or the month's spending when there's no balance to work it from. */
function SafeTile() {
  const { ready, safe } = useSafe();
  const expenses = useExpenses();
  const today = useToday();
  // No balance from your texts to work it out from: what went out today instead (the month is on the card).
  if (!ready) {
    const spentToday = expenses.filter((e) => e.date === today);
    return (
      <Tile
        ios="wallet.pass"
        android="account_balance_wallet"
        label="Spent today"
        value={cedi(total(spentToday))}
        sub={`${spentToday.length} ${spentToday.length === 1 ? 'payment' : 'payments'} today`}
        onPress={() => router.push({ pathname: '/spend/day', params: { date: today } })}
      />
    );
  }
  if (!safe) return <Tile ios="wallet.pass" android="account_balance_wallet" label="Safe to spend" value="Set payday" sub="To work it out" onPress={() => router.push('/safe/payday')} />;
  const over = safe.left < 0;
  return (
    <Tile
      ios="wallet.pass"
      android="account_balance_wallet"
      label={over ? 'Over today' : 'Safe to spend'}
      value={cedi(Math.abs(safe.left))}
      sub={`${safe.days} ${safe.days === 1 ? 'day' : 'days'} to payday`}
      danger={over}
      onPress={() => router.push('/safe')}
    />
  );
}

/** What dropping overlapping plans would save a month (the cut list's overlaps). */
function SaveTile({ subs, today }: { subs: Subscription[]; today: string }) {
  const overlaps = cutList(subs, today).filter((x) => x.kind === 'overlap');
  const yearly = overlaps.reduce((n, x) => n + (x.kind === 'overlap' ? x.upTo : 0), 0);
  return (
    <Tile
      ios="arrow.down.circle"
      android="savings"
      label="Could save"
      value={cedi(Math.round(yearly / 12))}
      sub={overlaps.length ? `a month · ${overlaps.length} ${overlaps.length === 1 ? 'overlap' : 'overlaps'}` : 'No overlaps'}
      onPress={() => router.navigate('/(tabs)/insights')}
    />
  );
}

export default function Home() {
  const todayIso = useToday();
  const today = new Date(todayIso + 'T00:00:00Z');
  const monthName = today.toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const subscriptions = useSubscriptions();
  const hidden = useAmountsHidden();
  const pending = usePending();
  const { unread } = useNotifications();
  const expenses = useExpenses();
  const categories = useCategories();

  const thisMonth = chargesInMonth(subscriptions, today.getUTCFullYear(), today.getUTCMonth());
  const monthTotal = thisMonth.reduce((n, s) => n + s.amount, 0);
  // A charge due today counts as gone: the SMS usually lands in the morning.
  const stillToCome = thisMonth.filter((s) => renewalDay(s) > today.getUTCDate()).reduce((n, s) => n + s.amount, 0);
  const upcoming = [...subscriptions].filter((s) => s.nextCharge >= todayIso).sort((a, b) => a.nextCharge.localeCompare(b.nextCharge));
  // Everything that left your accounts this month; the plans' month only when nothing is logged yet.
  const spentList = inMonth(expenses, monthOf(todayIso));
  const spending = spentList.length > 0;
  const empty = subscriptions.length === 0 && expenses.length === 0;
  const plans = subscriptions.length;
  const latest = expenses.slice(0, 3);

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      {/* Mascot screen (M07 Home empty): mesh and grain behind, a sibling of the scroll, never inside it. */}
      {empty && <MeshBackground />}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + 4, paddingBottom: insets.bottom + 120, paddingHorizontal: space.gutter, gap: space.section, flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <ScreenHeader
          title={monthName}
          actions={
            !empty && (
              <>
                <IconButton
                  ios={hidden ? 'eye.slash' : 'eye'}
                  android={hidden ? 'visibility_off' : 'visibility'}
                  label={hidden ? 'Show amounts' : 'Hide amounts'}
                  onPress={() => {
                    setAmountsHidden(!hidden);
                    showToast(hidden ? 'Amounts showing' : 'Amounts hidden');
                  }}
                />
                <IconButton ios="bell" android="notifications" dot={unread > 0} label={unread ? `Notifications, ${unread} unread` : 'Notifications'} onPress={() => router.push('/notifications')} />
              </>
            )
          }
        />

        {empty ? (
          // M07 Home empty: the mascot is the one dark object, so no ink card.
          <EmptyState state="wave" title="Nothing on repeat yet" action={{ label: 'Scan texts', onPress: () => router.push('/new/rescan') }} secondary={{ label: 'Add manually', onPress: () => router.push('/new/brand') }} />
        ) : (
          <>
            <InkCard>
              <View style={{ gap: 4 }}>
                <Text variant="caption" color={c.heroSoft}>
                  {spending ? 'Spent this month' : 'This month'}
                </Text>
                <CountUp value={spending ? total(spentList) : monthTotal} color={c.heroInk} />
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {plans > 0 ? (
                  <Chip tone="hero" label={spending ? `${cedi(monthTotal)} on plans` : `${plans} ${plans === 1 ? 'plan' : 'plans'}`} onPress={() => router.navigate('/(tabs)/insights')} />
                ) : (
                  <Chip tone="hero" label={`${spentList.length} ${spentList.length === 1 ? 'payment' : 'payments'}`} onPress={() => router.push('/spend')} />
                )}
                {stillToCome > 0 ? <Chip tone="sun" label={`${cedi(stillToCome)} to come`} /> : plans > 0 ? <Chip tone="hero" label="All paid" /> : null}
              </View>
            </InkCard>

            <WeekStrip today={todayIso} subs={subscriptions} />

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <SafeTile />
              <SaveTile subs={subscriptions} today={todayIso} />
            </View>

            {pending.length > 0 && <ReviewRow count={pending.length} />}

            {plans > 0 && (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 4 }}>
                  <Text variant="section" accessibilityRole="header">
                    Coming up
                  </Text>
                  <Pressable onPress={() => router.push('/spend/category/subscriptions')} accessibilityRole="button" accessibilityLabel="History" hitSlop={14} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                    <Text variant="caption" soft style={{ fontFamily: fonts.body }}>
                      History
                    </Text>
                  </Pressable>
                </View>
                {upcoming.length > 0 && (
                  <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
                    {upcoming.slice(0, 6).map((s, i) => (
                      <Fragment key={s.id}>
                        {i > 0 && <View style={{ height: 1, backgroundColor: c.hairline, marginLeft: 78 }} />}
                        <SubRow sub={s} onPress={() => router.push(`/sub/${s.id}`)} />
                      </Fragment>
                    ))}
                  </View>
                )}
              </View>
            )}

            {latest.length > 0 && (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 4 }}>
                  <Text variant="section" accessibilityRole="header">
                    Latest payments
                  </Text>
                  <Pressable onPress={() => router.push('/spend')} accessibilityRole="button" accessibilityLabel="See all payments" hitSlop={14} style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}>
                    <Text variant="caption" soft style={{ fontFamily: fonts.body }}>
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
                      sub={`${categoryOf(e.category, categories).label} · ${e.date === todayIso ? 'Today' : new Date(e.date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}`}
                    />
                  ))}
                </View>
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

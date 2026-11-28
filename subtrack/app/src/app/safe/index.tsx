import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenHeader } from '@/components/header';
import { BrandIcon } from '@/components/brand-icon';
import { paidFrom, timeOf } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { Chip, InkCard, ProgressBar, Section } from '@/components/ink';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { useSafe } from '@/data/safe';
import { useBalances, useExpenses, useLeftOut } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { daysBetween, paydayLabel } from '@/domain/safe';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { layout, radius, space } from '@/theme/tokens';

const weekdayDate = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

/**
 * 34 Safe to spend (K30): the day's number on the ink card with how much of today's share is
 * gone, then how it's worked out (what's in each account from its latest text, the plans due
 * before payday, the share per day) and the payday and today's payments.
 */
export default function SafeToSpend() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const today = useToday();
  const expenses = useExpenses();
  const subs = useSubscriptions();
  const { safe, payday } = useSafe();
  const balances = useBalances();
  const leftOut = useLeftOut();
  useAmountsHidden();
  if (!safe || !payday) return <View style={{ flex: 1, backgroundColor: c.canvas }} />;
  const todays = expenses.filter((e) => e.date === today);
  const over = safe.left < 0;
  const days = `${safe.days} ${safe.days === 1 ? 'day' : 'days'}`;
  // When the balance was read: a time today, "Yesterday", a weekday this week, a date before that.
  const when = (at: string) => {
    const ago = daysBetween(at.slice(0, 10), today);
    return ago === 0 ? timeOf(at) : ago === 1 ? 'Yesterday' : ago < 7 ? new Date(at).toLocaleDateString('en-GB', { weekday: 'short' }) : weekdayDate(at.slice(0, 10));
  };
  const group = { backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous' as const, overflow: 'hidden' as const };

  const row = (key: string, lead: ReactNode, label: string, sub: string | undefined, value: string, first: boolean, onPress?: () => void, faded?: boolean) => (
    <Pressable
      key={key}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}${sub ? `, ${sub}` : ''}: ${value}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
      {lead}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" numberOfLines={1}>
          {label}
        </Text>
        {sub ? (
          <Text variant="caption" soft numberOfLines={1}>
            {sub}
          </Text>
        ) : null}
      </View>
      <Text variant="label" color={faded ? c.inkSoft : undefined}>
        {value}
      </Text>
      {onPress && <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />}
    </Pressable>
  );
  const glyph = (ios: string, android: string) => (
    <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios as never} android={android as never} size={20} color={c.ink} />
    </View>
  );
  const dueTotal = safe.due.reduce((n, d) => n + d.amount, 0);

  return (
    <ScrollView style={{ backgroundColor: c.canvas }} contentContainerStyle={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 4, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 32, gap: space.section }}>
      <ScreenHeader onBack={() => goBack()} />

      <InkCard>
        <View style={{ gap: 4 }}>
          <Text variant="caption" color={c.heroSoft} accessibilityRole="header">
            {over ? 'Over today’s share by' : 'Safe to spend today'}
          </Text>
          <Text variant="display" color={over ? c.heroDanger : c.heroInk} selectable>
            {cedi(Math.abs(safe.left))}
          </Text>
        </View>
        <ProgressBar value={safe.perDay > 0 ? safe.spentToday / safe.perDay : 1} color={over ? c.heroDanger : undefined} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text variant="caption" color={c.heroSoft} style={{ flexShrink: 1 }}>
            {cedi(safe.spentToday)} of {cedi(safe.perDay)} spent
          </Text>
          <Chip label={`${days} to payday`} tone="hero" />
        </View>
      </InkCard>

      {/* M30: every account, counted ones first; one you left out stays, faded, not in the total. Each opens M30a. */}
      <Section title="In your accounts" right={cedi(safe.balance)}>
        <View style={group}>
          {[...balances.filter((b) => !leftOut.includes(b.source)), ...balances.filter((b) => leftOut.includes(b.source))].map((b, i) => {
            const out = leftOut.includes(b.source);
            return row(
              b.source,
              <View style={{ opacity: out ? 0.5 : 1 }}>
                <BrandIcon slug={b.source} label={paidFrom(b.source)} size={36} />
              </View>,
              paidFrom(b.source),
              out ? 'Left out' : `${b.manual ? 'Set by you · ' : ''}${when(b.at)}`,
              cedi(b.amount),
              i === 0,
              () => router.push({ pathname: '/safe/account', params: { source: b.source } }),
              out,
            );
          })}
        </View>
      </Section>

      <Section title="Due before payday" right={safe.due.length ? cedi(dueTotal) : undefined}>
        <View style={group}>
          {safe.due.length
            ? safe.due.map((d, i) => {
                const plan = subs.find((s) => s.id === d.id);
                return row(`${d.id}-${d.date}`, <BrandIcon slug={plan?.brand ?? d.name} label={d.name} size={36} />, d.name, weekdayDate(d.date), cedi(d.amount), i === 0);
              })
            : row('none', null, 'Nothing due', undefined, '', true)}
        </View>
        {/* How the day's share is worked out, kept as one quiet line. */}
        <Text variant="caption" soft style={{ paddingHorizontal: 4 }}>
          {cedi(Math.max(0, safe.pool))} ÷ {days} = {cedi(safe.perDay)} a day
        </Text>
      </Section>

      <View style={group}>
        {row('payday', glyph('calendar', 'event'), 'Payday', undefined, `${paydayLabel(payday)} · ${weekdayDate(safe.payday)}`, true, () => router.push('/safe/payday'))}
        {row(
          'today',
          glyph('doc.text', 'receipt_long'),
          'Today’s payments',
          undefined,
          todays.length ? `${todays.length} · ${cedi(safe.spentToday)}` : 'None yet',
          false,
          todays.length ? () => router.push({ pathname: '/spend/day', params: { date: today } }) : undefined,
        )}
      </View>
    </ScrollView>
  );
}

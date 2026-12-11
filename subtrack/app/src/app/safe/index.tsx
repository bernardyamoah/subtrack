import { router } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';

import { ARow, ATile } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { CountUp } from '@/components/count-up';
import { paidFrom, timeOf } from '@/components/expense-row';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { useSafe } from '@/data/safe';
import { useBalances, useExpenses, useLeftOut } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { daysBetween, paydayLabel } from '@/domain/safe';
import { weekdayDate } from '@/domain/today';
import { Band, BandIcon, BandPage, DayGroup, Heading } from '@/screens/band';
import { figure, group } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';
import { palette, radius, space } from '@/theme/tokens';

// The band is dark in both modes, so "over" takes the dark palette's danger.
const OVER = palette.dark.aDanger;
// More days than this to payday and the strip stops drawing one square each.
const SQUARES = 31;

/**
 * 34 Safe to spend (A05): the day's number on the band over a square per day to payday (today's fills as it's
 * spent), then how it's worked out: what's in each account from its latest text, the plans due before payday, the
 * share per day; then the payday and today's payments.
 */
export default function SafeToSpend() {
  'use no memo';
  const { c } = useTheme();
  const today = useToday();
  const expenses = useExpenses();
  const subs = useSubscriptions();
  const { safe, payday } = useSafe();
  const balances = useBalances();
  const leftOut = useLeftOut();
  useAmountsHidden();
  if (!safe || !payday) return <View style={{ flex: 1, backgroundColor: c.aCanvas }} />;
  const todays = expenses.filter((e) => e.date === today);
  const over = safe.left < 0;
  const days = `${safe.days} ${safe.days === 1 ? 'day' : 'days'}`;
  // When the balance was read: a time today, "Yesterday", a weekday this week, a date before that.
  const when = (at: string) => {
    const ago = daysBetween(at.slice(0, 10), today);
    return ago === 0 ? timeOf(at) : ago === 1 ? 'Yesterday' : ago < 7 ? new Date(at).toLocaleDateString('en-GB', { weekday: 'short' }) : weekdayDate(at.slice(0, 10));
  };
  const dueTotal = safe.due.reduce((n, d) => n + d.amount, 0);
  const dueDays = [...new Set(safe.due.map((d) => d.date))];
  const used = safe.perDay > 0 ? Math.min(1, safe.spentToday / safe.perDay) : 1;
  const accounts = [...balances.filter((b) => !leftOut.includes(b.source)), ...balances.filter((b) => leftOut.includes(b.source))];

  const band = (
    <Band actions={<BandIcon ios="pencil" android="edit" label="Change payday" onPress={() => router.push('/safe/payday')} />}>
      <View style={{ gap: 4 }}>
        <Text variant="bodyRegular" color={c.aBandText2} accessibilityRole="header" style={{ fontSize: 14, lineHeight: 18 }}>
          {over ? 'Over today’s share by' : 'Safe to spend today'}
        </Text>
        <CountUp value={Math.abs(safe.left)} color={over ? OVER : c.aBandText} style={figure(cedi(Math.abs(safe.left)))} />
      </View>
      <View style={{ gap: 10 }}>
        {/* A square per day to payday; today's fills violet as its share goes. */}
        <View accessible accessibilityRole="progressbar" accessibilityLabel={`${cedi(safe.spentToday)} of ${cedi(safe.perDay)} spent today, ${days} to payday`} style={{ flexDirection: 'row', gap: 4, height: 18 }}>
          {Array.from({ length: Math.max(1, Math.min(SQUARES, safe.days)) }, (_, i) => new Date(Date.parse(today) + i * 86_400_000).toISOString().slice(0, 10)).map((day, i) => (
            <View key={day} style={{ flex: 1, maxWidth: i === 0 ? 28 : undefined, borderRadius: 4, backgroundColor: c.aBandFill, overflow: 'hidden' }}>
              {i === 0 && <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: `${Math.round(used * 100)}%`, backgroundColor: over ? OVER : c.aViolet }} />}
            </View>
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <Text variant="caption" color={c.aBandText2} style={{ flexShrink: 1, fontSize: 12, lineHeight: 16 }}>
            Today · {cedi(safe.spentToday)} of {cedi(safe.perDay)} spent
          </Text>
          <Text variant="caption" color={c.aBandText2} style={{ fontSize: 12, lineHeight: 16 }}>
            Payday {weekdayDate(safe.payday).replace(/^\w+ /, '')}
          </Text>
        </View>
      </View>
    </Band>
  );

  return (
    <BandPage band={band} gap={28}>
      {/* Every account, counted ones first; one you left out stays, faded, not in the total. Each opens its sheet. */}
      <View style={{ gap: 12 }}>
        <Heading title="In your accounts" right={cedi(safe.balance)} />
        <FlatList
          horizontal
          data={accounts}
          keyExtractor={(b) => b.source}
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -space.gutter, flexGrow: 0 }}
          contentContainerStyle={{ gap: 10, paddingHorizontal: space.gutter }}
          renderItem={({ item: b }) => {
            const out = leftOut.includes(b.source);
            const sub = out ? 'Left out' : `${b.manual ? 'Set by you · ' : ''}${when(b.at)}`;
            return (
              <Pressable
                onPress={() => router.push({ pathname: '/safe/account', params: { source: b.source } })}
                accessibilityRole="button"
                accessibilityLabel={`${paidFrom(b.source)}, ${sub}: ${cedi(b.amount)}`}
                style={({ pressed }) => ({ width: 150, padding: 16, gap: 12, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.aSurface, opacity: pressed ? 0.7 : out ? 0.5 : 1 })}>
                <BrandIcon slug={b.source} label={paidFrom(b.source)} size={36} />
                <View style={{ gap: 2 }}>
                  <Text variant="body" color={c.aText} numberOfLines={1} style={{ fontSize: 17, lineHeight: 22, letterSpacing: -0.3 }}>
                    {cedi(b.amount)}
                  </Text>
                  <Text variant="caption" color={c.aText2} numberOfLines={1}>
                    {paidFrom(b.source)}
                  </Text>
                  <Text variant="caption" color={c.aText3} numberOfLines={1} style={{ fontSize: 12, lineHeight: 16 }}>
                    {sub}
                  </Text>
                </View>
              </Pressable>
            );
          }}
        />
      </View>

      <View style={{ gap: 12 }}>
        <Heading title="Due before payday" right={safe.due.length ? cedi(dueTotal) : undefined} />
        {safe.due.length ? (
          dueDays.map((date) => (
            <DayGroup key={date} date={date} a11y={weekdayDate(date)}>
              {safe.due
                .filter((d) => d.date === date)
                .map((d, i) => {
                  const plan = subs.find((s) => s.id === d.id);
                  return (
                    <View key={`${d.id}-${d.date}`} accessible accessibilityLabel={`${d.name}, ${paidFrom(d.source)}: ${cedi(d.amount)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingHorizontal: 16, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline }}>
                      <BrandIcon slug={plan?.brand ?? d.name} label={d.name} size={44} />
                      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text variant="body" color={c.aText} numberOfLines={1}>
                            {d.name}
                          </Text>
                          <Text variant="caption" color={c.aText2} numberOfLines={1}>
                            {plan?.sourceLabel ?? paidFrom(d.source)}
                          </Text>
                        </View>
                        <Text variant="body" color={c.aText}>
                          {cedi(d.amount)}
                        </Text>
                      </View>
                    </View>
                  );
                })}
            </DayGroup>
          ))
        ) : (
          <View style={[group(c), { paddingHorizontal: 16 }]}>
            <ARow first label="Nothing due" />
          </View>
        )}
        {/* How the day's share is worked out, kept as one quiet line. */}
        <Text variant="caption" color={c.aText3} style={{ paddingHorizontal: 4 }}>
          {cedi(Math.max(0, safe.pool))} ÷ {days} = {cedi(safe.perDay)} a day
        </Text>
      </View>

      <View style={[group(c), { paddingHorizontal: 16 }]}>
        <ARow first lead={<ATile ios="calendar" android="event" />} label="Payday" value={`${paydayLabel(payday)} · ${weekdayDate(safe.payday)}`} onPress={() => router.push('/safe/payday')} />
        <ARow
          lead={<ATile ios="doc.text" android="receipt_long" />}
          label="Today’s payments"
          value={todays.length ? `${todays.length} · ${cedi(safe.spentToday)}` : 'None yet'}
          onPress={todays.length ? () => router.push({ pathname: '/spend/day', params: { date: today } }) : undefined}
        />
      </View>
    </BandPage>
  );
}

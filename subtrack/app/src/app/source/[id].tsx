/**
 * Where this came from (sheet): the payment's figure and the text or receipt email it was read out of,
 * found again on the phone (the message itself is never stored). "This is wrong" opens the payment
 * to fix it, or the plan's details when opened from a plan (`subId`).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { logoFor } from '@/components/expense-row';
import { MessageText } from '@/components/message-text';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { useAmountsHidden, useAmountsKey } from '@/data/privacy';
import { timeOf, useSource, useSpending, type Expense } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { cedi, homeCurrency, original } from '@/domain/money';
import type { Source as SourceT } from '@/domain/sources';
import { weekdayDate } from '@/domain/today';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

/** A plain value line (no card): the fallback and the conversion. */
function Plain({ children }: { children: string }) {
  const { c } = useTheme();
  return (
    <Text variant="body" color={c.aText2} style={{ fontFamily: fonts.regular }}>
      {children}
    </Text>
  );
}

/** The logo and "{amount} · {name}". */
function Heading({ e, logo }: { e: Expense; logo?: string }) {
  'use no memo';
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {logo && <BrandIcon slug={logo} label={e.name} size={44} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text accessibilityRole="header" color={c.aText} numberOfLines={2} style={{ fontFamily: fonts.body, fontSize: 18, lineHeight: 24 }}>
          {cedi(e.amount)} · {e.name}
        </Text>
        <Text variant="caption" color={c.aText3}>
          Where this amount came from
        </Text>
      </View>
    </View>
  );
}

/** The text as a message bubble, or the receipt as a bordered card. */
function Message({ source }: { source: SourceT }) {
  const { c } = useTheme();
  const when = `${weekdayDate(source.at.slice(0, 10))}, ${timeOf(source.at)}`;
  const small = { fontSize: 12, lineHeight: 16 };
  if (source.kind === 'sms')
    return (
      <View style={{ alignSelf: 'flex-start', maxWidth: '100%', padding: 14, gap: 6, backgroundColor: c.aFill, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderBottomRightRadius: 18, borderBottomLeftRadius: 6 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Text color={c.aText2} style={{ fontFamily: fonts.body, ...small }}>
            {source.sender}
          </Text>
          <Text color={c.aText3} style={{ fontFamily: fonts.regular, ...small }}>
            {when}
          </Text>
        </View>
        <MessageText color={c.aText} style={{ fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 }}>
          {source.text}
        </MessageText>
      </View>
    );
  return (
    <View style={{ padding: 16, gap: 6, borderRadius: 18, borderWidth: 1, borderColor: c.aHairline }}>
      <Text color={c.aText2} numberOfLines={1} style={{ fontFamily: fonts.body, ...small }}>
        {source.sender} · Gmail receipt
      </Text>
      <Text color={c.aText3} style={{ fontFamily: fonts.regular, ...small }}>
        {when}
      </Text>
      {source.subject && (
        <MessageText color={c.aText} style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 20, marginTop: 4 }}>
          {source.subject}
        </MessageText>
      )}
      <MessageText color={c.aText2} numberOfLines={8} style={{ fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 }}>
        {source.text}
      </MessageText>
    </View>
  );
}

/** "$7.99 at GH₵ 15.20 = GH₵ 121": the charge in its own currency. original() always shows the figure, so it's masked here while amounts are hidden. */
function conversion(e: Expense, hidden: boolean) {
  const paid = e.fx ?? (e.usd !== undefined ? { amount: e.usd, currency: 'USD' } : undefined);
  if (!paid) return undefined;
  if (hidden) return `•••• = ${cedi(e.amount)}`;
  return `${original(paid.amount, paid.currency as never)} at ${original(Math.round((e.amount / paid.amount) * 100) / 100, homeCurrency())} = ${cedi(e.amount)}`;
}

function Source({ id, subId, from }: { id: string; subId?: string; from?: string }) {
  'use no memo';
  const { close } = useSheet();
  const hidden = useAmountsHidden();
  const amounts = useAmountsKey();
  const e = useSpending((s) => s.expenses.find((x) => x.id === id));
  const plan = useSubscriptions().find((s) => s.id === (subId ?? e?.subId));
  const source = useSource(e);
  const converted = e && conversion(e, hidden);
  const wrong = () => {
    if (subId) close(() => router.replace({ pathname: '/new/details', params: { subId } }));
    // Opened from the payment itself: closing goes back to it.
    else if (from === 'spend') close();
    else close(() => router.replace(`/spend/${id}`));
  };

  return (
    <View key={amounts} style={{ gap: 20 }}>
      {e && <Heading e={e} logo={logoFor(e, plan?.brand)} />}
      {source ? <Message source={source} /> : <Plain>{e?.origin === 'manual' ? 'Logged by hand' : 'Not on this phone any more'}</Plain>}
      {converted && <Plain>{converted}</Plain>}
      <Button tone="aFill" label="This is wrong" onPress={wrong} />
    </View>
  );
}

export default function SourceSheet() {
  const { id, subId, from } = useLocalSearchParams<{ id: string; subId?: string; from?: string }>();
  return (
    <Sheet>
      <Source id={id} subId={subId} from={from} />
    </Sheet>
  );
}

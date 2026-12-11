import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { ARow, ATile } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { CategoryPicker } from '@/components/category-picker';
import { DateDrawer } from '@/components/date-drawer';
import { logoFor, paidFrom, timeOf } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { Menu } from '@/components/menu';
import { MessageText } from '@/components/message-text';
import { SourcePicker } from '@/components/source-picker';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { categoryOf, fileExpense, forgetRule, markNotRefunded, markTwiceOk, removeExpense, restoreSpending, snapshot, timesOf, updateExpense, useCategories, useChargeGroups, useSource, useSpending } from '@/data/spending';
import { useAmountsHidden } from '@/data/privacy';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi, homeCurrency, original } from '@/domain/money';
import { isGateway, SUBSCRIPTIONS, TO_SORT } from '@/domain/spending';
import { weekdayDate } from '@/domain/today';
import { goBack } from '@/navigation/go-back';
import { Band, BandIcon, BandPage } from '@/screens/band';
import { figure, group } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

const DAY = 86_400_000;

/**
 * 33 Payment detail (E03): the band holds the payment (what, when, how much; the figure opens where the amount came
 * from). Below: where it's filed, what paid, a note, the text it came from when that's still on the phone, "always
 * file here"; remove sits in the band's menu. A refunded charge is crossed out with when it came back and "Not
 * refunded" (E04); a charge made twice minutes apart says so on the band and offers "Both mine" (E05).
 */
export default function PaymentDetail() {
  'use no memo';
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const { c } = useTheme();
  const e = useSpending((s) => s.expenses.find((x) => x.id === id));
  const rules = useSpending((s) => s.rules);
  const categories = useCategories();
  const subs = useSubscriptions();
  const [picking, setPicking] = useState<'category' | 'source' | 'date' | null>(null);
  const [more, setMore] = useState(false);
  const [note, setNote] = useState(e?.note ?? '');
  const groups = useChargeGroups();
  const hidden = useAmountsHidden();

  // The message it came from, if it's still in the inbox we read (the text is never stored).
  const message = useSource(e);

  if (!e) return <View style={{ flex: 1, backgroundColor: c.aCanvas }} />;
  const cat = categoryOf(e.category, categories);
  const plan = e.subId ? subs.find((s) => s.id === e.subId) : undefined;
  const logo = logoFor(e, plan?.brand);
  const manual = e.origin === 'manual';
  // Not for gateways (Paystack, Blupay…): one name, many different shops.
  const canRule = !!e.merchant && !isGateway(e.merchant) && e.category !== SUBSCRIPTIONS && e.category !== TO_SORT;
  const always = !!e.merchant && rules[e.merchant] === e.category;
  const when = [e.date === today ? 'Today' : weekdayDate(e.date), e.at ? timeOf(e.at) : null, manual ? 'logged by hand' : null].filter(Boolean).join(', ');

  // Refunded (K50r): the figure is crossed out with when it came back; the day only when it isn't the charge's day.
  const refundedOn = e.refundedAt ? (e.refundedAt.slice(0, 10) === e.date ? timeOf(e.refundedAt) : weekdayDate(e.refundedAt.slice(0, 10)).replace(/^\w+ /, '')) : undefined;
  // Charged twice (K50t): the same amount at the same place minutes apart. Its other charges, oldest first.
  const twins = !e.refunded ? groups.get(e.id) : undefined;
  const others = twins?.filter((x) => x.id !== e.id) ?? [];
  const times = timesOf(others);

  const notRefunded = () => {
    const before = snapshot();
    markNotRefunded(e.id);
    showToast('Counted again', { undo: () => restoreSpending(before) });
  };
  const allMine = () => {
    const before = snapshot();
    markTwiceOk(e.id);
    showToast('Kept both', { undo: () => restoreSpending(before) });
  };

  const remove = () => {
    const before = snapshot();
    removeExpense(e.id);
    goBack();
    showToast(manual ? 'Payment deleted' : 'Removed from your spending', { tone: 'deleted', undo: () => restoreSpending(before) });
  };

  const note$ = () => updateExpense(e.id, { note: note.trim() || undefined });
  const on = { color: c.aBandText2, fontSize: 13, lineHeight: 18 } as const;
  const shown = `${e.usd || e.fx ? '≈ ' : ''}${cedi(e.amount)}`;

  const band = (
    <Band actions={<BandIcon ios="ellipsis" android="more_horiz" label="More" onPress={() => setMore(true)} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        {logo ? (
          <BrandIcon slug={logo} label={e.name} size={44} />
        ) : (
          <View style={{ width: 44, height: 44, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.aBandFill, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios={cat.ios as never} android={cat.android as never} size={22} color={c.aBandText} />
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" color={c.aBandText} numberOfLines={2} accessibilityRole="header" style={{ fontSize: 17, lineHeight: 22 }}>
            {e.name}
          </Text>
          <Text variant="caption" color={c.aBandText2}>
            {when}
          </Text>
        </View>
      </View>
      <Pressable onPress={() => router.push({ pathname: '/source/[id]', params: { id: e.id, from: 'spend' } })} accessibilityRole="button" accessibilityLabel={`${cedi(e.amount)}. Where this amount came from`} style={{ gap: 4 }}>
        <Text color={e.refunded ? c.aBandText2 : c.aBandText} numberOfLines={1} style={[figure(shown, 52), e.refunded ? { textDecorationLine: 'line-through' } : null]}>
          {shown}
        </Text>
        {e.usd || e.fx ? (
          <Text variant="caption" style={on}>
            {(() => {
              const paid = e.fx ?? { amount: e.usd!, currency: 'USD' };
              // original() always shows the figure, so it's masked here while amounts are hidden.
              if (hidden) return '••••';
              return `${original(paid.amount, paid.currency)} at ${original(Math.round((e.amount / paid.amount) * 100) / 100, homeCurrency())} each`;
            })()}
          </Text>
        ) : null}
      </Pressable>
      {e.refunded && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.aBandFill }}>
          <Icon ios="arrow.uturn.backward" android="undo" size={16} color={c.aSuccess} />
          <Text variant="body" color={c.aSuccess} style={{ fontSize: 14, lineHeight: 18 }}>
            {refundedOn ? `Refunded ${refundedOn}` : 'Refunded'}
          </Text>
        </View>
      )}
      {others.length > 0 && (
        <Pressable
          onPress={() => router.push(`/twice/${twins!.at(-1)!.id}`)}
          accessibilityRole="button"
          accessibilityLabel={`${others.length === 1 ? 'Charged twice' : `Charged ${others.length + 1} times`}. Same amount at ${times}. See the charges`}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.aBandFill, opacity: pressed ? 0.7 : 1 })}>
          <Icon ios="doc.on.doc" android="content_copy" size={16} color={c.aViolet} />
          <Text variant="body" color={c.aViolet} numberOfLines={2} style={{ flex: 1, fontSize: 14, lineHeight: 18 }}>
            {others.length === 1 ? 'Charged twice?' : `Charged ${others.length + 1} times?`} Same amount at {times}
          </Text>
          <Icon ios="chevron.right" android="chevron_right" size={16} color={c.aBandText2} />
        </Pressable>
      )}
    </Band>
  );

  return (
    <BandPage band={band} gap={16}>
      <View style={[group(c), { paddingHorizontal: 16 }]}>
        <ARow first lead={<ATile ios="tag" android="sell" />} label="Category" value={cat.label} onPress={e.category === SUBSCRIPTIONS ? undefined : () => setPicking('category')} />
        <ARow lead={<ATile ios="creditcard" android="credit_card" />} label="Paid from" value={paidFrom(e.source)} onPress={manual ? () => setPicking('source') : undefined} />
        {manual && <ARow lead={<ATile ios="calendar" android="calendar_today" />} label="Date" value={weekdayDate(e.date)} onPress={() => setPicking('date')} />}
        {e.refunded && <ARow lead={<ATile ios="sum" android="functions" />} label="Counts in totals" value="No" />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, borderTopWidth: 1, borderTopColor: c.aHairline }}>
          <ATile ios="pencil" android="edit" />
          <TextInput
            value={note}
            onChangeText={setNote}
            onEndEditing={note$}
            onBlur={note$}
            placeholder="Add a note"
            placeholderTextColor={c.aText3}
            cursorColor={c.aViolet}
            selectionColor={c.aViolet}
            maxLength={60}
            enterKeyHint="done"
            accessibilityLabel="Note"
            style={{ flex: 1, paddingVertical: 12, fontFamily: fonts.body, fontSize: 15, color: c.aText }}
          />
        </View>
      </View>

      {message && (
        <View style={[group(c), { padding: 16, gap: 6 }]}>
          <Text variant="caption" color={c.aText3} style={{ fontSize: 12, lineHeight: 16 }}>
            {message.sender} · {weekdayDate(message.at.slice(0, 10))}
          </Text>
          {message.subject && (
            <MessageText variant="caption" color={c.aText}>
              {message.subject}
            </MessageText>
          )}
          <MessageText variant="bodyRegular" color={c.aText2} style={{ fontSize: 14, lineHeight: 20 }} numberOfLines={message.kind === 'email' ? 6 : undefined}>
            {message.text}
          </MessageText>
        </View>
      )}

      {(plan || canRule) && (
        <View style={[group(c), { paddingHorizontal: 16 }]}>
          {plan && <ARow first label={`A charge for your ${plan.name} plan`} onPress={() => router.push(`/sub/${plan.id}`)} />}
          {canRule && (
            <ARow
              first={!plan}
              label={`Always file ${e.name} under ${cat.label}`}
              right={<Toggle aave value={always} label={`Always file ${e.name} under ${cat.label}`} onChange={(v) => (v ? fileExpense(e.id, e.category, true) : forgetRule(e.merchant!))} />}
            />
          )}
        </View>
      )}

      {e.refunded && <Button label="Not refunded" tone="aFill" onPress={notRefunded} />}
      {others.length > 0 && <Button label={others.length === 1 ? 'Both mine' : 'All mine'} tone="aFill" onPress={allMine} />}

      <Menu open={more} onClose={() => setMore(false)} items={[{ label: manual ? 'Delete payment' : 'Remove from spending', ios: 'trash', android: 'delete', destructive: true, onPress: remove }]} />
      <CategoryPicker
        open={picking === 'category'}
        value={e.category}
        onPick={(k) => {
          fileExpense(e.id, k, always);
          // A hand-logged payment is named after its category, so the name follows it.
          if (manual && e.name === cat.label) updateExpense(e.id, { name: categoryOf(k, categories).label });
        }}
        onClose={() => setPicking(null)}
      />
      <SourcePicker open={picking === 'source'} value={e.source} onPick={(s) => updateExpense(e.id, { source: s })} onClose={() => setPicking(null)} />
      <DateDrawer open={picking === 'date'} title="When" value={e.date} min={new Date(Date.parse(today) - 365 * DAY).toISOString().slice(0, 10)} max={today} onPick={(d) => updateExpense(e.id, { date: d })} onClose={() => setPicking(null)} />
    </BandPage>
  );
}

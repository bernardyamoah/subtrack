import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, Share, TextInput, View } from 'react-native';

import { ARoundButton, ARow, ATile } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { CategoryPicker } from '@/components/category-picker';
import { DateDrawer } from '@/components/date-drawer';
import { logoFor, paidFrom, timeOf } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Menu } from '@/components/menu';
import { MessageText } from '@/components/message-text';
import { ChoiceRows } from '@/components/filter-button';
import { Sheet, useSheet } from '@/components/sheet';
import { SourcePicker } from '@/components/source-picker';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { categoryOf, fileExpense, forgetRule, markNotRefunded, markTwiceOk, refundMessage, removeExpense, restoreSpending, snapshot, timesOf, updateExpense, useCategories, useChargeGroups, useSource, useSpending } from '@/data/spending';
import { useAmountsHidden } from '@/data/privacy';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi, homeCurrency, original, parseTyped, shownAs } from '@/domain/money';
import { isGateway, SUBSCRIPTIONS, TO_SORT } from '@/domain/spending';
import { weekdayDate } from '@/domain/today';
import { goBack } from '@/navigation/go-back';
import { Band, BandIcon, BandPage, Pill } from '@/screens/band';
import { figure, group } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

const DAY = 86_400_000;
const round = (n: number) => Math.round(n * 100) / 100;
type SplitBy = 'Split with' | 'My share';

/**
 * 33 Payment detail (E03): the band holds the payment (what, when, how much; the figure opens where the amount came
 * from). Below: where it's filed, what paid, a note, the text it came from when that's still on the phone, "always
 * file here"; remove sits in the band's menu. A refunded charge is crossed out with when it came back and "Not
 * refunded" (E04); a charge made twice minutes apart says so on the band, shows each charge as a tile and offers
 * "It's fine" or "Ask for a refund" (E05). Otherwise "Split" (your share is what every total counts) and "Not mine"
 * (removed from spending, with Undo).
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
  const [picking, setPicking] = useState<'category' | 'source' | 'date' | 'split' | null>(null);
  const [more, setMore] = useState(false);
  const [note, setNote] = useState(e?.note ?? '');
  const groups = useChargeGroups();
  const hidden = useAmountsHidden();

  // The message it came from, if it's still in the inbox we read (the text is never stored).
  const message = useSource(e);
  // The payment's fee and E-levy, kept as its own entry under Fees (see expensesFrom).
  const fee = useSpending((s) => s.expenses.find((x) => x.id === `${id}-fee`));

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
    showToast(others.length === 1 ? 'Kept both' : 'Kept all', { undo: () => restoreSpending(before) });
  };
  const askRefund = () => void Share.share({ message: refundMessage(twins!, paidFrom(e.source)) });
  const split = (share: number | undefined) => {
    const before = snapshot();
    updateExpense(e.id, { share });
    showToast(share === undefined ? 'Split undone' : 'Split', { undo: () => restoreSpending(before) });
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
      {e.share !== undefined && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.aBandFill }}>
          <Icon ios="person.2" android="group" size={16} color={c.aViolet} />
          <Text variant="body" color={c.aViolet} numberOfLines={2} style={{ flex: 1, fontSize: 14, lineHeight: 18 }}>
            Split · your share {cedi(e.share)} of {cedi(e.amount)}
          </Text>
        </View>
      )}
      {others.length > 0 && (
        <PressCard
          onPress={() => router.push(`/twice/${twins!.at(-1)!.id}`)}
          accessibilityLabel={`${others.length === 1 ? 'Charged twice' : `Charged ${others.length + 1} times`}. Same amount at ${times}. See the charges`}
          fill={c.aBandFill}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: radius.tile }}>
          <Icon ios="doc.on.doc" android="content_copy" size={16} color={c.aViolet} />
          <Text variant="body" color={c.aViolet} numberOfLines={2} style={{ flex: 1, fontSize: 14, lineHeight: 18 }}>
            {others.length === 1 ? 'Charged twice?' : `Charged ${others.length + 1} times?`} Same amount at {times}
          </Text>
          <Icon ios="chevron.right" android="chevron_right" size={16} color={c.aBandText2} />
        </PressCard>
      )}
    </Band>
  );

  // Charged twice: each charge as a tile, this one marked; the choice is pinned at the bottom.
  const twice = others.length > 0;
  const footer = twice ? (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      <View style={{ flex: 1 }}>
        <Pill label="It's fine" fill={c.aCanvas} outline={c.aBorder} text={c.aText} onPress={allMine} />
      </View>
      <View style={{ flex: 1 }}>
        <Pill label="Ask for a refund" fill={c.aInk} text={c.aOnInk} onPress={askRefund} />
      </View>
    </View>
  ) : undefined;

  return (
    <BandPage band={band} gap={16} footer={footer}>
      {twice && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {twins!.map((x) => {
            const me = x.id === e.id;
            const at = x.at ? timeOf(x.at) : weekdayDate(x.date);
            return (
              <View
                key={x.id}
                accessible
                accessibilityLabel={`${me ? 'This charge' : 'Other charge'}: ${at}, ${cedi(x.amount)}, ${paidFrom(x.source)}`}
                style={{ flex: 1, gap: 4, padding: 14, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: me ? c.aVioletSoft : c.aSurface, borderWidth: 1.5, borderColor: me ? c.aViolet : 'transparent' }}>
                <Text variant="caption" color={c.aText2} style={{ fontSize: 12, lineHeight: 16 }}>
                  {at}
                </Text>
                <Text variant="body" color={c.aText} numberOfLines={1} style={{ fontSize: 22, lineHeight: 28, letterSpacing: -0.5 }}>
                  {cedi(x.amount)}
                </Text>
                <Text variant="caption" color={c.aText2} numberOfLines={1} style={{ fontSize: 12, lineHeight: 16 }}>
                  {paidFrom(x.source)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
      <View style={[group(c), { paddingHorizontal: 16 }]}>
        <ARow first lead={<ATile ios="tag" android="sell" />} label="Category" value={cat.label} onPress={e.category === SUBSCRIPTIONS ? undefined : () => setPicking('category')} />
        <ARow lead={<ATile ios="creditcard" android="credit_card" />} label="Paid from" value={paidFrom(e.source)} onPress={manual ? () => setPicking('source') : undefined} />
        {fee && <ARow lead={<ATile ios="percent" android="percent" />} label="Fee and E-levy" value={cedi(fee.amount)} />}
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
      {!twice && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}>
            <Pill label={e.share === undefined ? 'Split' : 'Undo split'} fill={c.aCanvas} outline={c.aBorder} text={c.aText} onPress={() => (e.share === undefined ? setPicking('split') : split(undefined))} />
          </View>
          {!manual && (
            <View style={{ flex: 1 }}>
              <Pill label="Not mine" fill={c.aCanvas} outline={c.aBorder} text={c.aText} onPress={remove} />
            </View>
          )}
        </View>
      )}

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
      <SplitSheet open={picking === 'split'} amount={e.amount} onSave={split} onClose={() => setPicking(null)} />
      <SourcePicker open={picking === 'source'} value={e.source} onPick={(s) => updateExpense(e.id, { source: s })} onClose={() => setPicking(null)} />
      <DateDrawer open={picking === 'date'} title="When" value={e.date} min={new Date(Date.parse(today) - 365 * DAY).toISOString().slice(0, 10)} max={today} onPick={(d) => updateExpense(e.id, { date: d })} onClose={() => setPicking(null)} />
    </BandPage>
  );
}

/** The Split sheet's Save: slides the sheet away, then saves your share. */
function SaveShare({ share, ok, onSave, onClose }: { share: number; ok: boolean; onSave: (share: number) => void; onClose: () => void }) {
  const { close } = useSheet();
  return (
    <Button
      tone="aInk"
      label="Save"
      disabled={!ok}
      onPress={() =>
        ok &&
        close(() => {
          onClose();
          onSave(share);
        })
      }
    />
  );
}

/**
 * Split a payment: with 2 to 10 people (an even share), or the part that was yours typed in, in the currency amounts
 * are shown in. Your share is kept in the home currency and is what every total counts.
 */
function SplitSheet({ open, amount, onSave, onClose }: { open: boolean; amount: number; onSave: (share: number) => void; onClose: () => void }) {
  'use no memo'; // cedi() and shownAs() read the hide-amounts flag and the shown currency at call time
  const { c } = useTheme();
  const [by, setBy] = useState<SplitBy>('Split with');
  const [people, setPeople] = useState(2);
  const [typed, setTyped] = useState('');
  const as = shownAs();
  const share = round(by === 'Split with' ? amount / people : parseTyped(typed) / as.factor);
  const ok = Number.isFinite(share) && share > 0 && share < amount;
  const big = { fontFamily: fonts.body, fontSize: 36, lineHeight: 44, letterSpacing: -1.5, color: c.aText } as const;
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {open && (
        <Sheet title="Split" onDismiss={onClose} footer={<SaveShare share={share} ok={ok} onSave={onSave} onClose={onClose} />}>
          <ChoiceRows
            options={[
              { id: 'Split with', label: 'Split with' },
              { id: 'My share', label: 'My share' },
            ]}
            value={by}
            onChange={(v) => setBy(v as SplitBy)}
          />
          {by === 'Split with' ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <ARoundButton ios="minus" android="remove" label="Fewer people" onPress={() => setPeople((n) => Math.max(2, n - 1))} />
              <Text accessibilityLiveRegion="polite" style={big}>
                {people} people
              </Text>
              <ARoundButton ios="plus" android="add" label="More people" onPress={() => setPeople((n) => Math.min(10, n + 1))} />
            </View>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              {as.prefix ? <Text style={big}>{as.prefix.trim()}</Text> : null}
              <TextInput
                value={typed}
                onChangeText={(t) => setTyped(t.replace(/[^\d.,]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={c.aText3}
                selectionColor={c.aViolet}
                cursorColor={c.aViolet}
                accessibilityLabel="My share"
                autoFocus
                style={[big, { minWidth: 80, maxWidth: '70%', fontVariant: ['tabular-nums'], paddingVertical: 0 }]}
              />
              {as.suffix ? <Text style={big}>{as.suffix.trim()}</Text> : null}
            </View>
          )}
          <Text variant="body" color={c.aText2} style={{ textAlign: 'center' }}>
            {ok ? `Your share ${cedi(share)} of ${cedi(amount)}` : `Less than ${cedi(amount)}`}
          </Text>
        </Sheet>
      )}
    </Modal>
  );
}

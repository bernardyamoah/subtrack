import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { CategoryPicker } from '@/components/category-picker';
import { DateDrawer } from '@/components/date-drawer';
import { logoFor, paidFrom, timeOf } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { InkCard } from '@/components/ink';
import { PressCard } from '@/components/press-card';
import { SourcePicker } from '@/components/source-picker';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { inbox } from '@/data/sms-inbox';
import { categoryOf, fileExpense, forgetRule, markNotRefunded, markTwiceOk, removeExpense, restoreSpending, snapshot, timesOf, updateExpense, useCategories, useChargeGroups, useSpending } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi, homeCurrency, original } from '@/domain/money';
import { parseSms } from '@/domain/sms-parser';
import { idFor, isGateway, legacyId, SUBSCRIPTIONS, TO_SORT } from '@/domain/spending';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, radius, space } from '@/theme/tokens';

const pretty = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const DAY = 86_400_000;

/** A 36 px glyph tile for a detail row. */
function Glyph({ ios, android }: { ios: string; android: string }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios as never} android={android as never} size={20} color={c.ink} />
    </View>
  );
}

/**
 * 33 Payment detail (K50): the ink card holds the payment (what, when, how much) and the text it
 * came from when that's still on the phone. Below: where it's filed, what paid, a note, "always
 * file here", and remove. A refunded charge is crossed out with when it came back and "Not
 * refunded" (K50r); a charge made twice minutes apart leads with the alert and "Both mine" (K50t).
 */
export default function PaymentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const today = useToday();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const e = useSpending((s) => s.expenses.find((x) => x.id === id));
  const rules = useSpending((s) => s.rules);
  const categories = useCategories();
  const subs = useSubscriptions();
  const [picking, setPicking] = useState<'category' | 'source' | 'date' | null>(null);
  const [note, setNote] = useState(e?.note ?? '');
  const groups = useChargeGroups();

  // The message it came from, if it's still in the inbox we read (the text is never stored).
  const message = useMemo(() => {
    if (!e || e.origin !== 'sms') return undefined;
    const base = e.id.replace(/-fee$/, '');
    return inbox().find((m) => {
      const t = parseSms(m.sender, m.body, m.receivedAt);
      return t && (idFor(t) === base || legacyId(idFor(t)) === base);
    });
  }, [e]);

  if (!e) return <View style={{ flex: 1, backgroundColor: c.canvas }} />;
  const cat = categoryOf(e.category, categories);
  const plan = e.subId ? subs.find((s) => s.id === e.subId) : undefined;
  const logo = logoFor(e, plan?.brand);
  const manual = e.origin === 'manual';
  // Not for gateways (Paystack, Blupay…): one name, many different shops.
  const canRule = !!e.merchant && !isGateway(e.merchant) && e.category !== SUBSCRIPTIONS && e.category !== TO_SORT;
  const always = !!e.merchant && rules[e.merchant] === e.category;
  const when = [e.date === today ? 'Today' : pretty(e.date), e.at ? timeOf(e.at) : null, manual ? 'logged by hand' : null].filter(Boolean).join(', ');

  // Refunded (K50r): the figure is crossed out with when it came back; the day only when it isn't the charge's day.
  const refundedOn = e.refundedAt ? (e.refundedAt.slice(0, 10) === e.date ? timeOf(e.refundedAt) : pretty(e.refundedAt.slice(0, 10)).replace(/^\w+ /, '')) : undefined;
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

  const row = (lead: ReactNode, label: string, value: string, onPress?: () => void, first = false) => (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
      {lead}
      <Text variant="body" style={{ flex: 1 }}>
        {label}
      </Text>
      <Text variant="label">{value}</Text>
      {onPress && <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />}
    </Pressable>
  );
  const group = { backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous' as const, overflow: 'hidden' as const };

  return (
    <ScrollView
      style={{ backgroundColor: c.canvas }}
      contentContainerStyle={{ flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 10, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 32, gap: 16 }}
      keyboardShouldPersistTaps="handled">
      <View style={{ flexDirection: 'row' }}>
        <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
      </View>

      <InkCard>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {logo ? (
            <BrandIcon slug={logo} label={e.name} size={44} />
          ) : (
            <View style={{ width: 44, height: 44, borderRadius: radius.sm, backgroundColor: c.heroFill, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios={cat.ios as never} android={cat.android as never} size={22} color={c.heroInk} />
            </View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="heading" color={c.heroInk} numberOfLines={2} accessibilityRole="header">
              {e.name}
            </Text>
            <Text variant="caption" color={c.heroSoft}>
              {when}
            </Text>
          </View>
        </View>
        <View style={{ gap: 4 }}>
          <Text variant="display" color={e.refunded ? c.heroSoft : c.heroInk} selectable style={e.refunded ? { textDecorationLine: 'line-through' } : undefined}>
            {e.usd || e.fx ? '≈ ' : ''}
            {cedi(e.amount)}
          </Text>
          {e.usd || e.fx ? (
            <Text variant="caption" color={c.heroSoft}>
              {(() => {
                const paid = e.fx ?? { amount: e.usd!, currency: 'USD' };
                return `${original(paid.amount, paid.currency)} at ${original(Math.round((e.amount / paid.amount) * 100) / 100, homeCurrency())} each`;
              })()}
            </Text>
          ) : null}
        </View>
        {e.refunded && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', height: 28, paddingLeft: 10, paddingRight: 12, borderRadius: radius.pill, backgroundColor: c.heroFill }}>
            <Icon ios="arrow.uturn.backward" android="undo" size={14} color={c.heroInk} />
            <Text variant="label" color={c.heroInk}>
              {refundedOn ? `Refunded ${refundedOn}` : 'Refunded'}
            </Text>
          </View>
        )}
        {message && (
          <View style={{ padding: 14, gap: 6, borderRadius: radius.md, backgroundColor: c.heroFill }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text variant="micro" color={c.heroSoft}>
                {message.sender}
              </Text>
              <Text variant="micro" color={c.heroSoft}>
                {pretty(message.receivedAt.slice(0, 10))}
              </Text>
            </View>
            <Text variant="caption" color={c.heroInk} selectable>
              {message.body}
            </Text>
          </View>
        )}
      </InkCard>

      {others.length > 0 && (
        <View style={group}>
          <Pressable
            onPress={() => router.push(`/spend/${others[0].id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${others.length === 1 ? 'Charged twice' : `Charged ${others.length + 1} times`}. Same amount at ${times}. See the other charge`}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
            {/* The alert tile (DESIGN.md): danger-soft with a danger glyph; the title stays ink. */}
            <View style={{ width: 36, height: 36, borderRadius: radius.sm, backgroundColor: c.dangerSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios="doc.on.doc" android="content_copy" size={20} color={c.danger} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="body">{others.length === 1 ? 'Charged twice?' : `Charged ${others.length + 1} times?`}</Text>
              <Text variant="caption" soft numberOfLines={2}>
                Same amount at {times}
              </Text>
            </View>
            <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />
          </Pressable>
          <Pressable
            onPress={allMine}
            accessibilityRole="button"
            accessibilityLabel={others.length === 1 ? 'Both mine' : 'All mine'}
            style={({ pressed }) => ({ height: 52, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
            <Text variant="body">{others.length === 1 ? 'Both mine' : 'All mine'}</Text>
          </Pressable>
        </View>
      )}

      <View style={group}>
        {row(<Glyph ios="tag" android="sell" />, 'Category', cat.label, e.category === SUBSCRIPTIONS ? undefined : () => setPicking('category'), true)}
        {row(<Glyph ios="creditcard" android="credit_card" />, 'Paid from', paidFrom(e.source), manual ? () => setPicking('source') : undefined)}
        {manual && row(<Glyph ios="calendar" android="calendar_today" />, 'Date', pretty(e.date), () => setPicking('date'))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: c.hairline }}>
          <Glyph ios="pencil" android="edit" />
          <TextInput
            value={note}
            onChangeText={setNote}
            onEndEditing={() => updateExpense(e.id, { note: note.trim() || undefined })}
            onBlur={() => updateExpense(e.id, { note: note.trim() || undefined })}
            placeholder="Add a note"
            placeholderTextColor={c.inkSoft}
            maxLength={60}
            enterKeyHint="done"
            accessibilityLabel="Note"
            style={{ flex: 1, paddingVertical: 12, fontFamily: fonts.body, fontSize: 15, color: c.ink }}
          />
        </View>
      </View>

      {(plan || canRule) && (
        <View style={group}>
          {plan && row(null, `A charge for your ${plan.name} plan`, '', () => router.push(`/sub/${plan.id}`), true)}
          {canRule && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16, borderTopWidth: plan ? 1 : 0, borderTopColor: c.hairline }}>
              <Text variant="body" style={{ flex: 1 }}>
                Always file {e.name} under {cat.label}
              </Text>
              <Toggle value={always} label={`Always file ${e.name} under ${cat.label}`} onChange={(v) => (v ? fileExpense(e.id, e.category, true) : forgetRule(e.merchant!))} />
            </View>
          )}
        </View>
      )}

      {e.refunded && <Button label="Not refunded" tone="secondary" onPress={notRefunded} />}

      <PressCard onPress={remove} accessibilityLabel={manual ? 'Delete payment' : 'Remove from spending'} style={{ height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="body" color={c.danger}>
          {manual ? 'Delete payment' : 'Remove from spending'}
        </Text>
      </PressCard>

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
    </ScrollView>
  );
}

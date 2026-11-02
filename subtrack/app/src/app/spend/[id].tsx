import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { CategoryPicker } from '@/components/category-picker';
import { DateDrawer } from '@/components/date-drawer';
import { paidFrom } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { SourcePicker } from '@/components/source-picker';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { inbox } from '@/data/sms-inbox';
import { categoryOf, fileExpense, forgetRule, removeExpense, restoreSpending, snapshot, updateExpense, useCategories, useSpending } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { parseSms } from '@/domain/sms-parser';
import { idFor, isGateway, SUBSCRIPTIONS, TO_SORT } from '@/domain/spending';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, border, fonts, layout, radius, space } from '@/theme/tokens';

const pretty = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const DAY = 86_400_000;

/**
 * 33 Payment detail: the category's colour fills the top (as a plan's brand colour does on
 * its page). Below: where it's filed, what paid, a note, "always file here", and the message
 * it came from when that's still on the phone.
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
  // The top's colour follows the category; a change crossfades (200ms) so it reads as the
  // same payment re-filed, not a different page.
  const reduce = useReducedMotion();
  const color = categoryOf(e?.category ?? '', categories).color;
  const bg = useSharedValue(color);
  useEffect(() => {
    bg.set(reduce ? color : withTiming(color, { duration: 200, easing: Easing.bezier(0.23, 1, 0.32, 1) }));
  }, [color, reduce, bg]);
  const backdrop = useAnimatedStyle(() => ({ backgroundColor: bg.get() }));

  // The message it came from, if it's still in the inbox we read (the text is never stored).
  const message = useMemo(() => {
    if (!e || e.origin !== 'sms') return undefined;
    const base = e.id.replace(/-fee$/, '');
    return inbox().find((m) => {
      const t = parseSms(m.sender, m.body, m.receivedAt);
      return t && idFor(t) === base;
    });
  }, [e]);

  if (!e) return <View style={{ flex: 1, backgroundColor: c.paper }} />;
  const cat = categoryOf(e.category, categories);
  const plan = e.subId ? subs.find((s) => s.id === e.subId) : undefined;
  const dark = cat.color === '#1E1712';
  const onTop = dark ? '#FFF4E0' : accent.onAccent;
  const manual = e.origin === 'manual';
  // Not for gateways (Paystack, Blupay…): one name, many different shops.
  const canRule = !!e.merchant && !isGateway(e.merchant) && e.category !== SUBSCRIPTIONS && e.category !== TO_SORT;
  const always = !!e.merchant && rules[e.merchant] === e.category;

  const remove = () => {
    const before = snapshot();
    removeExpense(e.id);
    goBack();
    showToast(manual ? 'Payment deleted' : 'Removed from your spending', { tone: 'deleted', undo: () => restoreSpending(before) });
  };

  const row = (label: string, value: string, onPress?: () => void, first = false) => (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 14, borderTopWidth: first ? 0 : 1, borderTopColor: c.inkFaint, backgroundColor: pressed ? c.paper2 : 'transparent' })}>
      <Text variant="body" soft style={{ flex: 1, fontSize: 14 }}>
        {label}
      </Text>
      <Text variant="label" style={{ fontSize: 14 }}>
        {value}
      </Text>
      {onPress && <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />}
    </Pressable>
  );

  return (
    <Animated.ScrollView style={backdrop} contentContainerStyle={{ flexGrow: 1 }} bounces={false} keyboardShouldPersistTaps="handled">
      <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 8, paddingHorizontal: space.gutter, paddingBottom: 24, gap: 6 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {plan || e.brand ? (
            <BrandIcon slug={plan?.brand ?? e.brand!} label={e.name} size={40} />
          ) : (
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.surface, borderWidth: border.width, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios={cat.ios as never} android={cat.android as never} size={20} color={c.ink} />
            </View>
          )}
          <Text variant="heading" color={onTop} style={{ fontSize: 24, lineHeight: 30, flexShrink: 1 }} numberOfLines={2}>
            {e.name}
          </Text>
        </View>
        <Text variant="display" color={onTop} style={{ fontSize: 48, lineHeight: 54 }} selectable>
          {e.usd ? '≈ ' : ''}
          {cedi(e.amount)}
        </Text>
        {e.usd ? (
          <Text variant="label" color={onTop}>
            ${e.usd} at ₵{Math.round((e.amount / e.usd) * 100) / 100} per dollar
          </Text>
        ) : null}
        <View style={{ alignSelf: 'flex-start', paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, backgroundColor: '#1E1712' }}>
          <Text variant="label" color={accent.sun}>
            {pretty(e.date)}
            {manual ? ' · logged by hand' : ''}
          </Text>
        </View>
      </View>

      <View style={{ flexGrow: 1, backgroundColor: c.paper, borderTopLeftRadius: radius.lg + 4, borderTopRightRadius: radius.lg + 4, borderWidth: border.width, borderBottomWidth: 0, borderColor: c.line }}>
        <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', padding: space.gutter, paddingBottom: insets.bottom + 32, gap: 14 }}>
          <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
            {e.category === SUBSCRIPTIONS ? row('Category', cat.label, undefined, true) : row('Category', cat.label, () => setPicking('category'), true)}
            {row('Paid from', paidFrom(e.source), manual ? () => setPicking('source') : undefined)}
            {manual && row('Date', pretty(e.date), () => setPicking('date'))}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: c.inkFaint }}>
              <Text variant="body" soft style={{ fontSize: 14 }}>
                Note
              </Text>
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
                style={{ flex: 1, textAlign: 'right', paddingVertical: 8, fontFamily: fonts.bodyStrong, fontSize: 14, color: c.ink }}
              />
            </View>
          </View>

          {plan && (
            <Pressable onPress={() => router.push(`/sub/${plan.id}`)} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: radius.md, backgroundColor: pressed ? c.paper2 : c.surface, borderWidth: border.soft, borderColor: c.line })}>
              <Text variant="label" style={{ flex: 1, fontSize: 14 }}>
                A charge for your {plan.name} plan
              </Text>
              <Icon ios="chevron.right" android="chevron_right" size={18} color={c.ink} />
            </Pressable>
          )}

          {canRule && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: border.soft, borderColor: c.line }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="label" style={{ fontSize: 14 }}>
                  Always file {e.name} here
                </Text>
              </View>
              <Toggle value={always} label={`Always file ${e.name} under ${cat.label}`} onChange={(v) => (v ? fileExpense(e.id, e.category, true) : forgetRule(e.merchant!))} />
            </View>
          )}

          {message && (
            <View style={{ gap: 6 }}>
              <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
                FROM YOUR TEXTS
              </Text>
              <View style={{ padding: 12, gap: 4, borderRadius: radius.sm, backgroundColor: c.paper2 }}>
                <Text variant="label" soft style={{ fontSize: 11 }}>
                  {message.sender} · {pretty(message.receivedAt.slice(0, 10))}
                </Text>
                <Text variant="detail" selectable>
                  {message.body}
                </Text>
              </View>
            </View>
          )}

          <Pressable onPress={remove} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 10 }}>
            <Text variant="label" color={accent.tomato} style={{ fontSize: 14 }}>
              {manual ? 'Delete payment' : 'Remove from spending'}
            </Text>
          </Pressable>
        </View>
      </View>

      <CategoryPicker open={picking === 'category'} value={e.category} onPick={(k) => {
          fileExpense(e.id, k, always);
          // A hand-logged payment is named after its category, so the name follows it.
          if (manual && e.name === cat.label) updateExpense(e.id, { name: categoryOf(k, categories).label });
        }}onClose={() => setPicking(null)} />
      <SourcePicker open={picking === 'source'} value={e.source} onPick={(s) => updateExpense(e.id, { source: s })} onClose={() => setPicking(null)} />
      <DateDrawer open={picking === 'date'} title="When" value={e.date} min={new Date(Date.parse(today) - 365 * DAY).toISOString().slice(0, 10)} max={today} onPick={(d) => updateExpense(e.id, { date: d })} onClose={() => setPicking(null)} />
    </Animated.ScrollView>
  );
}

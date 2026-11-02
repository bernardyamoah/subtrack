import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { askForReminders } from '@/data/phone-sync';
import { BrandIcon } from '@/components/brand-icon';
import { ChipRow } from '@/components/chip-row';
import { DateDrawer } from '@/components/date-drawer';
import { Dialog, type Change } from '@/components/dialog';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { brandBySlug, paymentSources } from '@/data/brands';
import { useToday } from '@/data/today';
import { addSubscription, getPending, getSubscription, removeSubscription, updatePending, updateSubscription } from '@/data/store';
import { cedi } from '@/domain/money';
import type { Cycle, PaymentSource, Subscription } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, fonts, radius, space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';
import { haptic } from '@/lib/haptics';

const cycles: { id: Cycle; label: string }[] = [
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];
const categories: { id: Subscription['category']; label: string }[] = [
  { id: 'streaming', label: 'Streaming' },
  { id: 'music', label: 'Music' },
  { id: 'ai-work', label: 'Work' },
  { id: 'internet', label: 'Internet' },
  { id: 'health', label: 'Health' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'other', label: 'Other' },
];

const per = { weekly: 'week', monthly: 'month', yearly: 'year' } as const;
const DAY = 86_400_000;
const shift = (iso: string, days: number) => new Date(Date.parse(iso) + days * DAY).toISOString().slice(0, 10);
const pretty = (iso: string) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
        {label}
      </Text>
      {children}
    </View>
  );
}

function Chip({ label, on, onPress, lead }: { label: string; on: boolean; onPress: () => void; lead?: ReactNode }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.select();
        onPress();
      }}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 999,
        backgroundColor: on ? accent.sun : c.surface,
        borderWidth: on ? border.width : border.soft,
        borderColor: on ? accent.lineOnAccent : c.line,
      }}>
      {lead}
      <Text variant="label" color={on ? accent.onAccent : c.ink} style={{ fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}

/** 11 Details: manual add (after the brand picker), the receipt flow, fixing a detection in review, and editing a tracked subscription. */
export default function Details() {
  const today = useToday();
  const q = useLocalSearchParams<{
    subId?: string;
    reviewId?: string;
    brand?: string;
    name?: string;
    amount?: string;
    cycle?: Cycle;
    next?: string;
    source?: PaymentSource;
  }>();
  // Editing a tracked subscription: start from what's saved.
  const editing = q.subId ? getSubscription(q.subId) : undefined;
  const p = editing ? { ...q, brand: editing.brand, name: editing.name, amount: String(editing.amount), cycle: editing.cycle, next: editing.nextCharge, source: editing.source } : q;
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const brand = p.brand ? brandBySlug(p.brand) : undefined;

  const [name, setName] = useState(p.name ?? brand?.name ?? '');
  const [amount, setAmount] = useState(p.amount ?? '');
  const [cycle, setCycle] = useState<Cycle>(p.cycle ?? 'monthly');
  const [next, setNext] = useState(p.next ?? shift(today, 30));
  const [source, setSource] = useState<PaymentSource>(p.source ?? 'mtnmomo');
  const reviewing = p.reviewId ? getPending(p.reviewId) : undefined;
  const [category, setCategory] = useState<Subscription['category']>(editing?.category ?? reviewing?.category ?? brand?.category ?? 'streaming');
  const [remind, setRemind] = useState(true);
  const [picking, setPicking] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tried, setTried] = useState(false);

  const value = Number(amount.replace(/,/g, ''));
  const amountError = tried && !(value > 0) ? 'Enter an amount above GH₵ 0' : null;
  const nameError = tried && !name.trim() ? 'Give it a name' : null;

  const sourceLabel: string = paymentSources.find((s) => s.id === source)?.full ?? source;
  const draft = { name: name.trim(), amount: value, cycle, nextCharge: next, source, sourceLabel, category };
  const [confirming, setConfirming] = useState(false);

  // What the dialog lists: every field for a new one, only what changed for an edit.
  const before = editing ?? reviewing;
  const fields: { label: string; of: (x: typeof draft) => string }[] = [
    { label: 'Name', of: (x) => x.name },
    { label: 'Amount', of: (x) => `${cedi(x.amount)} / ${per[x.cycle]}` },
    { label: 'Next charge', of: (x) => pretty(x.nextCharge) },
    { label: 'Paid from', of: (x) => paymentSources.find((s) => s.id === x.source)?.label ?? x.source },
    { label: 'Category', of: (x) => categories.find((k) => k.id === x.category)?.label ?? x.category },
  ];
  const changes: Change[] = before ? fields.filter((f) => f.of(before) !== f.of(draft)).map((f) => ({ label: f.label, from: f.of(before), to: f.of(draft) })) : fields.slice(0, 4).map((f) => ({ label: f.label, to: f.of(draft) }));

  const save = () => {
    setTried(true);
    if (!(value > 0) || !name.trim()) return;
    setConfirming(true);
  };

  const commit = () => {
    setConfirming(false);
    if (editing) {
      const prev = { ...editing };
      updateSubscription(editing.id, draft);
      showToast(`${draft.name} saved`, { undo: () => updateSubscription(prev.id, prev) });
      return goBack();
    }
    // From the review stack: fix the detection, then go back to decide on it.
    if (reviewing) {
      const prev = { ...reviewing };
      updatePending(reviewing.id, draft);
      showToast('Details updated', { undo: () => updatePending(prev.id, prev) });
      return goBack();
    }
    const id = addSubscription({ brand: p.brand ?? 'custom', ...draft });
    askForReminders();
    showToast(`${draft.name} added`, { undo: () => removeSubscription(id) });
    router.dismissAll();
    router.push(`/sub/${id}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingHorizontal: space.gutter,
          paddingBottom: 140,
          gap: 16,
        }}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack()} />
          <Text variant="name">{reviewing || editing ? 'Edit details' : 'Details'}</Text>
          <View style={{ width: 48 }} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          {p.brand ? (
            <BrandIcon slug={p.brand} size={60} />
          ) : (
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 16,
                backgroundColor: accent.sun,
                borderWidth: border.width,
                borderColor: accent.lineOnAccent,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Text variant="title" color={accent.onAccent}>
                {(name.trim()[0] ?? '+').toUpperCase()}
              </Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text variant="label" soft>
              Name
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Showmax"
              placeholderTextColor={c.inkSoft}
              accessibilityLabel="Name"
              style={{
                fontFamily: fonts.display,
                fontSize: 26,
                color: c.ink,
                paddingVertical: 2,
              }}
            />
            {nameError && (
              <Text variant="label" color={accent.tomato}>
                {nameError}
              </Text>
            )}
          </View>
        </View>

        <Field label="AMOUNT">
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              paddingHorizontal: 16,
              height: 64,
              borderRadius: radius.md - 2,
              backgroundColor: c.surface,
              borderWidth: focused || amountError ? border.width : border.soft,
              borderColor: amountError ? accent.tomato : c.line,
              boxShadow: focused ? `0 ${elevation.offset}px 0 ${c.shadow}` : undefined,
            }}>
            <Text variant="heading" soft>
              GH₵
            </Text>
            <TextInput
              value={amount}
              onChangeText={(t) => setAmount(t.replace(/[^\d.,]/g, ''))}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={c.inkSoft}
              accessibilityLabel="Amount in cedis"
              style={{
                flex: 1,
                fontFamily: fonts.display,
                fontSize: 30,
                color: c.ink,
                fontVariant: ['tabular-nums'],
              }}
            />
          </View>
          {amountError && (
            <Text variant="label" color={accent.tomato}>
              {amountError}
            </Text>
          )}
        </Field>

        <Field label="REPEATS">
          <View
            accessibilityRole="radiogroup"
            style={{
              flexDirection: 'row',
              padding: 4,
              gap: 4,
              borderRadius: 999,
              backgroundColor: c.paper2,
              borderWidth: border.width,
              borderColor: c.line,
            }}>
            {cycles.map((x) => {
              const on = x.id === cycle;
              return (
                <Pressable
                  key={x.id}
                  onPress={() => {
                    haptic.select();
                    setCycle(x.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={{
                    flex: 1,
                    paddingVertical: 10,
                    borderRadius: 999,
                    alignItems: 'center',
                    backgroundColor: on ? '#1E1712' : 'transparent',
                  }}>
                  <Text variant="label" color={on ? accent.sun : c.ink} style={{ fontSize: 14 }}>
                    {x.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </Field>

        <Field label="NEXT CHARGE">
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingHorizontal: 8,
              height: 56,
              borderRadius: radius.md - 2,
              backgroundColor: c.surface,
              borderWidth: border.soft,
              borderColor: c.line,
            }}>
            <Pressable accessibilityRole="button" accessibilityLabel="One day earlier" hitSlop={8} onPress={() => setNext(shift(next, -1))} style={{ padding: 8 }}>
              <Icon ios="chevron.left" android="chevron_left" size={20} color={c.ink} />
            </Pressable>
            {/* Tap the date for the calendar drawer; the arrows nudge a day either way. */}
            <Pressable
              onPress={() => {
                haptic.press();
                setPicking(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Next charge, ${pretty(next)}. Choose a date`}
              style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'stretch', borderRadius: 10, paddingHorizontal: 6, backgroundColor: pressed ? c.paper2 : 'transparent' })}>
              <Icon ios="calendar" android="calendar_month" size={18} color={c.ink} />
              <Text variant="body" style={{ flex: 1, fontFamily: fonts.bodySemi }}>
                {pretty(next)}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel="One day later" hitSlop={8} onPress={() => setNext(shift(next, 1))} style={{ padding: 8 }}>
              <Icon ios="chevron.right" android="chevron_right" size={20} color={c.ink} />
            </Pressable>
          </View>
          <DateDrawer open={picking} value={next} min={today} onPick={setNext} onClose={() => setPicking(false)} />
        </Field>

        <Field label="PAID FROM">
          <ChipRow>
            {paymentSources.map((s) => (
              <Chip key={s.id} label={s.label} on={source === s.id} onPress={() => setSource(s.id)} lead={<BrandIcon slug={s.id} size={18} />} />
            ))}
          </ChipRow>
        </Field>

        <Field label="CATEGORY">
          <ChipRow>
            {categories.map((x) => (
              <Chip key={x.id} label={x.label} on={category === x.id} onPress={() => setCategory(x.id)} />
            ))}
          </ChipRow>
        </Field>

        {reviewing && (
          <View
            style={{
              padding: 12,
              gap: 4,
              backgroundColor: c.paper2,
              borderRadius: 16,
              borderBottomLeftRadius: 4,
            }}>
            <Text variant="label" soft style={{ fontSize: 11 }}>
              Detected from {reviewing.evidence.from}
            </Text>
            <Text variant="detail">{reviewing.evidence.text}</Text>
          </View>
        )}

        {!reviewing && !editing && (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 14,
              borderRadius: radius.md - 2,
              backgroundColor: c.surface,
              borderWidth: border.soft,
              borderColor: c.line,
            }}>
            <Icon ios="bell.badge" android="notifications_active" size={22} color={c.ink} />
            <View style={{ flex: 1 }}>
              <Text variant="name" style={{ fontSize: 15 }}>
                Remind me
              </Text>
              <Text variant="detail" soft>
                2 days before it renews
              </Text>
            </View>
            <Toggle value={remind} onChange={setRemind} label="Remind me 2 days before" />
          </View>
        )}
      </ScrollView>
      <View
        style={{
          position: 'absolute',
          left: 20,
          right: 20,
          bottom: insets.bottom + 24,
        }}>
        <Button label={reviewing || editing ? 'Save changes' : name.trim() ? `Add ${name.trim()}` : 'Save'} onPress={save} />
      </View>
      <Dialog
        open={confirming}
        title={editing || reviewing ? 'Save changes?' : `Add ${draft.name}?`}
        body={editing || reviewing ? (changes.length ? undefined : 'Nothing has changed.') : undefined}
        changes={changes}
        confirmLabel={editing || reviewing ? 'Save' : 'Add'}
        onConfirm={commit}
        onCancel={() => setConfirming(false)}
      />
    </View>
  );
}

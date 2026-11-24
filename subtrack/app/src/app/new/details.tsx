import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { askForReminders } from '@/data/phone-sync';
import { BrandIcon } from '@/components/brand-icon';
import { DateDrawer } from '@/components/date-drawer';
import { Dialog, type Change } from '@/components/dialog';
import { InkCard } from '@/components/ink';
import { Segmented } from '@/components/segmented';
import { Sheet, useSheet } from '@/components/sheet';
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
import { accent, fonts, motion, radius, space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';
import { haptic } from '@/lib/haptics';

// A failed save: the message drops in 6px (200ms ease-out) rather than appearing in one frame.
const errorIn = FadeInDown.duration(motion.base).easing(Easing.bezier(...motion.easing.out)).withInitialValues({ opacity: 0, transform: [{ translateY: -6 }] });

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
/** The row's short date ("Sat 12 Dec"); the year only when it isn't this one. */
const short = (iso: string, today: string) =>
  new Date(iso + 'T00:00:00Z')
    .toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(iso.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}), timeZone: 'UTC' })
    .replace(',', '');

/** One row of the details group: glyph tile, label, value, then a chevron or a control. */
function Row({ ios, android, label, value, right, first, onPress }: { ios: string; android: string; label: string; value?: string; right?: ReactNode; first?: boolean; onPress?: () => void }) {
  const { c } = useTheme();
  const body = (
    <>
      <View style={{ width: 32, height: 32, borderRadius: radius.sm - 2, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios={ios as never} android={android as never} size={18} color={c.ink} />
      </View>
      <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
        {label}
      </Text>
      {value ? (
        <Text variant="label" style={{ fontSize: 15 }} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      {right ?? (onPress ? <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} /> : null)}
    </>
  );
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 60, paddingHorizontal: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline };
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable
      onPress={() => {
        haptic.press();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={[label, value].filter(Boolean).join(', ')}
      style={({ pressed }) => [style, { backgroundColor: pressed ? c.fill : 'transparent' }]}>
      {body}
    </Pressable>
  );
}

/** The list inside a pick sheet: one tap picks and closes. */
function PickList<T extends string>({ options, value, onPick, onClose }: { options: { id: T; label: string; lead?: ReactNode }[]; value: T; onPick: (v: T) => void; onClose: () => void }) {
  const { c } = useTheme();
  const { close } = useSheet();
  return (
    <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, overflow: 'hidden' }}>
      {options.map((o, i) => {
        const on = o.id === value;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              haptic.select();
              close(() => {
                onClose();
                onPick(o.id);
              });
            }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
            {o.lead}
            <Text variant="body" style={{ flex: 1 }}>
              {o.label}
            </Text>
            {on && <Icon ios="checkmark" android="check" size={18} color={c.ink} />}
          </Pressable>
        );
      })}
    </View>
  );
}

function PickSheet<T extends string>({ open, title, ...rest }: { open: boolean; title: string; options: { id: T; label: string; lead?: ReactNode }[]; value: T; onPick: (v: T) => void; onClose: () => void }) {
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={rest.onClose} statusBarTranslucent>
      {open && (
        <Sheet title={title} onDismiss={rest.onClose}>
          <PickList {...rest} />
        </Sheet>
      )}
    </Modal>
  );
}

/** K22 Details: manual add (after the service picker), the receipt flow, fixing a detection in review, and editing a tracked subscription. */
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
  const [picking, setPicking] = useState<'date' | 'source' | 'category' | null>(null);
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

  const title = reviewing || editing ? 'Edit details' : brand?.name ?? (name.trim() || 'Details');

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: space.gutter, paddingBottom: 140, gap: 20 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', minHeight: 48 }}>
          <Text variant="heading" accessibilityRole="header" numberOfLines={1} style={{ maxWidth: '70%' }}>
            {title}
          </Text>
          <View style={{ position: 'absolute', right: 0 }}>
            <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
          </View>
        </View>

        <View style={{ gap: 8 }}>
          <InkCard style={{ alignItems: 'center', gap: 12 }}>
            {p.brand ? (
              <BrandIcon slug={p.brand} label={brand?.name} size={48} />
            ) : (
              <View style={{ width: 48, height: 48, borderRadius: radius.md, backgroundColor: c.heroFill, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="heading" color={c.heroInk}>
                  {(name.trim()[0] ?? '+').toUpperCase()}
                </Text>
              </View>
            )}
            {/* The name stays editable for every service; quiet, under the logo. */}
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Showmax"
              placeholderTextColor={c.heroSoft}
              selectionColor={accent.sun}
              cursorColor={accent.sun}
              accessibilityLabel="Name"
              style={{ alignSelf: 'stretch', textAlign: 'center', fontFamily: fonts.regular, fontSize: 13, color: c.heroSoft, paddingVertical: 4, minHeight: 32 }}
            />
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 6 }}>
              <Text variant="heading" color={c.heroSoft}>
                GH₵
              </Text>
              <TextInput
                value={amount}
                onChangeText={(t) => setAmount(t.replace(/[^\d.,]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={c.heroSoft}
                selectionColor={accent.sun}
                cursorColor={accent.sun}
                accessibilityLabel="Amount"
                style={{ minWidth: 80, fontFamily: fonts.display, fontSize: 40, letterSpacing: -1.2, color: c.heroInk, fontVariant: ['tabular-nums'], paddingVertical: 0 }}
              />
            </View>
          </InkCard>
          {(nameError || amountError) && (
            <Animated.View entering={errorIn} exiting={FadeOut.duration(100)} style={{ paddingHorizontal: 4 }}>
              <Text variant="caption" color={c.danger}>
                {[nameError, amountError].filter(Boolean).join('. ')}
              </Text>
            </Animated.View>
          )}
        </View>

        <Segmented fill options={cycles.map((x) => x.label)} value={cycles.find((x) => x.id === cycle)!.label} onChange={(l) => setCycle(cycles.find((x) => x.label === l)!.id)} />

        <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
          <Row first ios="calendar" android="calendar_month" label="Next charge" value={short(next, today)} onPress={() => setPicking('date')} />
          <Row ios="creditcard" android="credit_card" label="Paid from" value={sourceLabel} onPress={() => setPicking('source')} />
          <Row ios="tag" android="sell" label="Category" value={categories.find((k) => k.id === category)?.label} onPress={() => setPicking('category')} />
          {!reviewing && !editing && <Row ios="bell" android="notifications" label="Remind me 2 days before" right={<Toggle value={remind} onChange={setRemind} label="Remind me 2 days before" />} />}
        </View>

        {reviewing && (
          // The text it was found in, so the fix can be checked against it.
          <View style={{ padding: 14, gap: 4, backgroundColor: c.fill, borderRadius: radius.md }}>
            <Text variant="caption" soft>
              {reviewing.evidence.from}
            </Text>
            <Text variant="bodyRegular">{reviewing.evidence.text}</Text>
          </View>
        )}
      </ScrollView>
      <View style={{ position: 'absolute', left: space.gutter, right: space.gutter, bottom: insets.bottom + 24 }}>
        <Button label={reviewing || editing ? 'Save' : name.trim() ? `Add ${name.trim()}` : 'Save'} onPress={save} />
      </View>
      <DateDrawer open={picking === 'date'} value={next} min={today} onPick={setNext} onClose={() => setPicking(null)} />
      <PickSheet
        open={picking === 'source'}
        title="Paid from"
        options={paymentSources.map((s) => ({ id: s.id as PaymentSource, label: s.full, lead: <BrandIcon slug={s.id} size={28} /> }))}
        value={source}
        onPick={setSource}
        onClose={() => setPicking(null)}
      />
      <PickSheet open={picking === 'category'} title="Category" options={categories} value={category} onPick={setCategory} onClose={() => setPicking(null)} />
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

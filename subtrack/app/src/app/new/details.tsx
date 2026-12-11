import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeOut } from 'react-native-reanimated';

import { useAmountsHidden } from '@/data/privacy';
import { askForReminders } from '@/data/phone-sync';
import { ARow, ATile, StatusScrim } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { DateDrawer } from '@/components/date-drawer';
import { Dialog, type Change } from '@/components/dialog';
import { FilterButton } from '@/components/filter-button';
import { Sheet, useSheet } from '@/components/sheet';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { Toggle } from '@/components/toggle';
import { brandBySlug, paymentSources } from '@/data/brands';
import { useToday } from '@/data/today';
import { addSubscription, getPending, getSubscription, removeSubscription, updatePending, updateSubscription } from '@/data/store';
import { cedi } from '@/domain/money';
import type { Cycle, PaymentSource, Subscription } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius, space } from '@/theme/tokens';
import { PageTop, Pinned } from '@/screens/band';
import { figureAt } from '@/screens/band-style';
import { goBack } from '@/navigation/go-back';
import { haptic } from '@/lib/haptics';

// A failed save: the message drops in 6px (200ms ease-out) rather than appearing in one frame.
const errorIn = FadeInDown.duration(motion.base)
  .easing(Easing.bezier(...motion.easing.out))
  .withInitialValues({ opacity: 0, transform: [{ translateY: -6 }] });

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
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(iso.slice(0, 4) !== today.slice(0, 4) ? { year: 'numeric' } : {}), timeZone: 'UTC' }).replace(',', '');

type Glyph = Pick<Parameters<typeof ATile>[0], 'ios' | 'android'>;

/** One row of the details group: an ATile, the label, its value, then a chevron or a control. */
function Row({ ios, android, ...rest }: Glyph & Omit<Parameters<typeof ARow>[0], 'lead'>) {
  return <ARow lead={<ATile ios={ios} android={android} />} {...rest} />;
}

/** The list inside a pick sheet: one tap picks and closes. */
function PickList<T extends string>({ options, value, onPick, onClose }: { options: { id: T; label: string; lead?: ReactNode }[]; value: T; onPick: (v: T) => void; onClose: () => void }) {
  const { c } = useTheme();
  const { close } = useSheet();
  return (
    <View style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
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
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline, backgroundColor: pressed ? c.aFill : 'transparent' })}>
            {o.lead}
            <Text variant="body" color={c.aText} style={{ flex: 1 }}>
              {o.label}
            </Text>
            {on && <Icon ios="checkmark" android="check" size={18} color={c.aViolet} />}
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
  'use no memo'; // cedi() reads the mask, currency and rate at call time
  useAmountsHidden(); // re-render when the mask, currency or rate change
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

  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 140, gap: 20 }}>
        <PageTop>
          {(reviewing || editing) && (
            <Text variant="caption" color={c.aText3} accessibilityRole="header">
              Edit details
            </Text>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {p.brand ? (
              <BrandIcon slug={p.brand} label={brand?.name} size={36} />
            ) : (
              <View style={{ width: 36, height: 36, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: c.aFill, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="body" color={c.aText}>
                  {(name.trim()[0] ?? '+').toUpperCase()}
                </Text>
              </View>
            )}
            {/* The name stays editable for every service, beside the logo. */}
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="e.g. Showmax"
              placeholderTextColor={c.aText3}
              selectionColor={c.aViolet}
              cursorColor={c.aViolet}
              accessibilityLabel="Name"
              style={{ flex: 1, minWidth: 0, fontFamily: fonts.body, fontSize: 17, color: c.aText, paddingVertical: 4, minHeight: 36 }}
            />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text color={c.aText3} style={figureAt(28)}>
              GH₵
            </Text>
            <TextInput
              value={amount}
              onChangeText={(t) => setAmount(t.replace(/[^\d.,]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={c.aText3}
              selectionColor={c.aViolet}
              cursorColor={c.aViolet}
              accessibilityLabel="Amount"
              style={{ flex: 1, minWidth: 80, ...figureAt(64), color: c.aText, fontVariant: ['tabular-nums'], paddingVertical: 0 }}
            />
          </View>
        </PageTop>

        <View style={{ gap: 20, paddingHorizontal: space.gutter, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
          {(nameError || amountError) && (
            <Animated.View entering={errorIn} exiting={FadeOut.duration(100)} style={{ paddingHorizontal: 4, marginBottom: -8 }}>
              <Text variant="caption" color={c.aDanger}>
                {[nameError, amountError].filter(Boolean).join('. ')}
              </Text>
            </Animated.View>
          )}

          <View style={{ flexDirection: 'row' }}>
            <FilterButton label={cycles.find((x) => x.id === cycle)?.label ?? cycle} sections={[{ title: 'Billed', options: cycles, value: cycle, onChange: (v) => setCycle(v as Cycle) }]} />
          </View>

          <View>
            <Row first ios="calendar" android="calendar_month" label="Next charge" value={short(next, today)} onPress={() => setPicking('date')} />
            <Row ios="creditcard" android="credit_card" label="Paid from" value={sourceLabel} onPress={() => setPicking('source')} />
            <Row ios="tag" android="sell" label="Category" value={categories.find((k) => k.id === category)?.label} onPress={() => setPicking('category')} />
            {!reviewing && !editing && <Row ios="bell" android="notifications" label="Remind me" detail="2 days before" right={<Toggle aave value={remind} onChange={setRemind} label="Remind me 2 days before" />} />}
          </View>

          {reviewing && (
            // The text it was found in, so the fix can be checked against it.
            <View style={{ padding: 16, gap: 4, backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous' }}>
              <Text variant="caption" color={c.aText3}>
                {reviewing.evidence.from}
              </Text>
              <Text variant="bodyRegular" color={c.aText}>
                {reviewing.evidence.text}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
      <StatusScrim />
      <Pinned bg={c.aCanvas}>
        <Button tone="aInk" label={reviewing || editing ? 'Save' : name.trim() ? `Add ${name.trim()}` : 'Save'} onPress={save} />
      </Pinned>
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

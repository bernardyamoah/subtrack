import { useState } from 'react';
import { Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useReducedMotion, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CategoryIcon } from '@/components/category-icon';
import { Confetti } from '@/components/confetti';
import { Dialog } from '@/components/dialog';
import { paidFrom } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { InkCard, InkFigure } from '@/components/ink';
import { Mascot } from '@/components/mascot';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { askAi, noteAsked, useAiSuggest } from '@/data/ai-sort';
import { updateSettings, useSettings } from '@/data/settings';
import { inbox } from '@/data/sms-inbox';
import { categoryOf, fileExpense, fileMany, namePlace, restoreSpending, snapshot, useCategories, useToSort, type Category } from '@/data/spending';
import { hintFor, noteOf, withNotes } from '@/domain/ai-hint';
import { cedi } from '@/domain/money';
import { parseSms } from '@/domain/sms-parser';
import { idFor, isGateway, legacyId, titleCase, TO_SORT, type Expense } from '@/domain/spending';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, fonts, layout, motion, radius, space } from '@/theme/tokens';

const OUT = Easing.bezier(...motion.easing.out);
// Where unsorted places usually go now that people are filed on their own.
const LIKELY = ['groceries', 'eating-out', 'transfers', 'bills'];
// Categories the AI isn't offered (they're filed from the texts themselves).
const NOT_ASKED = new Set([TO_SORT, 'subscriptions', 'cash', 'fees']);
// How sure the AI must be to file a place without asking, and to show its guess at all
// (tried on real places: right picks came back at 0.44–0.62, guesses under 0.3).
const SURE = 0.5;
const GUESS = 0.25;
const SHOWN = 3;
// Categories listed on the end screen's card.
const PEEK = 3;
// On the end screen: when the card lands and the confetti goes, counted from the coin appearing.
const LANDED_AT = 420;
const pretty = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const month = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });

type Place = { key: string; merchant?: string; gateway: boolean; items: Expense[] };

/**
 * Payments waiting to be sorted, one card per place (busiest first, gateways last: they're the
 * hardest to name); `split` gateways go one payment per card.
 */
function placesOf(waiting: Expense[], split: Set<string>): Place[] {
  const by = new Map<string, Place>();
  for (const e of waiting) {
    const key = e.merchant && !split.has(e.merchant) ? e.merchant : e.id;
    const p = by.get(key) ?? { key, merchant: e.merchant, gateway: isGateway(e.merchant), items: [] };
    p.items.push(e);
    by.set(key, p);
  }
  for (const p of by.values()) p.items.sort((a, b) => b.date.localeCompare(a.date));
  return [...by.values()].sort((a, b) => Number(a.gateway) - Number(b.gateway) || b.items.length - a.items.length);
}

/**
 * 32 To sort: one card per place, not per payment. Picking a category files every payment to
 * that place, and future ones too. Gateways (OVA, Paystack…) pay many different shops, so
 * they get no rule, and can be split into single payments. "Rest under Other" clears the tail.
 */
export default function ToSort() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  const categories = useCategories();
  const waiting = useToSort();
  const [split, setSplit] = useState<Set<string>>(new Set());
  const places = placesOf(waiting, split);
  // The order is fixed when you open it (and when a gateway is split), so filing doesn't reshuffle; skips go last.
  const [order, setOrder] = useState(() => places.map((p) => p.key));
  const [history, setHistory] = useState<ReturnType<typeof snapshot>[]>([]);
  // The log as it was when you opened the deck, so the end screen can say what got filed.
  const [before] = useState(() => snapshot().expenses);
  const live = new Map(places.map((p) => [p.key, p]));
  const queue = [...order.filter((k) => live.has(k)), ...places.filter((p) => !order.includes(p.key)).map((p) => p.key)];
  const place = live.get(queue[0]);
  const total = order.length;
  const done = Math.max(0, total - queue.length);

  // A single payment shows the text it came from.
  const oneId = place?.items.length === 1 ? place.items[0].id : undefined;
  const message = oneId
    ? inbox().find((m) => {
        const t = parseSms(m.sender, m.body, m.receivedAt);
        return t && (idFor(t) === oneId || legacyId(idFor(t)) === oneId);
      })
    : undefined;

  const remember = () => setHistory((h) => [...h, snapshot()]);
  const file = (category: string) => {
    if (!place) return;
    haptic.success();
    remember();
    // A place gets a rule (every payment there, now and later); a gateway's payments are filed as they are.
    if (place.gateway || !place.merchant || (place.items.length === 1 && split.has(place.merchant)))
      fileMany(
        place.items.map((e) => e.id),
        category,
      );
    else fileExpense(place.items[0].id, category, true);
  };
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    haptic.select();
    restoreSpending(last);
    setHistory((h) => h.slice(0, -1));
  };
  const skip = () => {
    if (!place) return;
    haptic.select();
    setOrder((o) => [...o.filter((k) => k !== place.key), place.key]);
  };
  const restUnderOther = () => {
    haptic.success();
    remember();
    fileMany(
      queue.flatMap((k) => live.get(k)!.items.map((e) => e.id)),
      'other',
    );
  };
  // --- AI sorting (opt-in): place names and a rough pattern go to the relay; confident picks
  // are filed (with a rule, like a tap), the rest come back as a suggested button.
  const s = useSettings();
  const [asking, setAsking] = useState(false);
  const [thinking, setThinking] = useState(false);
  // Suggestions made in the background after a scan, plus any from this visit.
  const saved = useAiSuggest();
  const [fresh, setSuggest] = useState<Record<string, string>>({});
  const suggest = { ...saved, ...fresh };
  // Asked once per visit: places it passed on aren't sent again.
  const [aiRan, setAiRan] = useState(false);
  const askable = queue.map((k) => live.get(k)!).filter((p) => !p.gateway && p.merchant && !split.has(p.merchant) && !(p.merchant in suggest));
  const suggested = queue.map((k) => live.get(k)!).filter((p) => p.merchant && !split.has(p.merchant) && suggest[p.merchant]);
  const sortWithAi = async () => {
    setThinking(true);
    const choices = categories.filter((k) => !NOT_ASKED.has(k.id)).map((k) => ({ id: k.id, label: k.label }));
    // The note you typed when paying is the one part of a text that helps; nothing else is sent.
    const notes = new Map<string, string | undefined>();
    for (const m of inbox()) {
      const t = parseSms(m.sender, m.body, m.receivedAt);
      if (t) for (const k of [idFor(t), legacyId(idFor(t))]) if (!notes.has(k)) notes.set(k, noteOf(m.body));
    }
    const picks = await askAi(
      askable.slice(0, 60).map((p) => ({
        name: p.merchant!,
        hint: withNotes(
          hintFor(p.items),
          p.items.map((e) => notes.get(e.id)),
        ),
      })),
      choices,
    );
    setThinking(false);
    if (!picks) return showToast('AI isn’t available right now');
    setAiRan(true);
    const ids = new Set(choices.map((k) => k.id));
    const sure = picks.filter((x) => x.category && ids.has(x.category) && x.category !== 'other' && x.confidence >= SURE);
    if (sure.length) {
      haptic.success();
      remember();
      for (const x of sure) {
        const p = askable.find((q) => q.merchant === x.place);
        if (p) fileExpense(p.items[0].id, x.category!, true);
      }
    }
    const guesses = picks.filter((x) => x.category && ids.has(x.category) && x.category !== 'other' && x.confidence >= GUESS && !sure.includes(x));
    const guessed = Object.fromEntries(guesses.map((x) => [x.place, x.category!]));
    setSuggest((m) => ({ ...m, ...guessed }));
    noteAsked(
      picks.map((x) => x.place),
      guessed,
    );
    // Places with a suggestion come first, so the next card already has its pick ready.
    const front = new Set(guesses.map((x) => x.place));
    setOrder((o) => [...o.filter((k) => front.has(k)), ...o.filter((k) => !front.has(k))]);
    showToast(sure.length ? `Sorted ${sure.length} place${sure.length === 1 ? '' : 's'}` : guesses.length ? 'Suggestions ready' : 'Nothing it could tell');
  };
  const startAi = () => (s.aiSortOk ? sortWithAi() : setAsking(true));
  /** Takes every waiting suggestion, as if each yellow button were tapped (one Undo reverses it). */
  const acceptAll = () => {
    haptic.success();
    remember();
    for (const p of suggested) fileExpense(p.items[0].id, suggest[p.merchant!], true);
    showToast(`Filed ${suggested.length} place${suggested.length === 1 ? '' : 's'}`);
  };

  const oneByOne = () => {
    if (!place?.merchant) return;
    haptic.select();
    const next = new Set(split).add(place.merchant);
    setSplit(next);
    // Its payments take its place at the front of the queue.
    const ids = place.items.map((e) => e.id);
    setOrder((o) => o.flatMap((k) => (k === place.key ? ids : [k])));
  };

  // The AI's guess for this place, shown first.
  const hintId = place?.merchant ? suggest[place.merchant] : undefined;
  // Places with one name for one shop can be named; a gateway's name covers many shops.
  const canName = !!place && !place.gateway && !!place.merchant;
  const lead = [...(hintId ? [hintId] : []), ...LIKELY];
  const chips = [...lead.map((id) => categoryOf(id, categories)), ...categories.filter((k) => !lead.includes(k.id) && !NOT_ASKED.has(k.id))].filter((k, i, all) => all.findIndex((x) => x.id === k.id) === i);

  const name = place ? (place.gateway ? `Paid through ${titleCase(place.merchant!)}` : place.items[0].name) : '';
  const first = place?.items[place.items.length - 1];
  const span = place && place.items.length > 1 ? (month(first!.date) === month(place.items[0].date) ? month(first!.date) : `${month(first!.date)} – ${month(place.items[0].date)}`) : place ? pretty(place.items[0].date) : '';
  const sum = place?.items.reduce((n, e) => n + e.amount, 0) ?? 0;

  const action = suggested.length
    ? { label: `Accept all ${suggested.length}`, a11y: `Accept all ${suggested.length} suggestions`, onPress: acceptAll }
    : !aiRan && askable.length > 1
      ? { label: thinking ? 'Sorting…' : 'Sort with AI', a11y: 'Sort the rest with AI', onPress: thinking ? undefined : startAi }
      : null;
  const group = { backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous' as const, overflow: 'hidden' as const };
  // The next place comes in from scale 0.96 and clear, 200 ms ease-out; reduced motion keeps only the fade.
  const cardIn = () => {
    'worklet';
    const t = { duration: motion.base, easing: OUT };
    return { initialValues: { opacity: 0, transform: [{ scale: reduce ? 1 : 0.96 }] }, animations: { opacity: withTiming(1, t), transform: [{ scale: withTiming(1, t) }] } };
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 10, paddingBottom: place ? 120 : insets.bottom + 24, paddingHorizontal: space.gutter, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {history.length ? <IconButton ios="arrow.uturn.backward" android="undo" label="Undo" onPress={undo} /> : <View style={{ width: 48 }} />}
          <Text variant="heading" accessibilityRole="header">
            Sort
          </Text>
          <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
        </View>

        {!place ? (
          <AllSorted before={before} places={total} categories={categories} />
        ) : (
          <>
            <InkCard>
              <InkFigure value={`${waiting.length} payment${waiting.length === 1 ? '' : 's'}`} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <Text variant="caption" color={c.heroSoft} style={{ flexShrink: 1 }}>
                  {cedi(waiting.reduce((n, e) => n + e.amount, 0))} · {Math.min(done + 1, total)} of {total}
                </Text>
                {action && (
                  <Pressable onPress={action.onPress} disabled={!action.onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={action.a11y} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 32, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: accent.sun, opacity: pressed || thinking ? 0.8 : 1 })}>
                    <Icon ios="sparkles" android="auto_awesome" size={14} color={accent.onSun} />
                    <Text variant="label" color={accent.onSun}>
                      {action.label}
                    </Text>
                  </Pressable>
                )}
              </View>
            </InkCard>

            <Animated.View
              key={place.key}
              entering={cardIn}
              // Filed: it fades away while the next one comes in.
              exiting={process.env.EXPO_OS === 'web' ? undefined : FadeOut.duration(motion.fast)}
              style={[group, { padding: 16, gap: 14 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="body" numberOfLines={1}>
                    {name}
                  </Text>
                  <Text variant="caption" soft numberOfLines={1}>
                    {place.items.length > 1 ? `${place.items.length} payments · ${span}` : span}
                    {canName && place.items.length > 1 ? '' : ` · ${paidFrom(place.items[0].source)}`}
                  </Text>
                </View>
                <Text variant="body" selectable>
                  {cedi(sum)}
                </Text>
              </View>

              {canName && (
                // 32h: a statement name nobody recognises gets a name of yours, once.
                <NameField key={place.merchant} merchant={place.merchant!} current={place.items[0].name} />
              )}

              {place.items.length > 1 ? (
                <View style={{ paddingHorizontal: 12, paddingVertical: 2, borderRadius: radius.md, backgroundColor: c.fill }}>
                  {place.items.slice(0, SHOWN).map((e, i) => (
                    <View key={e.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                      <Text variant="caption" soft>
                        {pretty(e.date)}
                      </Text>
                      <Text variant="label">{cedi(e.amount)}</Text>
                    </View>
                  ))}
                  {place.items.length > SHOWN && (
                    <Text variant="caption" soft style={{ paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.hairline }}>
                      +{place.items.length - SHOWN} more
                    </Text>
                  )}
                </View>
              ) : (
                message && (
                  <View style={{ padding: 12, gap: 4, borderRadius: radius.md, backgroundColor: c.fill }}>
                    <Text variant="micro" soft>
                      {message.sender} · {pretty(message.receivedAt.slice(0, 10))}
                    </Text>
                    <Text variant="caption" numberOfLines={4}>
                      {message.body}
                    </Text>
                  </View>
                )
              )}

              {/* Every category, the AI's pick first (ink, with a spark), then the usual ones, then the rest. A tap files it. */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {chips.map((k) => {
                  const ai = k.id === hintId;
                  return (
                    <Pressable
                      key={k.id}
                      onPress={() => file(k.id)}
                      hitSlop={4}
                      accessibilityRole="button"
                      accessibilityLabel={ai ? `File under ${k.label}, suggested` : `File under ${k.label}`}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: ai ? c.ink : pressed ? c.hairline : c.fill, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
                      {ai && <Icon ios="sparkles" android="auto_awesome" size={14} color={c.canvas} />}
                      <Text variant="label" color={ai ? c.canvas : c.ink}>
                        {k.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {place.gateway && place.items.length > 1 && (
                <Pressable onPress={oneByOne} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'flex-start', paddingVertical: 6 }}>
                  <Text variant="label" soft>
                    Different shops? Sort these one by one
                  </Text>
                </Pressable>
              )}
            </Animated.View>
          </>
        )}
      </ScrollView>

      {place && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, backgroundColor: c.canvas }}>
          <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', flexDirection: 'row', gap: 8 }}>
            <PressCard onPress={skip} accessibilityLabel="Skip for now" style={{ flex: 1, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="body">Skip</Text>
            </PressCard>
            {queue.length > 1 && (
              <PressCard onPress={restUnderOther} accessibilityLabel="Rest under Other" style={{ flex: 1, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="body">Rest under Other</Text>
              </PressCard>
            )}
          </View>
        </View>
      )}

      <Dialog
        open={asking}
        title="Sort with AI?"
        body="Place names and your notes go to TypeSafe. Never your texts or balances."
        confirmLabel="Sort them"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          updateSettings({ aiSortOk: true });
          sortWithAi();
        }}
      />
    </View>
  );
}

/**
 * 32h Name this place, inline on the card (K56): the name you'll recognise, kept for every
 * payment there from now on. Saved when you finish typing; the raw name from the texts stays
 * as the placeholder.
 */
function NameField({ merchant, current }: { merchant: string; current: string }) {
  const { c } = useTheme();
  const [value, setValue] = useState(current === titleCase(merchant) ? '' : current);
  const [focused, setFocused] = useState(false);
  const save = () => {
    setFocused(false);
    const v = value.trim();
    if (!v || v === current) return;
    namePlace(merchant, v);
    haptic.success();
  };
  return (
    <TextInput
      value={value}
      onChangeText={setValue}
      onFocus={() => setFocused(true)}
      onBlur={save}
      onSubmitEditing={save}
      placeholder="Name this place"
      placeholderTextColor={c.inkFaint}
      maxLength={40}
      autoCapitalize="words"
      enterKeyHint="done"
      accessibilityLabel={`Name this place. In texts: ${merchant}`}
      style={{ height: 52, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1, borderColor: focused ? c.ink : c.hairline, backgroundColor: c.surface, fontFamily: fonts.body, fontSize: 15, color: c.ink }}
    />
  );
}

// Still confetti for reduced motion (DESIGN.md › Confetti): [x, y, w, h, rotate, colour] on a 390-wide canvas, about one in three sun.
const stillConfetti: [number, number, number, number, number, 'sun' | 'ink' | 'faint'][] = [
  [70, 110, 14, 10, 20, 'sun'],
  [296, 96, 5, 16, -30, 'ink'],
  [90, 52, 10, 10, -15, 'faint'],
  [320, 140, 8, 8, 25, 'sun'],
  [44, 180, 5, 16, 10, 'faint'],
];

/**
 * 32f All sorted: the end of the deck. The mascot plays its entrance, then a small card drops in saying
 * where the money went (the three biggest categories, then "and N more") with a confetti
 * burst as it lands. One Done; Undo stays in the corner.
 */
function AllSorted({ before, places, categories }: { before: Expense[]; places: number; categories: Category[] }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wasWaiting = new Set(before.filter((e) => e.category === TO_SORT).map((e) => e.id));
  const filed = snapshot().expenses.filter((e) => wasWaiting.has(e.id) && e.category !== TO_SORT);
  const by = new Map<string, { count: number; sum: number }>();
  for (const e of filed) {
    const g = by.get(e.category) ?? { count: 0, sum: 0 };
    g.count++;
    g.sum += e.amount;
    by.set(e.category, g);
  }
  const groups = [...by.entries()].sort((a, b) => b[1].sum - a[1].sum);
  const shown = groups.slice(0, PEEK);
  const rest = groups.length - shown.length;
  const sum = filed.reduce((n, e) => n + e.amount, 0);
  // The mascot plays its own entrance; the card lands after it, from scale 0.96, 240 ms ease-out.
  const cardIn = () => {
    'worklet';
    const t = { duration: motion.move, easing: OUT };
    return {
      initialValues: { opacity: 0, transform: [{ translateY: reduce ? 0 : 12 }, { scale: reduce ? 1 : 0.96 }] },
      animations: {
        opacity: withDelay(LANDED_AT, withTiming(1, t)),
        transform: [{ translateY: withDelay(LANDED_AT, withTiming(0, t)) }, { scale: withDelay(LANDED_AT, withTiming(1, t)) }],
      },
    };
  };
  // Nothing was filed this time (opened with nothing waiting): not a celebration, just the fact.
  if (!filed.length)
    return (
      <View style={{ flex: 1 }}>
        <Animated.View entering={FadeIn.duration(motion.base)} style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}>
          <Mascot state="sleepy" size="xl" />
          <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
            Nothing to sort
          </Text>
        </Animated.View>
        <Button label="Done" onPress={() => goBack()} />
      </View>
    );
  return (
    <View style={{ flex: 1 }}>
      {reduce ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 240, alignSelf: 'center', width: 390 }} pointerEvents="none">
          {stillConfetti.map(([x, y, w, h, r, fill], i) => (
            <Animated.View
              key={i}
              entering={FadeIn.duration(motion.base)}
              style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 3, backgroundColor: fill === 'ink' ? c.ink : fill === 'faint' ? c.inkFaint : accent.sun, transform: [{ rotate: `${r}deg` }] }}
            />
          ))}
        </View>
      ) : (
        <Confetti origin={{ x: width / 2, y: insets.top + 260 }} delay={LANDED_AT} />
      )}
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}>
        <Mascot state="celebrate" size="lg" />
        <Animated.View entering={FadeIn.duration(motion.base).delay(160)} style={{ alignItems: 'center', gap: 4 }}>
          <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
            All sorted
          </Text>
          <Text variant="body" soft>
            {places} place{places === 1 ? '' : 's'} · {filed.length} payment{filed.length === 1 ? '' : 's'}
          </Text>
        </Animated.View>
        {shown.length > 0 && (
          <Animated.View entering={cardIn} style={{ alignSelf: 'stretch', marginTop: 8, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: c.surface }}>
            {shown.map(([id, g], i) => {
              const k = categoryOf(id, categories);
              return (
                <Animated.View
                  key={id}
                  entering={FadeIn.duration(motion.base).delay(LANDED_AT + 120 + i * 70)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
                  <CategoryIcon category={k} size={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body">{k.label}</Text>
                    <Text variant="caption" soft>
                      {g.count} payment{g.count === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <Text variant="body">{cedi(g.sum)}</Text>
                </Animated.View>
              );
            })}
            {rest > 0 && (
              <Animated.View entering={FadeIn.duration(motion.base).delay(LANDED_AT + 120 + PEEK * 70)} style={{ paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: c.hairline }}>
                <Text variant="caption" soft>
                  and {rest} more
                </Text>
              </Animated.View>
            )}
          </Animated.View>
        )}
        {filed.length > 0 && (
          <Animated.View entering={FadeIn.duration(motion.base).delay(LANDED_AT + 200)}>
            <Text variant="body">{cedi(sum)} filed</Text>
          </Animated.View>
        )}
      </View>
      <Button label="Done" onPress={() => goBack()} />
    </View>
  );
}


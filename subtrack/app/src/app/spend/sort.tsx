import { useState } from 'react';
import { Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeOut, useReducedMotion, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StatusScrim } from '@/components/aave';
import { useAmountsHidden } from '@/data/privacy';
import { Button } from '@/components/button';
import { CategoryIcon } from '@/components/category-icon';
import { Confetti } from '@/components/confetti';
import { Dialog } from '@/components/dialog';
import { paidFrom } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { BarFill } from '@/components/ink';
import { ScalePress } from '@/components/press-card';
import { Mascot } from '@/components/mascot';
import { Text } from '@/components/text';
import { Toggle } from '@/components/toggle';
import { showToast } from '@/components/toast';
import { askAi, noteAsked, useAiSuggest } from '@/data/ai-sort';
import { updateSettings, useSettings } from '@/data/settings';
import { inbox } from '@/data/sms-inbox';
import { categoryOf, fileExpense, fileMany, namePlace, restoreSpending, snapshot, useCategories, useToSort, type Category } from '@/data/spending';
import { hintFor, noteOf, withNotes } from '@/domain/ai-hint';
import { cedi } from '@/domain/money';
import { parseSms } from '@/domain/sms-parser';
import { idFor, isGateway, legacyId, myAmount, titleCase, TO_SORT, type Expense } from '@/domain/spending';
import { weekdayDate } from '@/domain/today';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { figure, group } from '@/screens/band-style';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius, space } from '@/theme/tokens';

const OUT = Easing.bezier(...motion.easing.out);
// Where unsorted places usually go now that people are filed on their own.
const LIKELY = ['groceries', 'eating-out', 'transfers', 'bills'];
// Categories the AI isn't offered (they're filed from the texts themselves).
const NOT_ASKED = new Set([TO_SORT, 'subscriptions', 'cash', 'fees']);
// How sure the AI must be to file a place without asking, and to show its guess at all
// (tried on real places: right picks came back at 0.44–0.62, guesses under 0.3).
const SURE = 0.5;
const GUESS = 0.25;
const GAP = 8;
const SHOWN = 3;
// Categories listed on the end screen's card.
const PEEK = 3;
// On the end screen: when the card lands and the confetti goes, counted from the coin appearing.
const LANDED_AT = 420;
const month = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });

/** A plain 24 glyph in a 44 hit area, as in the bar over the deck. */
function BarIcon({ ios, android, label, onPress }: { ios: 'xmark' | 'arrow.uturn.backward'; android: 'close' | 'undo'; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Icon ios={ios} android={android} size={22} color={c.aText} />
    </Pressable>
  );
}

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
 * 32 To sort (E11): one card per place, not per payment. Tap a category to pick it (the AI's guess
 * comes picked), then Next files every payment on the card there; with "Always file <place> here"
 * on (the default), future ones too, off files only these. Gateways (OVA, Paystack…) pay many different shops, so
 * they get no rule, and can be split into single payments. "Rest under Other" clears the tail.
 */
export default function ToSort() {
  'use no memo';
  useAmountsHidden(); // re-render when the mask, currency or rate change
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [gridW, setGridW] = useState(0);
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
  // The category picked on this card, and the places where "Always file here" was turned off (both by card key).
  const [picked, setPicked] = useState<{ key: string; id: string } | null>(null);
  const [once, setOnce] = useState<Set<string>>(new Set());
  const file = (category: string) => {
    if (!place) return;
    haptic.success();
    remember();
    // A place gets a rule (every payment there, now and later) unless you said only these; a gateway's payments are filed as they are.
    if (once.has(place.key) || place.gateway || !place.merchant || (place.items.length === 1 && split.has(place.merchant)))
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
    if (!picks) return showToast('AI isn’t available right now', { tone: 'error' });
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
  const pick = picked?.key === place?.key ? picked?.id : hintId;
  // Only a place with a rule to make gets the toggle (not a gateway, nor one sorted one by one).
  const canRule = !!place && !place.gateway && !!place.merchant && !split.has(place.merchant);
  const chips = [...lead.map((id) => categoryOf(id, categories)), ...categories.filter((k) => !lead.includes(k.id) && !NOT_ASKED.has(k.id))].filter((k, i, all) => all.findIndex((x) => x.id === k.id) === i);

  const name = place ? (place.gateway ? `Paid through ${titleCase(place.merchant!)}` : place.items[0].name) : '';
  const first = place?.items[place.items.length - 1];
  const span = place && place.items.length > 1 ? (month(first!.date) === month(place.items[0].date) ? month(first!.date) : `${month(first!.date)} – ${month(place.items[0].date)}`) : place ? weekdayDate(place.items[0].date) : '';
  const sum = place?.items.reduce((n, e) => n + e.amount, 0) ?? 0;

  const action = suggested.length
    ? { label: `Accept all ${suggested.length}`, a11y: `Accept all ${suggested.length} suggestions`, onPress: acceptAll }
    : !aiRan && askable.length > 1
      ? { label: thinking ? 'Sorting…' : 'Sort with AI', a11y: 'Sort the rest with AI', onPress: thinking ? undefined : startAi }
      : null;
  // The next place comes in from scale 0.96 and clear, 200 ms ease-out; reduced motion keeps only the fade.
  const cardIn = () => {
    'worklet';
    const t = { duration: motion.base, easing: OUT };
    return { initialValues: { opacity: 0, transform: [{ scale: reduce ? 1 : 0.96 }] }, animations: { opacity: withTiming(1, t), transform: [{ scale: withTiming(1, t) }] } };
  };
  const textBtn = (label: string, a11y: string, onPress: () => void) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} hitSlop={12} style={({ pressed }) => ({ height: 44, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
      <Text variant="body" color={c.aText2} style={{ fontSize: 14, lineHeight: 18 }}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 4, paddingBottom: place ? (canRule ? 210 : 150) : insets.bottom + 24, paddingHorizontal: space.gutter, gap: 16 }}>
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', minWidth: 88 }}>
              <BarIcon ios="xmark" android="close" label="Close" onPress={() => goBack()} />
              {history.length > 0 && <BarIcon ios="arrow.uturn.backward" android="undo" label="Undo" onPress={undo} />}
            </View>
            <Text variant="body" color={c.aText2} accessibilityRole="header" style={{ fontSize: 14, lineHeight: 18 }}>
              {place ? `${Math.min(done + 1, total)} of ${total}` : 'Sort'}
            </Text>
            <View style={{ minWidth: 88, alignItems: 'flex-end' }}>{place ? textBtn('Later', 'Skip for now', skip) : null}</View>
          </View>
          {place && (
            <View accessible accessibilityLabel={`${done} of ${total} sorted`} style={{ height: 4, borderRadius: 2, backgroundColor: c.aFill, overflow: 'hidden' }}>
              <BarFill value={total ? done / total : 0} height={4} color={c.aInk} />
            </View>
          )}
        </View>

        {!place ? (
          <AllSorted before={before} places={total} categories={categories} />
        ) : (
          <Animated.View
            key={place.key}
            entering={cardIn}
            // Filed: it fades away while the next one comes in.
            exiting={process.env.EXPO_OS === 'web' ? undefined : FadeOut.duration(motion.fast)}
            style={{ gap: 14 }}>
            <View accessible accessibilityLabel={`${name}, ${cedi(sum)}`} style={{ backgroundColor: c.aBand, borderRadius: radius.xl, borderCurve: 'continuous', paddingVertical: 28, paddingHorizontal: 20, alignItems: 'center', gap: 6 }}>
              <Text variant="body" color={c.aBandText} numberOfLines={1} style={{ fontSize: 17, lineHeight: 22 }}>
                {name}
              </Text>
              <Text variant="caption" color={c.aBandText2} numberOfLines={1} style={{ fontSize: 12, lineHeight: 16 }}>
                {place.items.length > 1 ? `${place.items.length} payments · ${span}` : span}
                {canName && place.items.length > 1 ? '' : ` · ${paidFrom(place.items[0].source)}`}
              </Text>
              <Text color={c.aBandText} selectable numberOfLines={1} style={[figure(cedi(sum)), { marginTop: 8 }]}>
                {cedi(sum)}
              </Text>
              <Text variant="caption" color={c.aBandText2} style={{ fontSize: 12, lineHeight: 16 }}>
                {waiting.length} payment{waiting.length === 1 ? '' : 's'} to sort · {cedi(waiting.reduce((n, e) => n + e.amount, 0))}
              </Text>
            </View>

            {action && (
              <Pressable
                onPress={action.onPress}
                disabled={!action.onPress}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={action.a11y}
                style={({ pressed }) => ({
                  alignSelf: 'center',
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  height: 36,
                  paddingHorizontal: 16,
                  borderRadius: radius.pill,
                  backgroundColor: c.aVioletSoft,
                  opacity: pressed || thinking ? 0.7 : 1,
                })}>
                <Icon ios="sparkles" android="auto_awesome" size={14} color={c.aVioletText} />
                <Text variant="body" color={c.aVioletText} style={{ fontSize: 14, lineHeight: 18 }}>
                  {action.label}
                </Text>
              </Pressable>
            )}

            {canName && (
              // 32h: a statement name nobody recognises gets a name of yours, once.
              <NameField key={place.merchant} merchant={place.merchant!} current={place.items[0].name} />
            )}

            {place.items.length > 1 ? (
              // Flat rows with hairlines, no box.
              <View style={{ paddingHorizontal: 4 }}>
                {place.items.slice(0, SHOWN).map((e, i) => (
                  <View key={e.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline }}>
                    <Text variant="caption" color={c.aText2}>
                      {weekdayDate(e.date)}
                    </Text>
                    <Text variant="body" color={c.aText} style={{ fontSize: 13, lineHeight: 18 }}>
                      {cedi(e.amount)}
                    </Text>
                  </View>
                ))}
                {place.items.length > SHOWN && (
                  <Text variant="caption" color={c.aText3} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.aHairline }}>
                    +{place.items.length - SHOWN} more
                  </Text>
                )}
              </View>
            ) : (
              message && (
                <View style={[group(c), { padding: 16, gap: 6 }]}>
                  <Text variant="caption" color={c.aText3} style={{ fontSize: 12, lineHeight: 16 }}>
                    {message.sender} · {weekdayDate(message.receivedAt.slice(0, 10))}
                  </Text>
                  <Text variant="bodyRegular" color={c.aText2} numberOfLines={4} style={{ fontSize: 14, lineHeight: 20 }}>
                    {message.body}
                  </Text>
                </View>
              )
            )}

            <Text variant="body" color={c.aText} style={{ textAlign: 'center', marginTop: 4 }}>
              What was it?
            </Text>
            {/* Every category as a tile, the AI's pick first (with a spark), then the usual ones, then the rest. A tap picks it (violet); Next files it. */}
            {/* Three equal columns across the full width (from the grid's measured width); the last row starts on the left. */}
            <View onLayout={(ev) => setGridW(ev.nativeEvent.layout.width)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: GAP }}>
              {chips.map((k) => {
                const ai = k.id === hintId;
                const on = k.id === pick;
                return (
                  <ScalePress
                    key={k.id}
                    onPress={() => {
                      haptic.select();
                      setPicked({ key: place.key, id: k.id });
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={ai ? `${k.label}, suggested` : k.label}
                    // The 1.5 border is always there (a hairline when off) so picking doesn't shift the tile.
                    style={{
                      width: gridW ? (gridW - 2 * GAP) / 3 : '31%',
                      height: 72,
                      gap: 6,
                      alignItems: 'center',
                      justifyContent: 'center',
                      paddingHorizontal: 6,
                      borderRadius: 16,
                      borderCurve: 'continuous',
                      borderWidth: 1.5,
                      borderColor: on ? c.aViolet : c.aHairline,
                      backgroundColor: on ? c.aVioletSoft : 'transparent',
                    }}>
                    <Icon ios={(ai ? 'sparkles' : k.ios) as never} android={(ai ? 'auto_awesome' : k.android) as never} size={18} color={on || ai ? c.aVioletText : c.aText} />
                    <Text variant="body" color={on || ai ? c.aVioletText : c.aText} numberOfLines={1} style={{ fontSize: 13, lineHeight: 18 }}>
                      {k.label}
                    </Text>
                  </ScalePress>
                );
              })}
            </View>

            {queue.length > 1 && textBtn('Rest under Other', 'File the rest under Other', restUnderOther)}

            {place.gateway && place.items.length > 1 && (
              <Pressable onPress={oneByOne} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center', paddingVertical: 6 }}>
                <Text variant="body" color={c.aVioletText} style={{ fontSize: 14, lineHeight: 18 }}>
                  Different shops? Sort these one by one
                </Text>
              </Pressable>
            )}
          </Animated.View>
        )}
      </ScrollView>
      <StatusScrim />

      {place && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, backgroundColor: c.aCanvas }}>
          <View style={{ width: '100%', maxWidth: layout.maxWidth - space.gutter * 2, alignSelf: 'center', gap: 12 }}>
            {canRule && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, paddingHorizontal: 4 }}>
                <Text variant="body" color={c.aText} numberOfLines={1} style={{ flex: 1 }}>
                  Always file {name} here
                </Text>
                <Toggle
                  aave
                  value={!once.has(place.key)}
                  label={`Always file ${name} here`}
                  onChange={(v) =>
                    setOnce((prev) => {
                      const next = new Set(prev);
                      if (v) next.delete(place.key);
                      else next.add(place.key);
                      return next;
                    })
                  }
                />
              </View>
            )}
            <Button tone="aInk" label="Next" disabled={!pick} onPress={() => pick && file(pick)} />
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
      placeholderTextColor={c.aText3}
      cursorColor={c.aViolet}
      selectionColor={c.aViolet}
      maxLength={40}
      autoCapitalize="words"
      enterKeyHint="done"
      accessibilityLabel={`Name this place. In texts: ${merchant}`}
      style={{ height: 52, paddingHorizontal: 18, borderRadius: radius.pill, borderWidth: 1.5, borderColor: focused ? c.aViolet : c.aHairline, backgroundColor: c.aCanvas, fontFamily: fonts.body, fontSize: 15, color: c.aText }}
    />
  );
}

// Still confetti for reduced motion (DESIGN.md › Confetti): [x, y, w, h, rotate, colour] on a 390-wide canvas, about one in three accent.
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
  'use no memo';
  useAmountsHidden(); // re-render when the mask, currency or rate change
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
    g.sum += myAmount(e);
    by.set(e.category, g);
  }
  const groups = [...by.entries()].sort((a, b) => b[1].sum - a[1].sum);
  const shown = groups.slice(0, PEEK);
  const rest = groups.length - shown.length;
  const sum = filed.reduce((n, e) => n + myAmount(e), 0);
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
          <Text color={c.aText} accessibilityRole="header" style={{ textAlign: 'center', fontFamily: fonts.body, fontSize: 28, lineHeight: 34, letterSpacing: -1 }}>
            Nothing to sort
          </Text>
        </Animated.View>
        <Button tone="aInk" label="Done" onPress={() => goBack()} />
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
              style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 3, backgroundColor: fill === 'ink' ? c.aText : fill === 'faint' ? c.aText3 : c.aViolet, transform: [{ rotate: `${r}deg` }] }}
            />
          ))}
        </View>
      ) : (
        <Confetti origin={{ x: width / 2, y: insets.top + 260 }} delay={LANDED_AT} />
      )}
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}>
        <Mascot state="celebrate" size="lg" />
        <Animated.View entering={FadeIn.duration(motion.base).delay(160)} style={{ alignItems: 'center', gap: 4 }}>
          <Text color={c.aText} accessibilityRole="header" style={{ textAlign: 'center', fontFamily: fonts.body, fontSize: 28, lineHeight: 34, letterSpacing: -1 }}>
            All sorted
          </Text>
          <Text variant="body" color={c.aText2}>
            {places} place{places === 1 ? '' : 's'} · {filed.length} payment{filed.length === 1 ? '' : 's'}
          </Text>
        </Animated.View>
        {shown.length > 0 && (
          <Animated.View entering={cardIn} style={{ alignSelf: 'stretch', marginTop: 8, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: c.aSurface }}>
            {shown.map(([id, g], i) => {
              const k = categoryOf(id, categories);
              return (
                <Animated.View
                  key={id}
                  entering={FadeIn.duration(motion.base).delay(LANDED_AT + 120 + i * 70)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.aHairline }}>
                  <CategoryIcon category={k} size={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="body" color={c.aText}>
                      {k.label}
                    </Text>
                    <Text variant="caption" color={c.aText2}>
                      {g.count} payment{g.count === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <Text variant="body" color={c.aText}>
                    {cedi(g.sum)}
                  </Text>
                </Animated.View>
              );
            })}
            {rest > 0 && (
              <Animated.View entering={FadeIn.duration(motion.base).delay(LANDED_AT + 120 + PEEK * 70)} style={{ paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: c.aHairline }}>
                <Text variant="caption" color={c.aText2}>
                  and {rest} more
                </Text>
              </Animated.View>
            )}
          </Animated.View>
        )}
        {filed.length > 0 && (
          <Animated.View entering={FadeIn.duration(motion.base).delay(LANDED_AT + 200)}>
            <Text variant="body" color={c.aText}>
              {cedi(sum)} filed
            </Text>
          </Animated.View>
        )}
      </View>
      <Button tone="aInk" label="Done" onPress={() => goBack()} />
    </View>
  );
}

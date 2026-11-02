import { useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOutUp, SlideInRight, useReducedMotion, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Confetti } from '@/components/confetti';
import { CategoryIcon } from '@/components/category-icon';
import { paidFrom } from '@/components/expense-row';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Mascot } from '@/components/mascot';
import { Text } from '@/components/text';
import { Dialog } from '@/components/dialog';
import { showToast } from '@/components/toast';
import { askAi, noteAsked, useAiSuggest } from '@/data/ai-sort';
import { updateSettings, useSettings } from '@/data/settings';
import { inbox } from '@/data/sms-inbox';
import { hintFor, noteOf, withNotes } from '@/domain/ai-hint';
import { categoryOf, fileExpense, fileMany, restoreSpending, snapshot, useCategories, useToSort, type Category } from '@/data/spending';
import { cedi } from '@/domain/money';
import { parseSms } from '@/domain/sms-parser';
import { idFor, isGateway, titleCase, TO_SORT, type Expense } from '@/domain/spending';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, layout, motion, radius, space } from '@/theme/tokens';

// Where unsorted places usually go now that people are filed on their own.
const LIKELY = ['groceries', 'eating-out', 'transfers', 'bills'];
// Categories the AI isn't offered (they're filed from the texts themselves).
const NOT_ASKED = new Set([TO_SORT, 'subscriptions', 'cash', 'fees']);
// How sure the AI must be to file a place without asking, and to show its guess at all
// (tried on real places: right picks came back at 0.44–0.62, guesses under 0.3).
const SURE = 0.5;
const GUESS = 0.25;
const SHOWN = 3;
// Places shown on the start step's top card.
const PEEK = 3;
// The deck settles on the start step: the top card lands, then the two behind fan out.
const CARD_IN = motion.surface + 140;
const FAN_AT = 180;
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
        return t && idFor(t) === oneId;
      })
    : undefined;

  const remember = () => setHistory((h) => [...h, snapshot()]);
  const file = (category: string) => {
    if (!place) return;
    haptic.success();
    remember();
    // A place gets a rule (every payment there, now and later); a gateway's payments are filed as they are.
    if (place.gateway || !place.merchant || place.items.length === 1 && split.has(place.merchant)) fileMany(place.items.map((e) => e.id), category);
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
  // The AI goes first: the screen opens on a start step whenever it could help.
  const [started, setStarted] = useState(false);
  const askable = queue.map((k) => live.get(k)!).filter((p) => !p.gateway && p.merchant && !split.has(p.merchant) && !(p.merchant in suggest));
  const suggested = queue.map((k) => live.get(k)!).filter((p) => p.merchant && !split.has(p.merchant) && suggest[p.merchant]);
  const sortWithAi = async () => {
    setThinking(true);
    const choices = categories.filter((k) => !NOT_ASKED.has(k.id)).map((k) => ({ id: k.id, label: k.label }));
    // The note you typed when paying is the one part of a text that helps; nothing else is sent.
    const notes = new Map<string, string | undefined>();
    for (const m of inbox()) {
      const t = parseSms(m.sender, m.body, m.receivedAt);
      if (t) notes.set(idFor(t), noteOf(m.body));
    }
    const picks = await askAi(
      askable.slice(0, 60).map((p) => ({ name: p.merchant!, hint: withNotes(hintFor(p.items), p.items.map((e) => notes.get(e.id))) })),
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
    noteAsked(picks.map((x) => x.place), guessed);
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
  const lead = [...(hintId ? [hintId] : []), ...LIKELY];
  const chips = [...lead.map((id) => categoryOf(id, categories)), ...categories.filter((k) => !lead.includes(k.id) && !NOT_ASKED.has(k.id))].filter((k, i, all) => all.findIndex((x) => x.id === k.id) === i);

  const name = place ? (place.gateway ? `Paid through ${titleCase(place.merchant!)}` : place.items[0].name) : '';
  const first = place?.items[place.items.length - 1];
  const span = place && place.items.length > 1 ? (month(first!.date) === month(place.items[0].date) ? month(first!.date) : `${month(first!.date)} – ${month(place.items[0].date)}`) : place ? pretty(place.items[0].date) : '';
  const sum = place?.items.reduce((n, e) => n + e.amount, 0) ?? 0;

  if (!started && !aiRan && askable.length > 1)
    return (
      <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24, paddingHorizontal: space.gutter }}>
        <View style={{ alignItems: 'flex-start' }}>
          <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
        </View>
        <View style={{ gap: 6, paddingTop: 12 }}>
          <Text variant="title" accessibilityRole="header">
            {`${places.length} places\nto sort.`}
          </Text>
          <Text variant="body" soft>
            {waiting.length} payments · {cedi(waiting.reduce((n, e) => n + e.amount, 0))}
          </Text>
        </View>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <DeckPeek places={queue.map((k) => live.get(k)!)} />
        </View>
        <View style={{ gap: 14, alignItems: 'center' }}>
          <View style={{ alignSelf: 'stretch' }}>
            <Button
              label="Sort with AI"
              icon={{ ios: 'sparkles', android: 'auto_awesome' }}
              onPress={() => {
                setStarted(true);
                startAi();
              }}
            />
          </View>
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setStarted(true)}>
            <Text variant="label" soft style={{ fontSize: 15 }}>
              Sort them myself
            </Text>
          </Pressable>
        </View>
      </View>
    );

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 8, paddingBottom: insets.bottom + 20, paddingHorizontal: space.gutter, gap: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
          {place && (
            <View style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.solid }}>
              <Text variant="label" color={accent.sun}>
                {Math.min(done + 1, total)} of {total}
              </Text>
            </View>
          )}
          {history.length ? <IconButton ios="arrow.uturn.backward" android="undo" label="Undo" onPress={undo} /> : <View style={{ width: 48 }} />}
        </View>

        {!place ? (
          <AllSorted before={before} places={total} categories={categories} />
        ) : (
          <>
            <Text variant="heading" accessibilityRole="header" style={{ fontSize: 24, lineHeight: 30 }}>
              {place.items.length > 1 ? 'Where did these go?' : 'Where did this go?'}
            </Text>
            {suggested.length > 0 && (
              <Pressable
                onPress={acceptAll}
                accessibilityRole="button"
                accessibilityLabel={`Accept all ${suggested.length} suggestions`}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: accent.sun, borderWidth: border.width, borderColor: accent.lineOnAccent, opacity: pressed ? 0.85 : 1 })}>
                <Icon ios="sparkles" android="auto_awesome" size={18} color={accent.onAccent} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text variant="label" color={accent.onAccent} style={{ fontSize: 14 }}>
                    {suggested.length} suggestion{suggested.length === 1 ? '' : 's'} ready
                  </Text>
                </View>
                <View style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: accent.onAccent }}>
                  <Text variant="label" color={accent.sun} style={{ fontSize: 13 }}>
                    Accept all
                  </Text>
                </View>
              </Pressable>
            )}
            {!aiRan && askable.length > 1 && (
              <Pressable
                onPress={thinking ? undefined : startAi}
                accessibilityRole="button"
                accessibilityLabel="Sort the rest with AI"
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: pressed ? c.paper2 : c.surface, borderWidth: border.soft, borderColor: c.line, opacity: thinking ? 0.6 : 1 })}>
                <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: accent.grape, borderWidth: 1, borderColor: accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon ios="sparkles" android="auto_awesome" size={15} color={accent.onAccent} />
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <Text variant="label" style={{ fontSize: 14 }}>
                    {thinking ? 'Sorting…' : 'Sort the rest with AI'}
                  </Text>
                </View>
                <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />
              </Pressable>
            )}

            <View style={{ flex: 1, minHeight: 280, justifyContent: 'center' }}>
              {queue.length > 2 && <View style={{ position: 'absolute', left: 8, right: 8, top: '18%', bottom: '14%', borderRadius: radius.lg, backgroundColor: accent.sky, borderWidth: border.width, borderColor: accent.lineOnAccent, transform: [{ rotate: '-4deg' }] }} />}
              {queue.length > 1 && <View style={{ position: 'absolute', left: 8, right: 8, top: '20%', bottom: '12%', borderRadius: radius.lg, backgroundColor: accent.bubble, borderWidth: border.width, borderColor: accent.lineOnAccent, transform: [{ rotate: '3deg' }] }} />}
              <Animated.View
                key={place.key}
                entering={SlideInRight.duration(motion.move)}
                // Filed: it lifts away (as if put in a folder) while the next one slides in.
                exiting={process.env.EXPO_OS === 'web' ? undefined : FadeOutUp.duration(180)}
                style={{ padding: 18, gap: 12, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: border.width, borderColor: c.line, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}` }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.paper2, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon ios={place.gateway ? 'creditcard' : 'storefront'} android={place.gateway ? 'credit_card' : 'storefront'} size={22} color={c.ink} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="heading" numberOfLines={1}>
                      {name}
                    </Text>
                    <Text variant="detail" soft numberOfLines={1}>
                      {place.items.length > 1 ? `${place.items.length} payments · ${span}` : span} · {paidFrom(place.items[0].source)}
                    </Text>
                  </View>
                </View>
                <Text variant="display" selectable>
                  {cedi(sum)}
                </Text>
                {place.items.length > 1 ? (
                  <View style={{ paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: c.paper2 }}>
                    {place.items.slice(0, SHOWN).map((e, i) => (
                      <View key={e.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7, borderTopWidth: i ? 1 : 0, borderTopColor: c.inkFaint }}>
                        <Text variant="detail" soft>
                          {pretty(e.date)}
                        </Text>
                        <Text variant="label">{cedi(e.amount)}</Text>
                      </View>
                    ))}
                    {place.items.length > SHOWN && (
                      <Text variant="detail" soft style={{ paddingVertical: 7, borderTopWidth: 1, borderTopColor: c.inkFaint }}>
                        +{place.items.length - SHOWN} more
                      </Text>
                    )}
                  </View>
                ) : (
                  message && (
                    <View style={{ padding: 12, gap: 4, borderRadius: radius.sm, backgroundColor: c.paper2 }}>
                      <Text variant="label" soft style={{ fontSize: 11 }}>
                        From {message.sender} · {pretty(message.receivedAt.slice(0, 10))}
                      </Text>
                      <Text variant="detail" numberOfLines={4}>
                        {message.body}
                      </Text>
                    </View>
                  )
                )}
              </Animated.View>
            </View>

            <Animated.View entering={FadeIn.duration(motion.base)} style={{ gap: 10 }}>
              <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
                {place.items.length > 1 ? `FILE ALL ${place.items.length} UNDER` : 'FILE IT UNDER'}
              </Text>
              {/* Every category in one row that scrolls sideways: the AI's pick first, then the usual ones, then the rest. */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.gutter }} contentContainerStyle={{ gap: 8, paddingHorizontal: space.gutter }}>
                {chips.map((k) => {
                  const ai = k.id === hintId;
                  return (
                    <Pressable
                      key={k.id}
                      onPress={() => file(k.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`File under ${k.label}`}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingLeft: 8, paddingRight: 14, borderRadius: 999, backgroundColor: ai ? accent.sun : pressed ? c.paper2 : c.surface, borderWidth: ai ? border.width : border.soft, borderColor: ai ? accent.lineOnAccent : c.line, opacity: pressed && ai ? 0.85 : 1 })}>
                      <CategoryIcon category={k} size={26} />
                      <Text variant="label" color={ai ? accent.onAccent : undefined} style={{ fontSize: 14 }}>
                        {k.label}
                      </Text>
                      {ai && <Icon ios="sparkles" android="auto_awesome" size={14} color={accent.onAccent} />}
                    </Pressable>
                  );
                })}
              </ScrollView>
              {place.gateway && place.items.length > 1 && (
                <Pressable onPress={oneByOne} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: border.soft, borderColor: c.line }}>
                  <View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: c.paper2, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon ios="list.bullet" android="list" size={14} color={c.ink} />
                  </View>
                  <Text variant="label" style={{ flex: 1, fontSize: 14 }}>
                    Different shops? Sort these one by one
                  </Text>
                </Pressable>
              )}
              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 28 }}>
                <Pressable onPress={skip} accessibilityRole="button" hitSlop={8} style={{ paddingVertical: 10 }}>
                  <Text variant="label" soft style={{ fontSize: 15 }}>
                    Skip for now
                  </Text>
                </Pressable>
                {queue.length > 1 && (
                  <Pressable onPress={restUnderOther} accessibilityRole="button" hitSlop={8} style={{ paddingVertical: 10 }}>
                    <Text variant="label" soft style={{ fontSize: 15 }}>
                      Rest under Other
                    </Text>
                  </Pressable>
                )}
              </View>
            </Animated.View>
          </>
        )}
      </ScrollView>
      <Dialog
        open={asking}
        title="Sort with AI?"
        body="Place names, a rough pattern (like “4 payments, about monthly”) and any note you typed when paying go to TypeSafe to suggest a category. Never your texts, exact amounts, balances or people."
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
 * The deck before you start sorting: the top card lists the first places waiting (busiest
 * first) and the two behind it hint at the rest. The top card drops in and settles, then the
 * back cards fan out from under it; the rows fade in one after another.
 */
function DeckPeek({ places }: { places: Place[] }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const shown = places.slice(0, PEEK);
  const rest = places.length - shown.length;
  const spanOf = (p: Place) => {
    const first = p.items[p.items.length - 1];
    if (p.items.length === 1) return pretty(first.date);
    const a = month(first.date);
    const b = month(p.items[0].date);
    return `${p.items.length} payments · ${a === b ? a : `${a} – ${b}`}`;
  };
  const settle = { duration: CARD_IN, dampingRatio: 0.75 };
  const topIn = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: reduce ? 0 : 40 }, { scale: reduce ? 1 : 0.94 }] },
      animations: {
        opacity: withTiming(1, { duration: motion.base }),
        transform: [{ translateY: withSpring(0, settle) }, { scale: withSpring(1, settle) }],
      },
    };
  };
  const fan = (deg: number, dy: number) => () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: reduce ? dy : 0 }, { rotate: reduce ? `${deg}deg` : '0deg' }] },
      animations: {
        opacity: withDelay(FAN_AT, withTiming(1, { duration: motion.fast })),
        transform: [{ translateY: withDelay(FAN_AT, withSpring(dy, settle)) }, { rotate: withDelay(FAN_AT, withSpring(`${deg}deg`, settle)) }],
      },
    };
  };
  // The entering animation only plays the way in; where each back card rests is in its style.
  const back = (deg: number, dy: number) => ({ position: 'absolute' as const, left: 14, right: 14, top: 0, bottom: 0, borderRadius: radius.lg, backgroundColor: c.paper2, borderWidth: border.width, borderColor: c.line, transform: [{ translateY: dy }, { rotate: `${deg}deg` }] });
  return (
    <View accessibilityLabel={`${shown.map((p) => p.items[0].name).join(', ')}${rest > 0 ? ` and ${rest} more places` : ''}`}>
      <Animated.View entering={fan(-4, 16)} style={back(-4, 16)} />
      <Animated.View entering={fan(3, 12)} style={back(3, 12)} />
      <Animated.View entering={topIn} style={{ paddingHorizontal: 18, paddingVertical: 8, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: border.width, borderColor: c.line, boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}` }}>
        {shown.map((p, i) => (
          <Animated.View key={p.key} entering={FadeIn.duration(motion.base).delay(FAN_AT + i * 70)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: c.inkFaint }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.paper2, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios={p.gateway ? 'creditcard' : 'storefront'} android={p.gateway ? 'credit_card' : 'storefront'} size={20} color={c.ink} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="name" numberOfLines={1} style={{ fontSize: 15 }}>
                {p.gateway ? `Paid through ${titleCase(p.merchant!)}` : p.items[0].name}
              </Text>
              <Text variant="detail" soft numberOfLines={1} style={{ fontSize: 12 }}>
                {spanOf(p)}
              </Text>
            </View>
            <Text variant="name" style={{ fontSize: 16 }}>
              {cedi(p.items.reduce((n, e) => n + e.amount, 0))}
            </Text>
          </Animated.View>
        ))}
        {rest > 0 && (
          <Animated.View entering={FadeIn.duration(motion.base).delay(FAN_AT + PEEK * 70)} style={{ paddingTop: 12, paddingBottom: 8, borderTopWidth: 1, borderTopColor: c.inkFaint }}>
            <Text variant="detail" soft>
              +{rest} more place{rest === 1 ? '' : 's'}
            </Text>
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}

// Still confetti around the coin, for reduced motion: [x, y, w, h, rotate, colour] on a 390-wide canvas.
const stillConfetti: [number, number, number, number, number, string][] = [
  [70, 110, 16, 20, 20, accent.sun],
  [296, 96, 18, 15, -30, accent.tomato],
  [90, 52, 14, 20, -15, accent.bubble],
  [320, 140, 18, 14, 25, accent.grape],
  [44, 180, 17, 11, 10, accent.sky],
];

/**
 * 32f All sorted: the end of the deck. The coin pops in, then a small card drops in saying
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
  const settle = { duration: motion.surface + 140, dampingRatio: 0.75 };
  const coinIn = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ scale: reduce ? 1 : 0.8 }] },
      animations: { opacity: withTiming(1, { duration: motion.base }), transform: [{ scale: withSpring(1, { duration: motion.surface + 100, dampingRatio: 0.6 }) }] },
    };
  };
  const cardIn = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: reduce ? 0 : 40 }, { scale: reduce ? 1 : 0.94 }] },
      animations: {
        opacity: withDelay(LANDED_AT, withTiming(1, { duration: motion.base })),
        transform: [{ translateY: withDelay(LANDED_AT, withSpring(0, settle)) }, { scale: withDelay(LANDED_AT, withSpring(1, settle)) }],
      },
    };
  };
  return (
    <View style={{ flex: 1 }}>
      {reduce ? (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 240, alignSelf: 'center', width: 390 }} pointerEvents="none">
          {stillConfetti.map(([x, y, w, h, r, fill], i) => (
            <Animated.View key={i} entering={FadeIn.duration(motion.base)} style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 3, backgroundColor: fill, borderWidth: 2, borderColor: c.line, transform: [{ rotate: `${r}deg` }] }} />
          ))}
        </View>
      ) : (
        <Confetti origin={{ x: width / 2, y: insets.top + 260 }} delay={LANDED_AT} />
      )}
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}>
        <Animated.View entering={coinIn}>
          <Mascot state="celebrate" size="lg" />
        </Animated.View>
        <Animated.View entering={FadeIn.duration(motion.base).delay(160)} style={{ alignItems: 'center', gap: 4 }}>
          <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
            All sorted
          </Text>
          <Text variant="body" soft>
            {places} place{places === 1 ? '' : 's'} · {filed.length} payment{filed.length === 1 ? '' : 's'}
          </Text>
        </Animated.View>
        {shown.length > 0 && (
          <Animated.View entering={cardIn} style={{ alignSelf: 'stretch', marginTop: 8, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: border.soft, borderColor: c.line }}>
            {shown.map(([id, g], i) => {
              const k = categoryOf(id, categories);
              return (
                <Animated.View key={id} entering={FadeIn.duration(motion.base).delay(LANDED_AT + 120 + i * 70)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.inkFaint }}>
                  <CategoryIcon category={k} size={36} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="name" style={{ fontSize: 15 }}>
                      {k.label}
                    </Text>
                    <Text variant="detail" soft style={{ fontSize: 12 }}>
                      {g.count} payment{g.count === 1 ? '' : 's'}
                    </Text>
                  </View>
                  <Text variant="name" style={{ fontSize: 15 }}>
                    {cedi(g.sum)}
                  </Text>
                </Animated.View>
              );
            })}
            {rest > 0 && (
              <Animated.View entering={FadeIn.duration(motion.base).delay(LANDED_AT + 120 + PEEK * 70)} style={{ paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: c.inkFaint }}>
                <Text variant="detail" soft>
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

import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, interpolate, interpolateColor, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

import { useAmountsHidden } from '@/data/privacy';
import { APill } from '@/components/aave';
import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { pendingWasOneTime } from '@/data/spending';
import { addSubscription, removeSubscription, resolvePending, restorePending, usePending, type Pending } from '@/data/store';
import { showToast } from '@/components/toast';
import { useToday } from '@/data/today';
import { cedi, monthlyEquivalent } from '@/domain/money';
import { freeUntil } from '@/domain/trials';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius, space } from '@/theme/tokens';
import { BarIcon, Pill, Pinned } from '@/screens/band';
import { figureAt } from '@/screens/band-style';

const out = Easing.bezier(...motion.easing.out);
const COMMIT_X = 110;
const FLICK = 110; // px/s, roughly the 0.11 px/ms flick threshold from the motion spec
const BAND_AT = 140;
const OFFSCREEN = 520;
// A decided card leaves in 220ms; the next one comes up from 0.96 in 200ms.
const LEAVE = 220;
const ENTER = 200;

/** Past BAND_AT the card moves at 35% of the finger: rubber-band resistance. */
const band = (x: number) => {
  'worklet';
  const a = Math.abs(x);
  return Math.sign(x) * (a < BAND_AT ? a : BAND_AT + (a - BAND_AT) * 0.35);
};
const cycleWord = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' } as const;
const every = { weekly: 'every week', monthly: 'every month', yearly: 'every year' } as const;
const seenTimes = (n: number) => (n === 1 ? 'seen once' : n === 2 ? 'seen twice' : `seen ${n} times`);

/** What's on the dark card: the plan, its amount, a free trial's terms, and the message it was found in. */
function CardBody({ item }: { item: Pending }) {
  'use no memo'; // cedi() reads the mask, currency and rate at call time
  useAmountsHidden(); // re-render when the mask, currency or rate change
  const { c } = useTheme();
  const today = useToday();
  // "MobileMoney · 3 Nov": sender on the left, date on the right.
  const [from, when] = item.evidence.from.split(' · ');
  const free = !!item.trial && !(item.amount > 0);
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <BrandIcon slug={item.brand} label={item.name} size={52} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text color={c.aBandText} numberOfLines={1} style={{ fontFamily: fonts.body, fontSize: 20, lineHeight: 26 }}>
            {item.name}
          </Text>
          <Text variant="caption" color={c.aBandText2} numberOfLines={1}>
            {item.trial ? cycleWord[item.cycle] : `${cycleWord[item.cycle]} · ${seenTimes(item.seen)}`}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 }}>
        <Text color={c.aBandText} style={figureAt(44)} numberOfLines={1}>
          {free ? 'Free' : cedi(item.amount)}
        </Text>
        {!free && (
          <Text variant="body" color={c.aBandText2}>
            {item.trial ? 'after the trial' : every[item.cycle]}
          </Text>
        )}
      </View>
      {item.trial ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14, backgroundColor: c.aBandFill, borderRadius: radius.md, borderCurve: 'continuous' }}>
          <Icon ios="hourglass" android="hourglass_empty" size={18} color={c.aViolet} />
          <Text variant="body" color={c.aViolet} style={{ flex: 1 }}>
            {freeUntil(item.trial, today, false, item.amount > 0)}
          </Text>
        </View>
      ) : null}
      {item.evidence.text ? (
        <View style={{ padding: 14, gap: 6, backgroundColor: c.aBandFill, borderRadius: radius.md, borderCurve: 'continuous' }}>
          <Text variant="caption" color={c.aBandText2} numberOfLines={1}>
            {when ? `${from} · ${when}` : from}
          </Text>
          <Text variant="bodyRegular" color={c.aBandText} numberOfLines={6}>
            {item.evidence.text}
          </Text>
        </View>
      ) : null}
    </>
  );
}

/** One progress tick: lights up (`aText`) when its card is reached, fading 150 ms. */
function Tick({ on }: { on: boolean }) {
  const { c } = useTheme();
  const t = useDerivedValue(() => withTiming(on ? 1 : 0, { duration: motion.fast, easing: out }), [on]);
  const fill = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(t.get(), [0, 1], [c.aFill, c.aText]) }));
  return <Animated.View style={[{ flex: 1, height: 4, borderRadius: 2 }, fill]} />;
}

/** The done tick settles in from 0.96 as the screen fades in. */
const tickIn = () => {
  'worklet';
  return { initialValues: { transform: [{ scale: 0.96 }] }, animations: { transform: [{ scale: withTiming(1, { duration: motion.base, easing: out }) }] } };
};

/** All caught up: dark, a violet tick, what was added and what it adds a month, their logos, Done. Undo stays in the corner. */
function AllCaughtUp({ kept, left, canUndo, onUndo }: { kept: Pending[]; left: number; canUndo: boolean; onUndo: () => void }) {
  'use no memo'; // cedi() reads the mask, currency and rate at call time
  useAmountsHidden(); // re-render when the mask, currency or rate change
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  useEffect(() => {
    haptic.success();
  }, []);
  // Pending has a plan's amount and cycle, all monthlyEquivalent reads.
  const more = kept.reduce((sum, p) => sum + monthlyEquivalent(p as never), 0);
  return (
    <Animated.View entering={FadeIn.duration(motion.base)} style={{ flex: 1, backgroundColor: c.aBand, paddingTop: insets.top + 4, paddingHorizontal: space.gutter }}>
      <StatusBar style="light" />
      <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', flex: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginHorizontal: -10 }}>
          <BarIcon ios="xmark" android="close" label="Close" color={c.aBandText} onPress={() => goBack()} />
          {canUndo && <BarIcon ios="arrow.uturn.backward" android="undo" label="Undo" color={c.aBandText} onPress={onUndo} />}
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingBottom: 120 }}>
          <Animated.View entering={reduce ? undefined : tickIn} style={{ width: 72, height: 72, marginBottom: 6, borderRadius: 36, backgroundColor: c.aViolet, alignItems: 'center', justifyContent: 'center' }}>
            <Icon ios="checkmark" android="check" size={28} color={c.aOnViolet} />
          </Animated.View>
          {kept.length ? (
            <>
              <Text variant="body" color={c.aBandText2} style={{ fontSize: 17, lineHeight: 22 }}>
                {kept.length === 1 ? '1 plan added' : `${kept.length} plans added`}
              </Text>
              <Text accessibilityRole="header" color={c.aBandText} style={{ ...figureAt(56), textAlign: 'center' }}>
                {cedi(more)}
              </Text>
              <Text variant="body" color={c.aViolet}>
                more a month
              </Text>
              <View style={{ flexDirection: 'row', marginTop: 12 }}>
                {kept.slice(0, 6).map((p, i) => (
                  <View key={p.id} style={{ marginLeft: i ? -8 : 0, borderRadius: 12, borderWidth: 2, borderColor: c.aBand }}>
                    <BrandIcon slug={p.brand} label={p.name} size={36} />
                  </View>
                ))}
              </View>
            </>
          ) : (
            <Text accessibilityRole="header" color={c.aBandText} style={{ ...figureAt(30), textAlign: 'center' }}>
              {left ? `${left} left for later` : 'All caught up'}
            </Text>
          )}
        </View>
      </View>
      <Pinned>
        <Pill
          label="See Home"
          fill={c.aBandText}
          text={c.aBand}
          onPress={() => {
            if (router.canDismiss()) router.dismissAll();
            router.navigate('/');
          }}
        />
        <Pill label="Done" fill={c.aBand} text={c.aBandText} outline={c.aBandFill} onPress={() => goBack()} />
      </Pinned>
    </Animated.View>
  );
}

/** Review: one found plan at a time on the dark card. Swipe right or Keep; swipe left or Not a subscription. */
export default function Review() {
  'use no memo'; // cedi() reads the mask, currency and rate at call time
  useAmountsHidden(); // re-render when the mask, currency or rate change
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  // Work through the queue as it was when Review opened (decided cards leave the store right away),
  // but show each card's latest version, so an Edit made from here appears on it.
  const live = usePending();
  const [queue] = useState(() => live);
  const pending = queue.map((q) => live.find((p) => p.id === q.id) ?? q);
  const [index, setIndex] = useState(0);
  // `once`: called one-time, with its undo (the payments it logged and the mark go).
  const [log, setLog] = useState<{ item: Pending; keep: boolean; subId?: string; once?: () => boolean }[]>([]);
  const x = useSharedValue(0);
  const opacity = useSharedValue(1);
  // Skip all leaves the rest in the queue (undecided) and jumps to the end; undo comes back to the same card.
  const [skipped, setSkipped] = useState(false);
  // One decision per card: a second tap during the 220ms fly-out would otherwise decide it again.
  const deciding = useSharedValue(false);
  // Past COMMIT_X while dragging: a tick on the way over, once, re-armed when the finger comes back.
  const past = useSharedValue(false);

  const item = skipped ? undefined : pending[index];

  // A one-time card's Undo, from the toast: its payments and mark go, the card goes back to the queue, and shows again
  // here when it was the last one decided.
  const undoOnce = (id: string, revert: () => boolean) => {
    // Already undone (the header's Undo got there first): nothing to do, whatever happened to the card since.
    if (!revert()) return;
    setLog((l) => l.filter((e) => e.item.id !== id));
    setIndex((i) => (pending[i - 1]?.id === id ? i - 1 : i));
  };

  const advance = (keep: boolean, once = false) => {
    const current = pending[index];
    if (once) {
      const revert = pendingWasOneTime(current);
      setLog((l) => [...l, { item: current, keep: false, once: revert }]);
      setIndex((i) => i + 1);
      deciding.set(false);
      x.set(0);
      opacity.set(0);
      opacity.set(withTiming(1, { duration: ENTER, easing: out }));
      showToast('Logged as a payment', { undo: () => undoOnce(current.id, revert) });
      return;
    }
    const subId = keep
      ? addSubscription({
          brand: current.brand,
          name: current.name,
          amount: current.amount,
          cycle: current.cycle,
          nextCharge: current.nextCharge,
          source: current.source,
          sourceLabel: current.sourceLabel,
          category: current.category,
          ...(current.charges?.length ? { charges: current.charges, since: current.charges[0].date } : {}),
          ...(current.trial ? { trialEnds: current.trial } : {}),
        })
      : undefined;
    resolvePending(current.id, keep);
    setLog((l) => [...l, { item: current, keep, subId }]);
    setIndex((i) => i + 1);
    deciding.set(false);
    x.set(0);
    // Next card arrives with a short fade-scale from 0.96.
    opacity.set(0);
    opacity.set(withTiming(1, { duration: ENTER, easing: out }));
  };

  // Card leaves the way it was thrown, fading as it goes (ease-out), then the next one arrives. A swipe hands over the
  // finger's speed (`v`, px/s) so it doesn't stall on release. The decision's haptic lands now, not when the card is gone.
  // Reduced motion: it fades.
  const flyOut = (dir: number, v = 0) => {
    if (deciding.get()) return;
    deciding.set(true);
    if (dir > 0) haptic.thud();
    else haptic.nudge();
    opacity.set(withTiming(0, { duration: LEAVE, easing: out }));
    if (!reduce) x.set(v ? withSpring(dir * OFFSCREEN, { velocity: v, dampingRatio: 1, duration: LEAVE }) : withTiming(dir * OFFSCREEN, { duration: LEAVE, easing: out }));
    setTimeout(() => advance(dir > 0), LEAVE);
  };

  // One-time (the pill gives the light tap): the card fades and drops a little (reduced motion: fades), and the payment is logged.
  const onceOut = () => {
    if (deciding.get()) return;
    deciding.set(true);
    opacity.set(withTiming(0, { duration: LEAVE, easing: out }));
    setTimeout(() => advance(false, true), LEAVE);
  };

  // The card follows the finger on the UI thread; only the decision crosses to React, once, on release.
  const pan = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .activeOffsetX([-10, 10])
    .onStart(() => {
      'worklet';
      past.set(false);
    })
    .onUpdate((e) => {
      'worklet';
      x.set(band(e.translationX));
      const over = Math.abs(e.translationX) > COMMIT_X;
      if (over !== past.get()) {
        past.set(over);
        if (over) toJS(haptic.tick);
      }
    })
    .onEnd((e) => {
      'worklet';
      const flick = Math.abs(e.velocityX) > FLICK && Math.abs(e.translationX) > 20;
      if (Math.abs(e.translationX) > COMMIT_X || flick) toJS(flyOut, Math.sign(e.translationX || e.velocityX), e.velocityX);
      else x.set(withSpring(0, { duration: 300, dampingRatio: 0.8, velocity: e.velocityX }));
    });

  const card = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: x.get() }, { rotate: `${x.get() * 0.04}deg` }, { scale: reduce ? 1 : interpolate(opacity.get(), [0, 1], [0.96, 1]) }],
  }));
  const keepHint = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, x.get() / 90)) }));
  const nopeHint = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, -x.get() / 90)) }));

  // Undo throws the last card back in from the side it left, so it reads as the same card returning.
  const undo = () => {
    if (skipped) {
      setSkipped(false);
      x.set(0);
      opacity.set(0);
      opacity.set(withTiming(1, { duration: reduce ? motion.base : ENTER, easing: out }));
      return;
    }
    const last = log[log.length - 1];
    if (!last) return;
    if (last.subId) removeSubscription(last.subId);
    if (last.once) last.once();
    else restorePending(last.item);
    setLog((l) => l.slice(0, -1));
    // Back to that card (a one-time Undo from the toast may have taken an earlier one out of the log).
    const at = pending.findIndex((p) => p.id === last.item.id);
    setIndex((i) => (at >= 0 ? at : i - 1));
    if (reduce) {
      x.set(0);
      opacity.set(0);
      opacity.set(withTiming(1, { duration: motion.base }));
      return;
    }
    opacity.set(1);
    x.set((last.keep ? 1 : -1) * OFFSCREEN);
    x.set(withSpring(0, { duration: 300, dampingRatio: 0.8 }));
  };

  if (!item) return <AllCaughtUp kept={log.filter((l) => l.keep).map((l) => l.item)} left={skipped ? pending.length - index : 0} canUndo={skipped || log.length > 0} onUndo={undo} />;

  const edit = () =>
    router.push({
      pathname: '/new/details',
      params: {
        reviewId: item.id,
        brand: item.brand,
        name: item.name,
        amount: String(item.amount),
        cycle: item.cycle,
        next: item.nextCharge,
        source: item.source,
      },
    });

  return (
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: c.aCanvas, paddingTop: insets.top + 4, paddingHorizontal: space.gutter }}>
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: -10 }}>
          <BarIcon ios="xmark" android="close" label="Close" color={c.aText} onPress={() => goBack()} />
          <Text variant="body" color={c.aText2} accessibilityRole="header">
            {index + 1} of {pending.length}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {/* Undo is dimmed until there's a decision to take back. */}
            <View style={{ opacity: log.length ? 1 : 0.35 }} pointerEvents={log.length ? 'auto' : 'none'}>
              <BarIcon ios="arrow.uturn.backward" android="undo" label="Undo" color={c.aText} onPress={undo} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip all"
              onPress={() => !deciding.get() && setSkipped(true)}
              style={({ pressed }) => ({ height: 44, paddingHorizontal: 10, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
              <Text variant="body" color={c.aText2}>
                Skip all
              </Text>
            </Pressable>
          </View>
        </View>
        {/* One tick per found plan: the decided ones and the current one in ink. */}
        <View style={{ flexDirection: 'row', gap: 4 }} importantForAccessibility="no-hide-descendants">
          {pending.map((p, i) => (
            <Tick key={p.id} on={i <= index} />
          ))}
        </View>

        <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 204 }}>
          <GestureDetector gesture={pan}>
            <Animated.View
              accessible
              accessibilityLabel={`${item.name}, ${cedi(item.amount)}. Swipe right to keep, left to dismiss.`}
              style={[{ backgroundColor: c.aBand, borderRadius: radius.xl, borderCurve: 'continuous', padding: 24, gap: 18 }, card]}>
              <CardBody item={item} />
              {/* While dragging, the decision shows as a pill in the top corner it's heading for. */}
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 20, right: 20 }, keepHint]}>
                <APill label="Keep" bg={c.aViolet} fg={c.aOnViolet} />
              </Animated.View>
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 20, right: 20 }, nopeHint]}>
                <APill label="Not one" bg={c.aDangerSoft} fg={c.aDanger} />
              </Animated.View>
            </Animated.View>
          </GestureDetector>
        </View>
      </View>
      <Pinned bg={c.aCanvas}>
        {/* Keep is the one loud action, full width; One-time and Not a plan share the row under it. */}
        <Button tone="aInk" label={item.trial ? 'Track trial' : 'Keep'} onPress={() => flyOut(1)} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {!item.trial && (
            <View style={{ flex: 1 }}>
              <Pill label="One-time" fill={c.aCanvas} text={c.aText} outline={c.aBorder} onPress={onceOut} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Pill label="Not a plan" fill={c.aCanvas} text={c.aText} outline={c.aBorder} onPress={() => flyOut(-1)} />
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Edit details" onPress={edit} style={({ pressed }) => ({ height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
          <Text variant="body" color={c.aVioletText}>
            Edit details
          </Text>
        </Pressable>
      </Pinned>
    </View>
  );
}

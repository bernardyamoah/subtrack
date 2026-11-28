import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Chip } from '@/components/ink';
import { Mascot } from '@/components/mascot';
import { MeshBackground } from '@/components/mesh';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { addSubscription, removeSubscription, resolvePending, restorePending, usePending, type Pending } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { freeUntil } from '@/domain/trials';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { layout, motion, radius, space } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);
const COMMIT_X = 110;
const FLICK = 110; // px/s, roughly the 0.11 px/ms flick threshold from the motion spec
const BAND_AT = 140;
const OFFSCREEN = 520;

/** Past BAND_AT the card moves at 35% of the finger: rubber-band resistance. */
const band = (x: number) => {
  'worklet';
  const a = Math.abs(x);
  return Math.sign(x) * (a < BAND_AT ? a : BAND_AT + (a - BAND_AT) * 0.35);
};
const cycleWord = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' } as const;
const seenTimes = (n: number) => (n === 1 ? 'seen once' : n === 2 ? 'seen twice' : `seen ${n} times`);

/** What's on the ink card: the plan, its amount, and the message it was found in. */
function CardBody({ item }: { item: Pending }) {
  const { c } = useTheme();
  const today = useToday();
  // "MobileMoney · 3 Nov": sender on the left, date on the right.
  const [from, when] = item.evidence.from.split(' · ');
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <BrandIcon slug={item.brand} label={item.name} size={48} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="heading" color={c.heroInk} numberOfLines={1}>
            {item.name}
          </Text>
          <Text variant="caption" color={c.heroSoft} numberOfLines={1}>
            {item.trial ? cycleWord[item.cycle] : `${cycleWord[item.cycle]} · ${seenTimes(item.seen)}`}
          </Text>
        </View>
      </View>
      {/* A free trial (K26t): the price after it, and the day it ends as the one sun chip. */}
      <Text variant="display" color={c.heroInk}>
        {item.trial && !(item.amount > 0) ? 'Free' : cedi(item.amount)}
      </Text>
      {item.trial ? <Chip tone="sun" label={freeUntil(item.trial, today, false, item.amount > 0)} /> : null}
      {item.evidence.text ? (
        <View style={{ padding: 14, gap: 6, backgroundColor: c.heroFill, borderRadius: radius.md, borderCurve: 'continuous' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text variant="caption" color={c.heroSoft} numberOfLines={1} style={{ flexShrink: 1 }}>
              {from}
            </Text>
            {when ? (
              <Text variant="caption" color={c.heroSoft}>
                {when}
              </Text>
            ) : null}
          </View>
          <Text variant="bodyRegular" color={c.heroInk} numberOfLines={6}>
            {item.evidence.text}
          </Text>
        </View>
      ) : null}
    </>
  );
}

/** K26b All caught up: the mascot, one line, Done. Undo stays in the corner for the last decision. */
function AllCaughtUp({ canUndo, onUndo }: { canUndo: boolean; onUndo: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: space.gutter }}>
      {/* Mascot screen: mesh and grain behind, a fixed sibling of the content. */}
      <MeshBackground />
      <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', flex: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {canUndo ? <IconButton ios="arrow.uturn.backward" android="undo" label="Undo" onPress={onUndo} /> : <View />}
          <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 }}>
          <Mascot state="celebrate" size="lg" />
          <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
            All caught up
          </Text>
        </View>
        <Button label="Done" onPress={() => goBack()} />
      </View>
    </View>
  );
}

/** A 52 high button in the decision row. `primary` is ink on the canvas; the other is surface. */
function Choice({ label, primary, onPress }: { label: string; primary?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1 }}>
      <PressCard onPress={onPress} fill={primary ? c.ink : c.surface} accessibilityLabel={label} style={{ height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 }}>
        <Text variant="body" color={primary ? c.canvas : c.ink} numberOfLines={1}>
          {label}
        </Text>
      </PressCard>
    </View>
  );
}

/** K26 Review: one found plan at a time on the ink card. Swipe right or Keep; swipe left or Not a subscription. */
export default function Review() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduce = useReducedMotion();
  // Work through the queue as it was when Review opened (decided cards leave the store right away),
  // but show each card's latest version, so an Edit made from here appears on it.
  const live = usePending();
  const [queue] = useState(() => live);
  const pending = queue.map((q) => live.find((p) => p.id === q.id) ?? q);
  const [index, setIndex] = useState(0);
  const [log, setLog] = useState<{ item: Pending; keep: boolean; subId?: string }[]>([]);
  const x = useSharedValue(0);
  const opacity = useSharedValue(1);

  const item = pending[index];

  const advance = (keep: boolean) => {
    const current = pending[index];
    if (process.env.EXPO_OS !== 'web') Haptics.impactAsync(keep ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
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
    x.set(0);
    // Next card arrives with a short fade-scale from 0.96 (240ms).
    opacity.set(0);
    opacity.set(withTiming(1, { duration: motion.move, easing: out }));
  };

  // Card leaves the same way it was thrown (200ms ease-out), then the next one arrives.
  const flyOut = (dir: number) => {
    if (reduce) opacity.set(withTiming(0, { duration: motion.base }));
    else x.set(withTiming(dir * OFFSCREEN, { duration: motion.base, easing: out }));
    setTimeout(() => advance(dir > 0), motion.base);
  };

  // The card follows the finger on the UI thread; only the decision crosses to React, once, on release.
  const pan = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .activeOffsetX([-10, 10])
    .onUpdate((e) => {
      'worklet';
      x.set(band(e.translationX));
    })
    .onEnd((e) => {
      'worklet';
      const flick = Math.abs(e.velocityX) > FLICK && Math.abs(e.translationX) > 20;
      if (Math.abs(e.translationX) > COMMIT_X || flick) toJS(flyOut, Math.sign(e.translationX || e.velocityX));
      else x.set(withSpring(0, { duration: 300, dampingRatio: 0.8, velocity: e.velocityX }));
    });

  const card = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: x.get() }, { rotate: `${x.get() * 0.04}deg` }, { scale: interpolate(opacity.get(), [0, 1], [0.96, 1]) }],
  }));
  const keepHint = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, x.get() / 90)) }));
  const nopeHint = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, -x.get() / 90)) }));

  // Undo throws the last card back in from the side it left, so it reads as the same card returning.
  const undo = () => {
    const last = log[log.length - 1];
    if (!last) return;
    if (last.subId) removeSubscription(last.subId);
    restorePending(last.item);
    setLog((l) => l.slice(0, -1));
    setIndex((i) => i - 1);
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

  if (!item) return <AllCaughtUp canUndo={log.length > 0} onUndo={undo} />;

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
    <View style={{ flex: 1, overflow: 'hidden', backgroundColor: c.canvas, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16, paddingHorizontal: space.gutter }}>
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', gap: 24 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          {/* Undo is dimmed until there's a decision to take back. */}
          <View style={{ opacity: log.length ? 1 : 0.35 }} pointerEvents={log.length ? 'auto' : 'none'}>
            <IconButton ios="arrow.uturn.backward" android="undo" label="Undo" onPress={undo} />
          </View>
          <Text variant="heading" accessibilityRole="header">
            {index + 1} of {pending.length}
          </Text>
          <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
        </View>

        <GestureDetector gesture={pan}>
          <Animated.View
            accessible
            accessibilityLabel={`${item.name}, ${cedi(item.amount)}. Swipe right to keep, left to dismiss.`}
            style={[{ backgroundColor: c.hero, borderRadius: radius.xl, borderCurve: 'continuous', padding: 20, gap: 16, borderWidth: 1, borderColor: c.heroLine }, card]}>
            <CardBody item={item} />
            {/* While dragging, the decision shows as a chip in the top corner it's heading for. */}
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 16, right: 16 }, keepHint]}>
              <Chip tone="success" label="Keep" />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 16, right: 16 }, nopeHint]}>
              <Chip tone="danger" label="Not one" />
            </Animated.View>
          </Animated.View>
        </GestureDetector>

        <View style={{ flex: 1 }} />

        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Choice label="Not a subscription" onPress={() => flyOut(-1)} />
            <Choice label="Keep" primary onPress={() => flyOut(1)} />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit details"
            onPress={edit}
            style={({ pressed }) => ({ height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: pressed ? c.fill : 'transparent' })}>
            <Text variant="body">Edit details</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

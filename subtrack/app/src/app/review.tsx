import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeInDown, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { Mascot } from '@/components/mascot';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { addSubscription, removeSubscription, resolvePending, restorePending, usePending, useSubscriptions, type Pending } from '@/data/store';
import { cedi, cediShort, monthlyEquivalent } from '@/domain/money';
import { useTheme } from '@/theme/theme';
import { accent, border, elevation, motion, radius, space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';

const out = Easing.bezier(...motion.easing.out);
const COMMIT_X = 110;
const FLICK = 110; // px/s, roughly the 0.11 px/ms flick threshold from the motion spec
const BAND_AT = 140;
const OFFSCREEN = 520;
const CARD_H = 412;

/** Past BAND_AT the card moves at 35% of the finger: rubber-band resistance. */
const band = (x: number) => {
  'worklet';
  const a = Math.abs(x);
  return Math.sign(x) * (a < BAND_AT ? a : BAND_AT + (a - BAND_AT) * 0.35);
};
const shortDate = (iso: string) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
const shortSource = (p: Pending) => p.sourceLabel.replace(' card', '').replace('MTN ', '');

function CardBody({ item }: { item: Pending }) {
  const { c } = useTheme();
  return (
    <>
      <View
        style={{
          height: 120,
          backgroundColor: item.band,
          padding: 18,
          justifyContent: 'space-between',
        }}>
        <View
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
          <BrandIcon slug={item.brand} label={item.name} size={46} outline="#FFFFFF" />
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              paddingVertical: 5,
              paddingHorizontal: 10,
              borderRadius: 999,
              backgroundColor: accent.sun,
              borderWidth: border.width,
              borderColor: accent.lineOnAccent,
            }}>
            <Icon ios="sparkles" android="auto_awesome" size={14} color={accent.onAccent} />
            <Text variant="label" color={accent.onAccent}>
              {item.confidence}
            </Text>
          </View>
        </View>
        <Text variant="title" color="#FFFFFF" numberOfLines={1}>
          {item.name}
        </Text>
      </View>
      <View style={{ padding: 18, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
          <Text variant="display" style={{ fontSize: 38, lineHeight: 40 }}>
            {cedi(item.amount)}
          </Text>
          <Text variant="body" soft style={{ paddingBottom: 4 }}>
            / {item.cycle === 'yearly' ? 'year' : item.cycle === 'weekly' ? 'week' : 'month'}
          </Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 6 }}>
          {[`Seen ${item.seen}×`, shortDate(item.nextCharge), shortSource(item)].map((f) => (
            <View
              key={f}
              style={{
                paddingVertical: 5,
                paddingHorizontal: 8,
                borderRadius: 999,
                backgroundColor: c.paper,
              }}>
              <Text variant="label">{f}</Text>
            </View>
          ))}
        </View>
        <View
          style={{
            padding: 12,
            gap: 4,
            backgroundColor: c.paper2,
            borderRadius: 16,
            borderBottomLeftRadius: 4,
          }}>
          <Text variant="label" soft style={{ fontSize: 11 }}>
            From {item.evidence.from}
          </Text>
          <Text variant="detail">{item.evidence.text}</Text>
        </View>
      </View>
    </>
  );
}

// Called from the cards' entering animation, which runs on the UI thread: it has to be a worklet.
const backPose = (depth: number) => {
  'worklet';
  return [{ translateY: depth * -34 }, { scale: 1 - depth * 0.06 }, { rotate: `${depth === 1 ? 3 : depth === 2 ? -4 : 0}deg` }];
};

/**
 * A card waiting behind the top one: the real next item, set back and tilted.
 * When the stack moves it settles from where it just was (one step back as the
 * pile advances, one step forward after an undo) into its own spot, 240ms ease-out.
 */
function BackCard({ item, depth, from }: { item: Pending; depth: 1 | 2; from: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const entering = () => {
    'worklet';
    const to = backPose(depth);
    const start = backPose(from);
    // A plain loop, not .map(callback): the build hoists callbacks out of the worklet, and a
    // plain function called on the UI thread crashes the app.
    const moves = [];
    for (let i = 0; i < to.length; i++) {
      const [k, v] = Object.entries(to[i])[0];
      moves.push({ [k]: withTiming(v as never, { duration: motion.move, easing: out }) });
    }
    return {
      initialValues: {
        opacity: reduce ? 0 : 1,
        transform: reduce ? to : start,
      },
      animations: {
        opacity: withTiming(1, { duration: motion.move, easing: out }),
        transform: moves,
      },
    };
  };
  return (
    <Animated.View
      entering={entering}
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        position: 'absolute',
        zIndex: 3 - depth,
        width: '96%',
        height: CARD_H,
        borderRadius: radius.lg,
        backgroundColor: c.surface,
        borderWidth: border.width,
        borderColor: c.line,
        overflow: 'hidden',
        transform: backPose(depth),
        boxShadow: `0 ${elevation.offset}px 0 ${c.shadow}`,
      }}>
      <CardBody item={item} />
    </Animated.View>
  );
}

const cycleWord = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' } as const;

/**
 * All caught up: one calm moment, not a report. The mascot, one line saying what happened,
 * the new monthly total, Done. Undo stays in the corner for the last decision.
 */
function AllCaughtUp({ log, onUndo }: { log: { item: Pending; keep: boolean }[]; onUndo: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const subs = useSubscriptions();
  const kept = log.filter((l) => l.keep);
  const dismissed = log.length - kept.length;
  const total = subs.reduce((n, s) => n + monthlyEquivalent(s), 0);
  const added = kept.reduce((n, l) => n + monthlyEquivalent(l.item), 0);
  const summary = log.length ? [kept.length && `Kept ${kept.length}`, dismissed && `dismissed ${dismissed}`].filter(Boolean).join(' · ') : 'Nothing to review.';

  return (
    <View style={{ flex: 1, backgroundColor: c.paper, paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: space.gutter }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
        {log.length > 0 && <IconButton ios="arrow.uturn.backward" android="undo" label="Undo" onPress={onUndo} />}
      </View>
      <Animated.View entering={FadeInDown.duration(motion.surface)} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <Mascot state="celebrate" size="lg" />
        <Text variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
          All caught up
        </Text>
        <Text variant="body" soft style={{ textAlign: 'center' }}>
          {summary}
          {added > 0 ? ` · +${cediShort(added)} a month` : ''}
        </Text>
        {kept.length > 0 && (
          // What you just kept, with its logo: a small list, not a report.
          <View style={{ alignSelf: 'stretch', marginTop: 12, backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.soft, borderColor: c.line, overflow: 'hidden' }}>
            {kept.slice(0, 3).map((l, i) => (
              <View key={l.item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: i ? 1 : 0, borderTopColor: c.inkFaint }}>
                <BrandIcon slug={l.item.brand} label={l.item.name} size={36} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="name" style={{ fontSize: 15 }} numberOfLines={1}>
                    {l.item.name}
                  </Text>
                  <Text variant="detail" soft numberOfLines={1}>
                    {cycleWord[l.item.cycle]} · {l.item.sourceLabel}
                  </Text>
                </View>
                <Text variant="name" style={{ fontSize: 15 }}>
                  {cedi(l.item.amount)}
                </Text>
              </View>
            ))}
            {kept.length > 3 && (
              <Text variant="detail" soft style={{ paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: c.inkFaint }}>
                and {kept.length - 3} more
              </Text>
            )}
          </View>
        )}
        {kept.length > 0 && (
          <Text variant="name" style={{ textAlign: 'center', paddingTop: 2 }}>
            {cedi(total)} a month now
          </Text>
        )}
      </Animated.View>
      <Button label="Done" onPress={() => goBack()} />
    </View>
  );
}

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
  const [moved, setMoved] = useState<1 | -1>(1); // 1 = advanced, -1 = undid
  const [log, setLog] = useState<{ item: Pending; keep: boolean; subId?: string }[]>([]);
  const x = useSharedValue(0);
  const opacity = useSharedValue(1);

  const item = pending[index];
  const left = pending.length - index;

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
        })
      : undefined;
    resolvePending(current.id, keep);
    setLog((l) => [...l, { item: current, keep, subId }]);
    setMoved(1);
    setIndex((i) => i + 1);
    x.set(0);
    // Next card arrives with a short fade-scale (240ms).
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
    .onUpdate((e) => {
      'worklet';
      x.set(band(e.translationX));
    })
    .onEnd((e) => {
      'worklet';
      const flick = Math.abs(e.velocityX) > FLICK && Math.abs(e.translationX) > 20;
      if (Math.abs(e.translationX) > COMMIT_X || flick) toJS(flyOut, Math.sign(e.translationX || e.velocityX));
      else x.set(withSpring(0, { duration: 320, dampingRatio: 0.8, velocity: e.velocityX }));
    });

  const card = useAnimatedStyle(() => ({
    opacity: opacity.get(),
    transform: [{ translateX: x.get() }, { rotate: `${x.get() * 0.06}deg` }, { scale: interpolate(opacity.get(), [0, 1], [0.95, 1]) }],
  }));
  const keepStamp = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, x.get() / 90)),
  }));
  const nopeStamp = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, -x.get() / 90)),
  }));

  // Undo throws the last card back in from the side it left, so it reads as the same card returning.
  const undo = () => {
    const last = log[log.length - 1];
    if (!last) return;
    if (last.subId) removeSubscription(last.subId);
    restorePending(last.item);
    setLog((l) => l.slice(0, -1));
    setIndex((i) => i - 1);
    setMoved(-1);
    if (reduce) {
      x.set(0);
      opacity.set(0);
      opacity.set(withTiming(1, { duration: motion.base }));
      return;
    }
    opacity.set(1);
    x.set((last.keep ? 1 : -1) * OFFSCREEN);
    x.set(withSpring(0, { duration: 420, dampingRatio: 0.8 }));
  };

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

  if (!item) return <AllCaughtUp log={log} onUndo={undo} />;

  return (
    <View
      style={{
        flex: 1,
        overflow: 'hidden',
        backgroundColor: c.paper,
        paddingTop: insets.top + 10,
        paddingBottom: insets.bottom + 20,
        paddingHorizontal: space.gutter,
        gap: 12,
      }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}>
        <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
        <View
          style={{
            paddingVertical: 6,
            paddingHorizontal: 14,
            borderRadius: 999,
            backgroundColor: c.solid,
          }}>
          <Text variant="label" color={accent.sun}>
            {left} to review
          </Text>
        </View>
        <IconButton ios="arrow.uturn.backward" android="undo" label="Undo" onPress={undo} fill={index ? undefined : c.paper2} />
      </View>

      <Text variant="title">Is this a subscription?</Text>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        {pending[index + 2] && <BackCard key={`${pending[index + 2].id}-2`} item={pending[index + 2]} depth={2} from={2 + moved} />}
        {pending[index + 1] && <BackCard key={`${pending[index + 1].id}-1`} item={pending[index + 1]} depth={1} from={1 + moved} />}
        <GestureDetector gesture={pan}>
          <Animated.View
            accessible
            accessibilityLabel={`${item.name}, ${cedi(item.amount)}. Swipe right to keep, left to dismiss.`}
            style={[
              {
                zIndex: 3,
                width: '96%',
                height: CARD_H,
                borderRadius: radius.lg,
                backgroundColor: c.surface,
                borderWidth: border.width + 1,
                borderColor: c.line,
                overflow: 'hidden',
                boxShadow: `0 ${elevation.offset + 3}px 0 ${c.shadow}`,
              },
              card,
            ]}>
            <CardBody item={item} />
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  top: 130,
                  left: 16,
                  transform: [{ rotate: '-12deg' }],
                  borderWidth: 3,
                  borderColor: '#12A150',
                  borderRadius: 8,
                  paddingHorizontal: 8,
                  backgroundColor: c.surface,
                },
                keepStamp,
              ]}>
              <Text variant="name" color="#12A150">
                KEEP
              </Text>
            </Animated.View>
            <Animated.View
              style={[
                {
                  position: 'absolute',
                  top: 130,
                  right: 16,
                  transform: [{ rotate: '12deg' }],
                  borderWidth: 3,
                  borderColor: accent.tomato,
                  borderRadius: 8,
                  paddingHorizontal: 8,
                  backgroundColor: c.surface,
                },
                nopeStamp,
              ]}>
              <Text variant="name" color={accent.tomato}>
                NOPE
              </Text>
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </View>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: 30,
        }}>
        {[
          {
            label: 'Not a subscription',
            ios: 'xmark',
            android: 'close',
            fill: accent.tomato,
            size: 72,
            onPress: () => flyOut(-1),
          },
          {
            label: 'Edit details',
            ios: 'pencil',
            android: 'edit',
            fill: c.surface,
            size: 54,
            onPress: edit,
          },
          {
            label: 'Keep',
            ios: 'checkmark',
            android: 'check',
            fill: accent.mint,
            size: 72,
            onPress: () => flyOut(1),
          },
        ].map((a) => (
          <PressCard
            key={a.label}
            onPress={a.onPress}
            fill={a.fill}
            outline={a.size > 54 ? accent.lineOnAccent : c.line}
            accessibilityLabel={a.label}
            style={{
              width: a.size,
              height: a.size,
              borderRadius: a.size / 2,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Icon ios={a.ios as never} android={a.android as 'close'} size={a.size * 0.42} color={a.size > 54 ? accent.onAccent : c.ink} />
          </PressCard>
        ))}
      </View>
    </View>
  );
}

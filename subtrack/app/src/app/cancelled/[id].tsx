import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, useReducedMotion, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Confetti } from '@/components/confetti';
import { Mascot } from '@/components/mascot';
import { Text } from '@/components/text';
import { getSubscription, removeSubscription, restoreSubscription } from '@/data/store';
import { cedi } from '@/domain/money';
import { accent, border, elevation, layout, motion, radius, space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';

const out = Easing.bezier(...motion.easing.out);
const pop = Easing.bezier(...motion.easing.pop);
// On the mint celebration the ink stays ink in both modes: the background doesn't change.
const INK = '#1E1712';
const SOFT = '#6B5E52';
const per = { weekly: 'week', monthly: 'month', yearly: 'year' } as const;
const yearly = { weekly: 52, monthly: 12, yearly: 1 } as const;
// When the card lands, counted from the screen opening.
const CARD_AT = 520;
const STAMP_AT = CARD_AT + 380;

// Still confetti around the coin, for reduced motion: [x, y, w, h, rotate, colour] on a 390-wide canvas.
const confetti: [number, number, number, number, number, string][] = [
  [70, 110, 16, 20, 20, accent.sun],
  [296, 96, 18, 15, -30, accent.tomato],
  [90, 52, 14, 20, -15, accent.bubble],
  [320, 140, 18, 14, 25, accent.grape],
  [44, 180, 17, 11, 10, accent.sky],
];

/** Counts up to the saving once (700ms ease-out), so the number lands rather than appears. */
function useTicker(to: number, delay: number, skip: boolean) {
  const [n, setN] = useState(skip ? to : 0);
  useEffect(() => {
    if (skip) return;
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - start) / 700));
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, delay, skip]);
  return n;
}

/**
 * 23 Cancel celebration: a rare, happy moment, so it gets the delight budget. One loud thing,
 * the yearly saving: the coin pops in, the number counts up, then the cancelled plan drops in
 * as a small receipt under it and the CANCELLED stamp slams on (with a haptic and confetti).
 */
export default function Cancelled() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  // Keep a copy before it leaves the list, so Undo can put it back exactly.
  const [sub] = useState(() => getSubscription(id));
  const saved = sub ? sub.amount * yearly[sub.cycle] : 0;
  const shown = useTicker(saved, 200, reduce);

  useEffect(() => {
    if (!sub) return;
    removeSubscription(sub.id);
    if (process.env.EXPO_OS === 'web') return;
    const t = setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), STAMP_AT);
    return () => clearTimeout(t);
  }, [sub]);

  if (!sub) return null;

  const undo = () => {
    restoreSubscription(sub);
    router.replace(`/sub/${sub.id}`);
  };

  const mascotIn = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ scale: reduce ? 1 : 0.8 }] },
      animations: {
        opacity: withTiming(1, { duration: motion.base }),
        transform: [{ scale: withSpring(1, { duration: motion.surface + 100, dampingRatio: 0.6 }) }],
      },
    };
  };
  // The receipt drops in from below the number and settles at its slight tilt.
  const cardIn = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: reduce ? 0 : 40 }, { rotate: '0deg' }, { scale: reduce ? 1 : 0.94 }] },
      animations: {
        opacity: withDelay(CARD_AT, withTiming(1, { duration: motion.base, easing: out })),
        transform: [
          { translateY: withDelay(CARD_AT, withSpring(0, { duration: motion.surface + 140, dampingRatio: 0.75 })) },
          { rotate: withDelay(CARD_AT, withSpring('-2deg', { duration: motion.surface + 140, dampingRatio: 0.75 })) },
          { scale: withDelay(CARD_AT, withSpring(1, { duration: motion.surface + 140, dampingRatio: 0.75 })) },
        ],
      },
    };
  };
  // The stamp comes down from above the card and lands with an overshoot.
  const stampIn = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ rotate: '-6deg' }, { scale: reduce ? 1 : 1.8 }] },
      animations: {
        opacity: withDelay(STAMP_AT, withTiming(1, { duration: 80 })),
        transform: [{ rotate: '-6deg' }, { scale: withDelay(STAMP_AT, withTiming(1, { duration: motion.move, easing: pop })) }],
      },
    };
  };

  return (
    <View style={{ flex: 1, backgroundColor: accent.mint, overflow: 'hidden' }}>
      <StatusBar style="dark" />
      {/* Confetti bursts from behind the receipt as the stamp lands; with reduced motion, still pieces around the coin. */}
      {reduce ? (
        <View style={{ position: 'absolute', top: insets.top + 20, left: 0, right: 0, height: 240, alignSelf: 'center', width: 390 }} pointerEvents="none">
          {confetti.map(([x, y, w, h, r, fill], i) => (
            <Animated.View
              key={i}
              entering={FadeIn.duration(motion.base)}
              style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 3, backgroundColor: fill, borderWidth: 2, borderColor: INK, transform: [{ rotate: `${r}deg` }] }}
            />
          ))}
        </View>
      ) : (
        <Confetti origin={{ x: width / 2, y: insets.top + 370 }} delay={STAMP_AT} />
      )}

      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 36, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 24, alignItems: 'center', gap: 16 }}>
        <Animated.View entering={mascotIn}>
          <Mascot state="celebrate" size="lg" />
        </Animated.View>

        {/* The one loud thing. */}
        <View style={{ alignItems: 'center', gap: 2 }}>
          <Text variant="display" color={INK} style={{ fontSize: 64, lineHeight: 72 }} accessibilityLabel={`${cedi(saved)} back in your pocket every year`}>
            {cedi(shown)}
          </Text>
          <Text variant="name" color={INK}>
            back in your pocket every year
          </Text>
        </View>

        {/* What was cancelled, as a small receipt: it confirms, it doesn't compete. */}
        <View style={{ alignSelf: 'stretch', paddingHorizontal: 10, paddingTop: 12, paddingBottom: 6 }}>
          <Animated.View
            entering={cardIn}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              paddingVertical: 12,
              paddingHorizontal: 14,
              borderRadius: radius.md,
              backgroundColor: '#FFFFFF',
              borderWidth: border.width,
              borderColor: INK,
              boxShadow: `0 ${elevation.offset}px 0 ${INK}`,
              transform: [{ rotate: '-2deg' }],
            }}>
            <BrandIcon slug={sub.brand} label={sub.name} size={40} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="name" color={INK} style={{ fontSize: 16 }} numberOfLines={1}>
                {sub.name}
              </Text>
              <Text variant="detail" color={SOFT} numberOfLines={1}>
                {cedi(sub.amount)} / {per[sub.cycle]}
              </Text>
            </View>
            <Animated.View entering={stampIn} style={{ paddingVertical: 4, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: accent.tomato, transform: [{ rotate: '-6deg' }] }}>
              <Text variant="label" color={accent.tomato} style={{ fontFamily: 'Nunito_900Black', letterSpacing: 0.6 }}>
                CANCELLED
              </Text>
            </Animated.View>
          </Animated.View>
        </View>

        <Animated.View entering={FadeIn.duration(motion.surface).delay(STAMP_AT + 200)}>
          <Text variant="detail" color="#1E1712B3" style={{ textAlign: 'center' }}>
            We&apos;ll flag it if it ever charges again.
          </Text>
        </Animated.View>

        <View style={{ flex: 1 }} />

        <View style={{ alignSelf: 'stretch' }}>
          <Button label="Done" tone="dark" onPress={() => goBack()} />
        </View>
        <Pressable accessibilityRole="button" hitSlop={12} onPress={undo}>
          <Text variant="name" color={INK} style={{ fontSize: 15 }}>
            Undo
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

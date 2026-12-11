import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, useReducedMotion, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Confetti } from '@/components/confetti';
import { CountUp } from '@/components/count-up';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { cancelSubscription, getSubscription, restoreSubscription, useCancelled } from '@/data/store';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { savedThisYear } from '@/domain/saved';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, motion, radius, space } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);
const yearly = { weekly: 52, monthly: 12, yearly: 1 } as const;
// The card settles first; the confetti and the haptic land as it does.
const LANDED = motion.surface;

/** The still confetti set for reduced motion (DESIGN.md › Confetti): [left, top, w, h, radius, rotate, which colour]. */
const still: [number, number, number, number, number, number, 'violet' | 'ink' | 'faint'][] = [
  [28, 36, 14, 10, 3, -14, 'violet'],
  [300, 22, 5, 16, 3, 22, 'ink'],
  [62, 150, 10, 10, 3, 18, 'faint'],
  [318, 132, 8, 8, 4, 0, 'violet'],
  [176, 4, 5, 16, 3, -30, 'faint'],
];

/**
 * K29 Cancelled (C04): a rare, happy moment on the dark band. A violet tick, then the one loud thing, the yearly
 * saving, which counts up once; confetti and a success haptic land with it. Done goes back; Undo restores the plan.
 */
export default function Cancelled() {
  'use no memo'; // cedi() reads the hide-amounts flag at call time
  useAmountsHidden(); // re-render when amounts are hidden or shown
  const today = useToday();
  const thisYear = savedThisYear(useCancelled(), today);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduce = useReducedMotion();
  // Keep a copy before it leaves the list, so Undo can put it back exactly.
  const [sub] = useState(() => getSubscription(id));
  const saved = sub ? sub.amount * yearly[sub.cycle] : 0;

  useEffect(() => {
    if (!sub) return;
    cancelSubscription(sub.id);
    if (process.env.EXPO_OS === 'web') return;
    const t = setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), LANDED);
    return () => clearTimeout(t);
  }, [sub]);

  if (!sub) return null;

  const undo = () => {
    restoreSubscription(sub);
    router.replace(`/sub/${sub.id}`);
  };

  // The card enters from 0.96 and transparent, 300ms ease-out. Reduced motion keeps the fade only.
  const cardIn = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ scale: reduce ? 1 : 0.96 }] },
      animations: {
        opacity: withTiming(1, { duration: motion.surface, easing: out }),
        transform: [{ scale: withTiming(1, { duration: motion.surface, easing: out }) }],
      },
    };
  };
  // 56 holds about nine characters on a phone; longer savings step down so they stay on one line.
  const big = cedi(saved).length <= 9 ? 56 : 40;
  const tone = { violet: c.aViolet, ink: c.aBandText, faint: c.aBandText2 };

  return (
    <View style={{ flex: 1, backgroundColor: c.aBand, overflow: 'hidden' }}>
      {/* The band is dark in both modes: light status bar text while it shows. */}
      <StatusBar style="light" />
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 16, gap: 24 }}>
        <View style={{ flexDirection: 'row' }}>
          <Pressable
            onPress={() => goBack()}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={4}
            style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 20, backgroundColor: c.aBandFill, opacity: pressed ? 0.7 : 1, alignItems: 'center', justifyContent: 'center' })}>
            <Icon ios="xmark" android="close" size={20} color={c.aBandText} />
          </Pressable>
        </View>

        <View style={{ flex: 1 }} />

        <View>
          {reduce && (
            <View pointerEvents="none" style={{ position: 'absolute', top: -24, left: 0, right: 0, height: 200 }}>
              {still.map(([x, y, w, h, r, rot, k], i) => (
                <Animated.View
                  key={i}
                  entering={FadeIn.duration(motion.fast)}
                  style={{ position: 'absolute', left: `${(x / 350) * 100}%`, top: y, width: w, height: h, borderRadius: r, backgroundColor: tone[k], transform: [{ rotate: `${rot}deg` }] }}
                />
              ))}
            </View>
          )}
          <Animated.View entering={cardIn}>
            <View style={{ alignItems: 'center', gap: 12 }}>
              <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.aViolet, alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                <Icon ios="checkmark" android="check" size={32} color={c.aOnViolet} />
              </View>
              <Text variant="body" color={c.aBandText2} style={{ textAlign: 'center', fontSize: 18, lineHeight: 24 }}>
                {sub.name} cancelled
              </Text>
              <View accessible accessibilityLabel={`${cedi(saved)} saved every year`}>
                <CountUp value={saved} color={c.aBandText} style={{ textAlign: 'center', fontFamily: fonts.body, fontSize: big, lineHeight: big + 6, letterSpacing: -big * 0.05 }} />
              </View>
              <Text variant="body" color={c.aViolet} style={{ textAlign: 'center' }}>
                saved every year
              </Text>
            </View>
            {thisYear > 0 && (
              <View accessible accessibilityLabel={`Saved this year: ${cedi(thisYear)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 24, minHeight: 52, paddingHorizontal: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.aBandFill }}>
                <Text variant="caption" color={c.aBandText2} style={{ flex: 1 }}>
                  Saved this year
                </Text>
                <Text variant="body" color={c.aBandText}>
                  {cedi(thisYear)}
                </Text>
              </View>
            )}
          </Animated.View>
        </View>

        <View style={{ flex: 1 }} />

        <View style={{ gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Done"
            onPress={() => goBack()}
            style={({ pressed }) => ({ height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: c.aBandText, opacity: pressed ? 0.8 : 1 })}>
            <Text variant="body" color={c.aBand}>
              Done
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Undo, keep ${sub.name}`}
            onPress={undo}
            style={({ pressed }) => ({ height: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: c.aBandFill, opacity: pressed ? 0.6 : 1 })}>
            <Text variant="body" color={c.aBandText}>
              Undo
            </Text>
          </Pressable>
        </View>
      </View>
      {/* Confetti bursts from the card as it lands; under reduced motion the still set above stands in. */}
      {!reduce && <Confetti origin={{ x: width / 2, y: height * 0.4 }} delay={LANDED} />}
    </View>
  );
}

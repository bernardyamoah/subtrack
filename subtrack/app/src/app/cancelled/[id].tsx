import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, FadeIn, useReducedMotion, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { Confetti } from '@/components/confetti';
import { MeshBackground } from '@/components/mesh';
import { CountUp } from '@/components/count-up';
import { IconButton } from '@/components/icon-button';
import { Chip, InkCard } from '@/components/ink';
import { Text } from '@/components/text';
import { getSubscription, removeSubscription, restoreSubscription } from '@/data/store';
import { cedi } from '@/domain/money';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, layout, motion, radius, space } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);
const yearly = { weekly: 52, monthly: 12, yearly: 1 } as const;
// The card settles first; the confetti and the haptic land as it does.
const LANDED = motion.surface;

/** The still confetti set for reduced motion (DESIGN.md › Confetti): [left, top, w, h, radius, rotate, which colour]. */
const still: [number, number, number, number, number, number, 'sun' | 'ink' | 'faint'][] = [
  [28, 36, 14, 10, 3, -14, 'sun'],
  [300, 22, 5, 16, 3, 22, 'ink'],
  [62, 150, 10, 10, 3, 18, 'faint'],
  [318, 132, 8, 8, 4, 0, 'sun'],
  [176, 4, 5, 16, 3, -30, 'faint'],
];

/**
 * K29 Cancelled: a rare, happy moment. The ink card holds the one loud thing, the yearly saving,
 * which counts up once; confetti and a success haptic land with it. Done goes back; Undo restores the plan.
 */
export default function Cancelled() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  // Keep a copy before it leaves the list, so Undo can put it back exactly.
  const [sub] = useState(() => getSubscription(id));
  const saved = sub ? sub.amount * yearly[sub.cycle] : 0;

  useEffect(() => {
    if (!sub) return;
    removeSubscription(sub.id);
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
  const tone = { sun: accent.sun, ink: c.ink, faint: c.inkFaint };

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, overflow: 'hidden' }}>
      {/* Mascot screen: mesh and grain behind, a fixed sibling of the content. */}
      <MeshBackground />
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 16, gap: 24 }}>
        <View style={{ flexDirection: 'row' }}>
          <IconButton ios="xmark" android="close" label="Close" onPress={() => goBack()} />
        </View>

        <View>
          {reduce && (
            <View pointerEvents="none" style={{ position: 'absolute', top: -24, left: 0, right: 0, height: 200 }}>
              {still.map(([x, y, w, h, r, rot, k], i) => (
                <Animated.View key={i} entering={FadeIn.duration(motion.fast)} style={{ position: 'absolute', left: `${(x / 350) * 100}%`, top: y, width: w, height: h, borderRadius: r, backgroundColor: tone[k], transform: [{ rotate: `${rot}deg` }] }} />
              ))}
            </View>
          )}
          <Animated.View entering={cardIn}>
            <InkCard style={{ alignItems: 'center', paddingVertical: 28, gap: 12 }}>
              <BrandIcon slug={sub.brand} label={sub.name} size={56} />
              <Text variant="body" color={c.heroSoft} style={{ textAlign: 'center' }}>
                {sub.name} cancelled
              </Text>
              <View accessible accessibilityLabel={`${cedi(saved)} saved every year`}>
                <CountUp value={saved} color={c.heroInk} style={{ textAlign: 'center' }} />
              </View>
              <View style={{ alignSelf: 'center' }}>
                <Chip tone="sun" label="Saved every year" />
              </View>
            </InkCard>
          </Animated.View>
        </View>

        <View style={{ flex: 1 }} />

        <View style={{ gap: 4 }}>
          <Button label="Done" onPress={() => goBack()} />
          <Pressable accessibilityRole="button" accessibilityLabel={`Undo, keep ${sub.name}`} onPress={undo} style={({ pressed }) => ({ height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: pressed ? c.fill : 'transparent' })}>
            <Text variant="body">Undo</Text>
          </Pressable>
        </View>
      </View>
      {/* Confetti bursts from the card as it lands; under reduced motion the still set above stands in. */}
      {!reduce && <Confetti origin={{ x: width / 2, y: insets.top + 200 }} delay={LANDED} />}
    </View>
  );
}

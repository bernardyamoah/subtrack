import { nextAfter, prepareSetup } from '@/data/onboarding';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { SmsBubble } from '@/components/sms-bubble';
import { SubRow } from '@/components/sub-row';
import { Text } from '@/components/text';
import { findSubscription } from '@/data/mock';
import { useTheme } from '@/theme/theme';
import { accent, border, motion } from '@/theme/tokens';

const SPLASH_MS = 1100;

/** 01 Splash: the coin pops in, then it hands over to the welcome. */
function Splash() {
  const reduce = useReducedMotion();
  const fan = useSharedValue(0);
  useEffect(() => {
    fan.value = withDelay(150, withSpring(1, { duration: 500, dampingRatio: 0.6 }));
  }, [fan]);
  const logo = useAnimatedStyle(() => ({ transform: [{ rotate: `${reduce ? 0 : -6 * fan.value}deg` }, { scale: 0.9 + 0.1 * fan.value }] }));

  return (
    <Animated.View exiting={FadeOut.duration(motion.base)} style={{ position: 'absolute', inset: 0, backgroundColor: accent.sun, alignItems: 'center', justifyContent: 'center', gap: 14, zIndex: 2 }}>
      <Animated.View style={logo}>
        <Image source={require('@/assets/images/splash-icon.png')} style={{ width: 120, height: 120 }} accessibilityLabel="subtrack logo" />
      </Animated.View>
      <Text variant="display" color={accent.onAccent} style={{ fontSize: 52, lineHeight: 56, letterSpacing: -2 }}>
        subtrack
      </Text>
      <Text variant="body" color={accent.onAccent} style={{ fontFamily: 'DMSans_600SemiBold' }}>
        every cedi that leaves on repeat
      </Text>
    </Animated.View>
  );
}

function DetectArt() {
  const netflix = findSubscription('netflix')!;
  return (
    <View style={{ gap: 20, paddingHorizontal: 28 }}>
      <SmsBubble from="Ecobank" text="Your card ending 4471 was debited GHS 140.00 at NETFLIX.COM." style={{ transform: [{ rotate: '-1.5deg' }] }} />
      <View style={{ alignSelf: 'center', width: 40, height: 40, borderRadius: 20, backgroundColor: accent.sun, borderWidth: border.width, borderColor: accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios="arrow.down" android="arrow_downward" size={20} color={accent.onAccent} />
      </View>
      <SubRow sub={netflix} />
    </View>
  );
}

/**
 * 02 Welcome: one screen, not a tour. One text becoming one plan, a title, a line, a button.
 * Room around each piece does more than a third chip would; the trust line is small print.
 */
export default function Welcome() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [splash, setSplash] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setSplash(false), SPLASH_MS);
    return () => clearTimeout(t);
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <View style={{ flex: 1, paddingTop: insets.top + 24, justifyContent: 'center' }}>
        <DetectArt />
      </View>
      <Animated.View entering={FadeIn.duration(motion.base)} style={{ paddingHorizontal: 24, paddingBottom: insets.bottom + 20, gap: 12 }}>
        <Text variant="title" accessibilityRole="header" style={{ fontSize: 34, lineHeight: 37 }}>
          Every cedi that leaves, found for you.
        </Text>
        <View style={{ paddingTop: 24 }}>
          <Button
            label="Get started"
            onPress={async () => {
              // Steps already done (texts allowed, Gmail connected, AI on) are skipped.
              await prepareSetup();
              router.push(nextAfter('sources'));
            }}
          />
        </View>
      </Animated.View>
      {splash && <Splash />}
    </View>
  );
}

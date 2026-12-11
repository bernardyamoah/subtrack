import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { CountUp } from '@/components/count-up';
import { Text } from '@/components/text';
import { prepareSetup } from '@/data/onboarding';
import { ticksPath } from '@/domain/rings';
import { LogoOrbit } from '@/features/onboarding/art';
import { useLoop } from '@/features/onboarding/timing';
import { OnbScreen } from '@/features/onboarding/screen';
import { useTheme } from '@/theme/theme';
import { fonts, motion } from '@/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const out = Easing.bezier(...motion.easing.out);

// A sample ring: 72 ticks, the first 26 violet (what's paid so far), 8 plans round it.
const TICKS = 72;
const PAID = 26;
const ORBIT = 152;
const LOGO = 36;
const BOX = 2 * ORBIT + LOGO;
const O = BOX / 2;
const LOGOS = [
  { slug: 'netflix', name: 'Netflix' },
  { slug: 'spotify', name: 'Spotify' },
  { slug: 'chatgpt', name: 'ChatGPT' },
  { slug: 'youtube', name: 'YouTube' },
  { slug: 'dstv', name: 'DStv' },
  { slug: 'mtn', name: 'MTN' },
  { slug: 'googleone', name: 'Google One' },
  { slug: 'applemusic', name: 'Apple Music' },
];

/** Ticks flattened for ticksPath: x1, y1, x2, y2, k; every ninth one longer. */
const segs = (keep: (k: number) => boolean) =>
  Array.from({ length: TICKS }, (_, k) => k)
    .filter(keep)
    .flatMap((k) => {
      const t = (2 * Math.PI * k) / TICKS - Math.PI / 2;
      const r1 = k % 9 === 0 ? 92 : 102;
      return [O + r1 * Math.cos(t), O + r1 * Math.sin(t), O + 120 * Math.cos(t), O + 120 * Math.sin(t), k];
    });
const PAID_SEGS = segs((k) => k < PAID);
const REST_SEGS = segs((k) => k >= PAID);
// The whole dial as plain paths: what shows where animated props don't run (the web), and the sweep's end.
const PAID_D = ticksPath(PAID_SEGS, TICKS, -1, 1, 1);
const REST_D = ticksPath(REST_SEGS, TICKS, -1, 1, 1);

/** The dial: ticks sweep in clockwise over 700 ms on mount. Reduced motion: drawn whole. */
function Dial() {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const sweep = useSharedValue(reduce ? 1 : 0);
  useEffect(() => {
    if (!reduce) sweep.set(withTiming(1, { duration: 700, easing: out }));
  }, [reduce, sweep]);
  const paid = useAnimatedProps(() => ({ d: ticksPath(PAID_SEGS, TICKS, -1, sweep.get(), 1) }));
  const rest = useAnimatedProps(() => ({ d: ticksPath(REST_SEGS, TICKS, -1, sweep.get(), 1) }));
  return (
    <Svg width={BOX} height={BOX} style={{ position: 'absolute' }}>
      <AnimatedPath d={REST_D} animatedProps={rest} stroke={c.aBandFill} strokeWidth={3} strokeLinecap="round" />
      <AnimatedPath d={PAID_D} animatedProps={paid} stroke={c.aViolet} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

/** G02 Welcome: a sample ring of plans on the band, one line, Start. */
export default function Welcome() {
  const { c } = useTheme();
  // The orbit turns once a minute while the screen is up; reduced motion holds it still.
  const turn = useLoop(60_000, 0);

  return (
    <OnbScreen
      tone="band"
      stageLabel="A ring of 11 plans, 659 cedis a month"
      stage={
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <LogoOrbit logos={LOGOS} radius={ORBIT} size={LOGO} start={10} delay={200} turn={turn}>
            <Dial />
            <View style={{ alignItems: 'center', gap: 2 }}>
              <CountUp value={659} color={c.aBandText} style={{ fontFamily: fonts.body, fontSize: 34, lineHeight: 40, letterSpacing: -1.4, textAlign: 'center' }} />
              <Text variant="bodyRegular" color={c.aBandText2} style={{ fontSize: 14, lineHeight: 18 }}>
                11 plans
              </Text>
            </View>
          </LogoOrbit>
        </View>
      }
      title="Every plan you pay for, in one ring."
      primary={{
        label: 'Start',
        onPress: async () => {
          // Steps already done (texts allowed, Gmail connected, AI on) are skipped. Where you are comes first.
          await prepareSetup();
          router.push('/onboarding/country');
        },
      }}
    />
  );
}

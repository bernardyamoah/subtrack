import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { BrandIcon } from '@/components/brand-icon';
import { Text } from '@/components/text';
import { connectGmail } from '@/data/gmail';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { format } from '@/domain/currency';
import { Envelope } from '@/features/onboarding/art';
import { overshoot, span, useLoop } from '@/features/onboarding/timing';
import { OnbScreen } from '@/features/onboarding/screen';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

// The art box: three receipts fanned over the envelope. Each sits at x, y with a slight turn; the envelope below.
const W = 312;
const ROW = { w: 250, h: 64 };
const ENV = { x: 56, y: 200, w: 200, h: 128 };
// The sample receipts are in cedis whatever the home currency, as the texts are.
const RECEIPTS = [
  { slug: 'netflix', name: 'Netflix', amount: 140, x: 0, y: 0, turn: 4 },
  { slug: 'spotify', name: 'Spotify', amount: 59, x: 62, y: 56, turn: -3 },
  { slug: 'youtube', name: 'YouTube', amount: 75, x: 32, y: 128, turn: 1 },
];
const STAGGER = 0.08 / 3.6; // 80 ms of the 3.6 s loop

/** A receipt that flies up out of the envelope to its place, turning as it goes; all fade before the loop restarts. */
function Receipt({ r, i, t }: { r: (typeof RECEIPTS)[number]; i: number; t: SharedValue<number> }) {
  const { c } = useTheme();
  const dx = ENV.x + ENV.w / 2 - (r.x + ROW.w / 2);
  const dy = ENV.y + ENV.h / 2 - (r.y + ROW.h / 2);
  const fly = useAnimatedStyle(() => {
    const a = 0.08 + i * STAGGER;
    const p = overshoot(span(t.get(), a, a + 0.16));
    const out = 1 - span(t.get(), 0.88, 0.97);
    return {
      opacity: Math.min(1, span(t.get(), a, a + 0.06)) * out,
      transform: [{ translateX: dx * (1 - p) }, { translateY: dy * (1 - p) }, { scale: 0.5 + 0.5 * p }, { rotate: `${r.turn * p}deg` }],
    };
  });
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: r.x, top: r.y, width: ROW.w, height: ROW.h, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous' },
        fly,
      ]}>
      <BrandIcon slug={r.slug} label={r.name} size={36} />
      <Text variant="body" color={c.aText} style={{ flex: 1 }} numberOfLines={1}>
        {r.name}
      </Text>
      <Text variant="body" color={c.aText}>
        {format(r.amount, 'GHS')}
      </Text>
    </Animated.View>
  );
}

/** Receipts fly up out of the envelope, 80 ms apart, every 3.6 s. Reduced motion: fanned out, still. */
function GmailStage() {
  const t = useLoop(3600, 0.6);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: W, height: ENV.y + ENV.h }}>
        <View style={{ position: 'absolute', left: ENV.x, top: ENV.y }}>
          <Envelope />
        </View>
        {RECEIPTS.map((r, i) => (
          <Receipt key={r.slug} r={r} i={i} t={t} />
        ))}
      </View>
    </View>
  );
}

/** G06 Gmail (O05). Connected: next source or the scan; cancelled: stays; failed: gmail-failed. */
export default function Gmail() {
  const [busy, setBusy] = useState(false);
  const connect = async () => {
    if (busy) return;
    setBusy(true);
    const r = await connectGmail();
    setBusy(false);
    if (r === 'cancelled') return;
    if (r === 'failed') return router.push('/onboarding/gmail-failed');
    markConnected('gmail');
    router.push(nextAfter('gmail'));
  };

  return (
    <OnbScreen
      tone="wash"
      back
      step={stepLabel('gmail')}
      stage={<GmailStage />}
      stageLabel={`Receipts from Gmail: ${RECEIPTS.map((r) => `${r.name}, ${format(r.amount, 'GHS')}`).join('; ')}`}
      title="Add receipts from Gmail"
      primary={{ label: busy ? 'Connecting…' : 'Continue with Google', onPress: connect, disabled: busy }}
      secondary={{ label: 'Skip', onPress: () => router.push(nextAfter('gmail')) }}
    />
  );
}

import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { connectGmail } from '@/data/gmail';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { format } from '@/domain/currency';
import { AStep } from '@/screens/onboarding-step';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

// The sample receipts are in cedis whatever the home currency, as the texts are.
const ghs = (n: number) => format(n, 'GHS');

const receipts = [
  { slug: 'netflix', name: 'Netflix', line: 'Receipt · 18 Nov', amount: 140 },
  { slug: 'spotify', name: 'Spotify', line: 'Receipt · 12 Nov', amount: 23 },
  { slug: 'icloud', name: 'Apple', line: 'iCloud+ · 2 Nov', amount: 15 },
];

/** Three receipts as Gmail holds them, on the band. */
function Receipts() {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }} accessible accessibilityLabel={`Receipts we read: ${receipts.map((r) => `${r.name}, ${ghs(r.amount)}`).join('; ')}`}>
      {receipts.map((r) => (
        <View key={r.slug} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.aBandFill, borderRadius: radius.lg, borderCurve: 'continuous', paddingHorizontal: 12, paddingVertical: 12 }}>
          <BrandIcon slug={r.slug} label={r.name} size={32} outline="transparent" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="body" color={c.aBandText} numberOfLines={1}>
              {r.name}
            </Text>
            <Text variant="caption" color={c.aBandText2} numberOfLines={1}>
              {r.line}
            </Text>
          </View>
          <Text variant="body" color={c.aBandText}>
            {ghs(r.amount)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * G06 Gmail (O05). Receipts on the band; under it what we read and what we leave. Connected: next source or the
 * scan; cancelled: stays; failed: gmail-failed.
 */
export default function Gmail() {
  const { c } = useTheme();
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

  const line = (on: boolean, label: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Icon ios={on ? 'checkmark' : 'xmark'} android={on ? 'check' : 'close'} size={18} color={on ? c.aSuccess : c.aText3} />
      <Text variant="bodyRegular" color={on ? c.aText : c.aText3} style={{ flex: 1, fontSize: 15, lineHeight: 20 }}>
        {label}
      </Text>
    </View>
  );

  return (
    <AStep
      step={stepLabel('gmail')}
      title="Add Gmail receipts."
      band={<Receipts />}
      primary={{ label: busy ? 'Connecting…' : 'Continue with Google', onPress: connect, disabled: busy }}
      secondary={{ label: 'Skip', onPress: () => router.push(nextAfter('gmail')) }}>
      <View accessible accessibilityLabel="We read receipts and renewals, and nothing else" style={{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 14, gap: 12 }}>
        {line(true, 'Receipts and renewals')}
        {line(false, 'Everything else')}
      </View>
    </AStep>
  );
}

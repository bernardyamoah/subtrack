import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { connectGmail } from '@/data/gmail';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { goBack } from '@/navigation/go-back';
import { AStep } from '@/screens/onboarding-step';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

/** G07 Gmail didn't connect: one line of why on `aDangerSoft`, then "Try again" or carry on without it. */
export default function GmailFailed() {
  const { c } = useTheme();
  const [busy, setBusy] = useState(false);
  const retry = async () => {
    if (busy) return;
    setBusy(true);
    const r = await connectGmail();
    setBusy(false);
    if (typeof r !== 'object') return;
    markConnected('gmail');
    router.replace(nextAfter('gmail'));
  };

  return (
    <AStep
      step={stepLabel('gmail')}
      title="Gmail didn’t connect."
      subtitle="Google closed before we got access."
      onBack={() => goBack('/onboarding/gmail')}
      primary={{ label: busy ? 'Connecting…' : 'Try again', onPress: retry, disabled: busy }}
      secondary={{ label: 'Skip Gmail', onPress: () => router.replace(nextAfter('gmail')) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.aDangerSoft, borderRadius: radius.lg, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 14 }}>
        <Icon ios="exclamationmark.circle" android="error" size={20} color={c.aDanger} />
        <Text variant="bodyRegular" color={c.aDanger} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
          Tap Allow on the Google screen, then try again.
        </Text>
      </View>
    </AStep>
  );
}

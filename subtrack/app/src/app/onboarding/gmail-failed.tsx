import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Mascot } from '@/components/mascot';
import { OnboardingStep, QuietLink } from '@/components/onboarding';
import { Text } from '@/components/text';
import { connectGmail } from '@/data/gmail';
import { isConnected, markConnected, nextAfter } from '@/data/onboarding';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/** K15 Gmail didn't connect (O05b): the sad mascot where the stack was (no ink card), try again or carry on without it. */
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
    <OnboardingStep
      title="Gmail didn’t connect."
      hero={
        <View style={{ alignItems: 'center' }}>
          <Mascot state="sad" size="xl" />
        </View>
      }
      action={busy ? 'Connecting…' : 'Try again'}
      onAction={retry}
      disabled={busy}
      secondary={<QuietLink label="Skip Gmail" onPress={() => router.replace(nextAfter('gmail'))} />}>
      {isConnected('sms') && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', height: 32, paddingHorizontal: 12, borderRadius: radius.pill, backgroundColor: c.successSoft }}>
          <Icon ios="text.bubble" android="chat" size={16} color={c.success} />
          <Text variant="body" color={c.success} style={{ fontFamily: fonts.bodySemi }}>
            Payment texts are still on
          </Text>
        </View>
      )}
    </OnboardingStep>
  );
}

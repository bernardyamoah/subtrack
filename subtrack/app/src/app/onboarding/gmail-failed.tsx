import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { SetupScreen } from '@/components/setup-screen';
import { StepBadge } from '@/components/step-badge';
import { Text } from '@/components/text';
import { connectGmail } from '@/data/gmail';
import { isConnected, markConnected, nextAfter } from '@/data/onboarding';
import { accent, border } from '@/theme/tokens';

/** 07h Gmail didn't connect: try again, or carry on without it. */
export default function GmailFailed() {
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
    <SetupScreen
      hero={<StepBadge ios="envelope.badge" android="unsubscribe" fill={accent.tomato} color="#FFFFFF" />}
      title={'Gmail didn’t\nconnect.'}
      action={busy ? 'Connecting…' : 'Try again'}
      onAction={retry}
      disabled={busy}
      secondary={
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.replace(nextAfter('gmail'))}>
          <Text variant="label" style={{ fontSize: 15 }}>
            Continue without Gmail
          </Text>
        </Pressable>
      }>
      {isConnected('sms') && (
        <View style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: accent.mint, borderWidth: border.width, borderColor: accent.lineOnAccent }}>
          <Icon ios="message" android="sms" size={16} color={accent.onAccent} />
          <Text variant="label" color={accent.onAccent}>
            Payment texts are still on
          </Text>
        </View>
      )}
    </SetupScreen>
  );
}

import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { ReadBox } from '@/components/read-box';
import { SetupScreen } from '@/components/setup-screen';
import { StepBadge } from '@/components/step-badge';
import { Text } from '@/components/text';
import { connectGmail } from '@/data/gmail';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { accent } from '@/theme/tokens';

const services = ['netflix', 'spotify', 'youtube', 'googleone', 'chatgpt', 'notion', 'duolingo', 'canva', 'dstv'];

/** 07g Gmail explainer. Connected → next source or the scan; cancelled → stays; failed → 07h. */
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
    <SetupScreen
      step={stepLabel('gmail')}
      hero={<StepBadge ios="envelope.badge" android="mark_email_read" fill={accent.sun} />}
      title={'Here’s what we\nread in Gmail.'}
      action={busy ? 'Connecting…' : 'Continue with Google'}
      onAction={connect}
      disabled={busy}
      secondary={
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.push(nextAfter('gmail'))}>
          <Text variant="label" style={{ fontSize: 15 }}>
            Skip Gmail
          </Text>
        </Pressable>
      }>
      <ReadBox read items={['Receipts from shops and apps', 'Renewal and billing emails', 'Just the amount, shop and date']}>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', paddingTop: 2 }}>
          {services.map((s) => (
            <BrandIcon key={s} slug={s} size={28} />
          ))}
        </View>
      </ReadBox>
    </SetupScreen>
  );
}

import { router } from 'expo-router';
import { useState } from 'react';

import { CardStack, KeepCard, LogoStrip, Message, OnboardingStep, QuietLink, useStackColors } from '@/components/onboarding';
import { connectGmail } from '@/data/gmail';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { format } from '@/domain/currency';

// The sample texts are in cedis whatever the home currency: they are Ghanaian texts.
const ghs = (n: number) => format(n, 'GHS');

/** Receipts we read: real logos of the services that email them. */
const senders = ['netflix', 'spotify', 'youtube', 'googleone', 'chatgpt', 'notion', 'duolingo', 'canva', 'dstv'];

/**
 * K14 Gmail (O05). The receipt on the grey card behind, all we keep on the ink card, a strip of the receipts we
 * read. Connected: next source or the scan; cancelled: stays; failed: gmail-failed.
 */
export default function Gmail() {
  const colors = useStackColors();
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
    <OnboardingStep
      step={stepLabel('gmail')}
      title="Here’s what we read in Gmail."
      action={busy ? 'Connecting…' : 'Continue with Google'}
      onAction={connect}
      disabled={busy}
      secondary={<QuietLink label="Not now" onPress={() => router.push(nextAfter('gmail'))} />}
      hero={
        <CardStack
          back={[
            { tone: 'far', inset: 50, radius: 18 },
            {
              tone: 'near',
              inset: 20,
              radius: 22,
              content: <Message brand="netflix" from="Netflix" when="2 Nov" subject="Your receipt" fg={colors.near.fg} text="Standard plan. GH₵ 140.00 paid with Visa ending 4471." />,
            },
          ]}
          front={<KeepCard figure={ghs(140)} chips={['Netflix', '2 Nov']} a11y={`All we keep: the amount, ${ghs(140)}, the service, Netflix, and the date, 2 November`} />}
        />
      }>
      <LogoStrip label="Receipts we read" slugs={senders} />
    </OnboardingStep>
  );
}

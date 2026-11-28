import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { Text } from '@/components/text';

import { CardStack, KeepCard, LogoStrip, Mark, Message, OnboardingStep, QuietLink, useStackColors } from '@/components/onboarding';
import { connectGmail } from '@/data/gmail';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { format } from '@/domain/currency';
import { fonts } from '@/theme/tokens';

// The sample texts are in cedis whatever the home currency: they are Ghanaian texts.
const ghs = (n: number) => format(n, 'GHS');

const MARK = { amount: 360, date: 560, rest: 660 } as const;
const RECEIPT = 'Standard plan. GH₵ 140.00 paid with Visa ending 4471.';

/** A receipt waiting further back in the inbox: just its sender and date, on a short tab. */
function Tab({ slug, from, when, fg }: { slug: string; from: string; when: string; fg: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 2 }} accessible accessibilityLabel={`${from}, ${when}`}>
      <BrandIcon slug={slug} label={from} size={16} outline="transparent" />
      <Text variant="caption" color={fg} style={{ flex: 1, fontFamily: fonts.bodySemi }} numberOfLines={1}>
        {from}
      </Text>
      <Text variant="caption" color={fg}>
        {when}
      </Text>
    </View>
  );
}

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
          staged
          back={[
            // M3 (BRIEF.md › O, stack stories): receipts fan up out of the inbox, then Netflix's comes forward and is read.
            { tone: 'far', inset: 64, radius: 16, at: 0, by: 16, content: <Tab slug="youtube" from="YouTube" when="30 Oct" fg={colors.far.fg} /> },
            { tone: 'stack2', inset: 42, radius: 18, at: 60, by: 16, content: <Tab slug="spotify" from="Spotify" when="1 Nov" fg={colors.stack2.fg} /> },
            {
              tone: 'near',
              inset: 20,
              radius: 22,
              at: 120,
              by: 28,
              content: (
                <Message
                  brand="netflix"
                  from="Netflix"
                  when="2 Nov"
                  whenAt={MARK.date}
                  subject="Your receipt"
                  fg={colors.near.fg}
                  text={RECEIPT}
                  body={
                    <>
                      Standard plan.{' '}
                      <Mark at={MARK.amount} fg={colors.near.fg}>
                        GH₵ 140.00
                      </Mark>{' '}
                      paid with{' '}
                      <Mark at={MARK.rest} dim fg={colors.near.fg}>
                        Visa ending 4471.
                      </Mark>
                    </>
                  }
                />
              ),
            },
          ]}
          front={<KeepCard figure={ghs(140)} chips={['Netflix', '2 Nov']} at={{ figure: 380, chips: [460, 580] }} a11y={`All we keep: the amount, ${ghs(140)}, the service, Netflix, and the date, 2 November`} />}
        />
      }>
      <LogoStrip label="Receipts we read" slugs={senders} />
    </OnboardingStep>
  );
}

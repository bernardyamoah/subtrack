import { router } from 'expo-router';
import { PermissionsAndroid } from 'react-native';

import { CardStack, KeepCard, LogoStrip, Mark, Message, OnboardingStep, QuietLink, useStackColors } from '@/components/onboarding';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { format } from '@/domain/currency';

// The sample texts are in cedis whatever the home currency: they are Ghanaian texts.
const ghs = (n: number) => format(n, 'GHS');

/** Who the texts come from: wallets first, then banks. Real logos. */
// M2 (BRIEF.md › O, stack stories): the text is read. The three facts we keep are marked in reading order, each
// landing on the ink card a beat later; then the rest of the text fades, because we leave it.
const MARK = { amount: 280, shop: 400, time: 520, rest: 660 } as const;
const KEEP_AT = { figure: 300, chips: [420, 540] };
const SMS = 'Payment made for GHS 42.00 to BOLT. Current Balance: GHS 318.50. Fee charged: GHS 0.00.';

function SmsRead({ fg }: { fg: string }) {
  return (
    <Message
      brand="mtnmomo"
      from="MTN MoMo"
      when="08:10"
      whenAt={MARK.time}
      fg={fg}
      text={SMS}
      body={
        <>
          Payment made for{' '}
          <Mark at={MARK.amount} fg={fg}>
            GHS 42.00
          </Mark>{' '}
          to{' '}
          <Mark at={MARK.shop} fg={fg}>
            BOLT
          </Mark>
          .{' '}
          <Mark at={MARK.rest} dim fg={fg}>
            Current Balance: GHS 318.50. Fee charged: GHS 0.00.
          </Mark>
        </>
      }
    />
  );
}

const senders = ['mtnmomo', 'telecelcash', 'atmoney', 'ecobank', 'gcb', 'stanbic', 'absa', 'fidelity', 'calbank'];

/** Asks for READ_SMS on Android; elsewhere (web preview) it just continues with the sample inbox. */
async function requestSms() {
  if (process.env.EXPO_OS !== 'android') return true;
  // Reading the inbox (READ_SMS) and hearing a text as it arrives (RECEIVE_SMS) are two permissions:
  // without the second, nothing is read until the app is opened again. One "Allow" covers both.
  const result = await PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.READ_SMS, PermissionsAndroid.PERMISSIONS.RECEIVE_SMS]);
  return result[PermissionsAndroid.PERMISSIONS.READ_SMS] === PermissionsAndroid.RESULTS.GRANTED;
}

/** O04 on the phone: Android asks for SMS access; an iPhone can't give it, so it sets up a Shortcut instead (I02). */
export default function Permission() {
  return process.env.EXPO_OS === 'ios' ? <ShortcutIntro /> : <SmsPermission />;
}

/**
 * I02 Texts (iOS): the same stack, but the ink card is what the Shortcut sends over. Set up → the I03 pager;
 * skipped → the next source.
 */
function ShortcutIntro() {
  const colors = useStackColors();
  return (
    <OnboardingStep
      step={stepLabel('sms')}
      within={0.2}
      title="iPhone keeps texts private. A Shortcut sends payments here."
      action="Set up Shortcut"
      onAction={() => router.push('/onboarding/shortcut')}
      secondary={<QuietLink label="Skip for now" onPress={() => router.push(nextAfter('sms'))} />}
      hero={
        <CardStack
          staged
          back={[
            { tone: 'far', inset: 50, radius: 18 },
            {
              tone: 'near',
              inset: 20,
              radius: 22,
              content: <SmsRead fg={colors.near.fg} />,
            },
          ]}
          front={<KeepCard label="Sent by your Shortcut" figure={ghs(42)} chips={['Bolt', 'Today 08:10']} at={KEEP_AT} a11y={`Sent by your Shortcut: ${ghs(42)} to Bolt, today 08:10`} />}
        />
      }>
      <LogoStrip label="Works with" slugs={senders} />
    </OnboardingStep>
  );
}

/**
 * K12 SMS permission (O04). The raw text on the grey card behind, all we keep from it on the ink card in front,
 * and a strip of the senders we read. Allowed: next source or the scan; denied: sms-denied.
 */
function SmsPermission() {
  const colors = useStackColors();
  const allow = async () => {
    if (!(await requestSms())) return router.push('/onboarding/sms-denied');
    markConnected('sms');
    router.push(nextAfter('sms'));
  };

  return (
    <OnboardingStep
      step={stepLabel('sms')}
      title="Here’s exactly what we read."
      action="Allow SMS access"
      onAction={allow}
      secondary={<QuietLink label="Not now" onPress={() => router.push(nextAfter('sms'))} />}
      hero={
        <CardStack
          staged
          back={[
            { tone: 'far', inset: 50, radius: 18 },
            {
              tone: 'near',
              inset: 20,
              radius: 22,
              content: <SmsRead fg={colors.near.fg} />,
            },
          ]}
          front={<KeepCard figure={ghs(42)} chips={['Bolt', 'Today 08:10']} at={KEEP_AT} a11y={`All we keep: the amount, ${ghs(42)}, the shop, Bolt, and the time, today 08:10`} />}
        />
      }>
      <LogoStrip label="Senders we read" slugs={senders} />
    </OnboardingStep>
  );
}

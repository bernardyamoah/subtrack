import { router } from 'expo-router';
import { PermissionsAndroid, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { format } from '@/domain/currency';
import { ACaption, AStep, BandMessage, KeptRow } from '@/screens/onboarding-step';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

// The sample texts are in cedis whatever the home currency: they are Ghanaian texts.
const ghs = (n: number) => format(n, 'GHS');

const SMS = 'Payment made for GHS 42.00 to BOLT. Current Balance: GHS 318.00. Transaction ID: 77310492.';
const sms = <BandMessage brand="mtnmomo" from="MTN MoMo" when="08:10" text={SMS} lines={2} />;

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

/** What we keep from the sample text: Bolt, when, the amount. */
function Kept({ label }: { label: string }) {
  return (
    <>
      <ACaption>{label}</ACaption>
      <KeptRow name="Bolt" detail="Today 08:10 · MTN MoMo" amount={ghs(42)} a11y={`${label}: the amount, ${ghs(42)}, the shop, Bolt, and the time, today 08:10`} />
    </>
  );
}

/** I02 Texts (iOS): the same text, but what we keep is what the Shortcut sends over. Set up → the I03 pager. */
function ShortcutIntro() {
  return (
    <AStep
      step={stepLabel('sms')}
      within={0.2}
      title="iPhone keeps texts private. A Shortcut sends payments here."
      band={sms}
      primary={{ label: 'Set up Shortcut', onPress: () => router.push('/onboarding/shortcut') }}
      secondary={{ label: 'Skip for now', onPress: () => router.push(nextAfter('sms')) }}>
      <Kept label="Sent by your Shortcut" />
    </AStep>
  );
}

/**
 * G04 SMS permission (O04). The raw text on the band, what we keep from it under it, and what we skip. Allowed:
 * next source or the scan; denied: sms-denied.
 */
function SmsPermission() {
  const { c } = useTheme();
  const allow = async () => {
    if (!(await requestSms())) return router.push('/onboarding/sms-denied');
    markConnected('sms');
    router.push(nextAfter('sms'));
  };

  return (
    <AStep
      step={stepLabel('sms')}
      title="Here’s exactly what we read."
      band={sms}
      primary={{ label: 'Allow SMS access', onPress: allow }}
      secondary={{ label: 'Not now', onPress: () => router.push(nextAfter('sms')) }}>
      <Kept label="What we keep" />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 14 }}>
        <Icon ios="eye.slash" android="visibility_off" size={20} color={c.aText2} />
        <Text variant="bodyRegular" color={c.aText2} style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>
          Personal chats and OTPs: skipped.
        </Text>
      </View>
    </AStep>
  );
}

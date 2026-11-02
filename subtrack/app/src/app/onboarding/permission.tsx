import { router } from 'expo-router';
import { PermissionsAndroid, Pressable, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { ReadBox } from '@/components/read-box';
import { SetupScreen } from '@/components/setup-screen';
import { StepBadge } from '@/components/step-badge';
import { Text } from '@/components/text';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { accent } from '@/theme/tokens';

const senders = ['mtnmomo', 'telecelcash', 'atmoney', 'ecobank', 'gcb', 'stanbic', 'absa', 'fidelity', 'calbank'];

/** Asks for READ_SMS on Android; elsewhere (web preview) it just continues with the sample inbox. */
async function requestSms() {
  if (process.env.EXPO_OS !== 'android') return true;
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_SMS, {
    title: 'Read payment alerts',
    message: 'subtrack reads MoMo and bank alerts to find subscriptions.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

/** 07 SMS permission explainer. Allowed → next source or the scan; denied → 21. */
export default function Permission() {
  const allow = async () => {
    if (!(await requestSms())) return router.push('/onboarding/sms-denied');
    markConnected('sms');
    router.push(nextAfter('sms'));
  };

  return (
    <SetupScreen
      step={stepLabel('sms')}
      hero={<StepBadge ios="lock.shield" android="sms" fill={accent.sun} />}
      title={'Here’s exactly\nwhat we read.'}
      action="Allow SMS access"
      onAction={allow}
      secondary={
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.push(nextAfter('sms'))}>
          <Text variant="label" style={{ fontSize: 15 }}>
            Skip SMS
          </Text>
        </Pressable>
      }>
      <ReadBox read items={['Alerts from MoMo, Telecel Cash, AT Money', 'Payment alerts from your banks', 'Just the amount, shop and date']}>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', paddingTop: 2 }}>
          {senders.map((s) => (
            <BrandIcon key={s} slug={s} size={28} />
          ))}
        </View>
      </ReadBox>
    </SetupScreen>
  );
}

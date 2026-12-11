import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Linking, PermissionsAndroid, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { notificationsEnabled, openNotificationAccess } from '@/data/notification-feed';
import { finishOnboarding, isConnected, markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { haptic } from '@/lib/haptics';
import { AStep } from '@/screens/onboarding-step';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

type Way = { title: string; detail: string; ios: string; android: string; onPress: () => void };

/** One way in: a 44 tile, the title over one line, a chevron. The first one leads on `aVioletSoft`. */
function WayCard({ w, lead }: { w: Way; lead: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.press();
        w.onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={`${w.title}. ${w.detail}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 80, padding: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: lead ? c.aVioletSoft : c.aSurface, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 44, height: 44, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: lead ? c.aViolet : c.aRaised, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios={w.ios as never} android={w.android as never} size={22} color={lead ? c.aOnViolet : c.aText} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" color={c.aText} style={{ fontSize: 16, lineHeight: 22 }}>
          {w.title}
        </Text>
        <Text variant="caption" color={c.aText2}>
          {w.detail}
        </Text>
      </View>
      <Icon ios="chevron.right" android="chevron_right" size={18} color={c.aText3} />
    </Pressable>
  );
}

/** G05 SMS permission denied (O04b): the other ways in, or back to Android settings to allow texts. */
export default function SmsDenied() {
  // Back from Android settings with SMS allowed: carry on as if it had been granted here.
  useEffect(() => {
    if (process.env.EXPO_OS !== 'android') return;
    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return;
      // Back from Android Settings with texts allowed, or notification access on: carry on to the scan.
      if (await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS)) markConnected('sms');
      else if (!notificationsEnabled()) return;
      router.replace(nextAfter('sms'));
    });
    return () => sub.remove();
  }, []);

  const ways: Way[] = [
    ...(isConnected('gmail') ? [] : [{ title: 'Connect Gmail', detail: 'Receipts from Netflix, Apple, Spotify', ios: 'envelope', android: 'mail', onPress: () => router.push('/onboarding/gmail') }]),
    { title: 'Use app alerts instead', detail: 'Reads your bank and wallet notifications', ios: 'bell', android: 'notifications', onPress: () => openNotificationAccess() },
    { title: 'Try texts again', detail: 'Opens Android settings', ios: 'message', android: 'chat_bubble', onPress: () => Linking.openSettings() },
    {
      title: 'Add by hand',
      detail: 'Pick from popular services',
      ios: 'plus',
      android: 'add',
      onPress: () => {
        finishOnboarding();
        router.replace('/(tabs)');
      },
    },
  ];

  return (
    <AStep step={stepLabel('sms')} title="No texts, no problem." subtitle="Gmail and adding by hand still work." secondary={{ label: 'Skip for now', onPress: () => router.push(nextAfter('sms')) }}>
      {ways.map((w, i) => (
        <WayCard key={w.title} w={w} lead={i === 0} />
      ))}
    </AStep>
  );
}

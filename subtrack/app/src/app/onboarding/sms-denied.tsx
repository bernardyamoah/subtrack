import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Linking, PermissionsAndroid, Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Mascot } from '@/components/mascot';
import { OnboardingStep, QuietLink } from '@/components/onboarding';
import { Text } from '@/components/text';
import { notificationsEnabled, openNotificationAccess } from '@/data/notification-feed';
import { finishOnboarding, markConnected, nextAfter } from '@/data/onboarding';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

/** K13 SMS permission denied (O04b): the sad mascot, the other ways in, or a route to Android settings. */
export default function SmsDenied() {
  const { c } = useTheme();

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

  const options = [
    { title: 'Use app alerts instead', ios: 'bell', android: 'notifications', onPress: () => openNotificationAccess() },
    {
      title: 'Add them yourself',
      ios: 'pencil',
      android: 'edit',
      onPress: () => {
        finishOnboarding();
        router.replace('/(tabs)');
      },
    },
  ];

  return (
    <OnboardingStep
      title="No SMS access, no problem."
      hero={
        // The sad mascot stands where the stack was, so this screen has no ink card.
        <View style={{ alignItems: 'center' }}>
          <Mascot state="sad" size="xl" />
        </View>
      }
      secondary={<QuietLink role="link" label="Allow in Settings" onPress={() => Linking.openSettings()} />}>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>
        {options.map((o, i) => (
          <Pressable
            key={o.title}
            onPress={() => {
              haptic.press();
              o.onPress();
            }}
            accessibilityRole="button"
            accessibilityLabel={o.title}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 16, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline, backgroundColor: pressed ? c.fill : 'transparent' })}>
            <View style={{ width: 36, height: 36, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
              <Icon ios={o.ios as never} android={o.android as never} size={20} color={c.ink} />
            </View>
            <Text variant="body" style={{ flex: 1 }}>
              {o.title}
            </Text>
            <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />
          </Pressable>
        ))}
      </View>
    </OnboardingStep>
  );
}

import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Linking, PermissionsAndroid, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { notificationsEnabled, openNotificationAccess } from '@/data/notification-feed';
import { finishOnboarding, isConnected, markConnected, nextAfter } from '@/data/onboarding';
import { Pop } from '@/features/onboarding/motion';
import { OnbScreen } from '@/features/onboarding/screen';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

type Way = { label: string; ios: string; android: string; onPress: () => void };

/** One way in: a tile with its glyph on top and its label at the foot. The first one is ink. */
function WayTile({ w, lead, i }: { w: Way; lead: boolean; i: number }) {
  const { c } = useTheme();
  const ink = lead ? c.aOnInk : c.aText;
  return (
    <Pop delay={250 + i * 80} from={{ y: 24, scale: 0.96 }} style={{ flex: 1 }}>
      <Pressable
        onPress={() => {
          haptic.press();
          w.onPress();
        }}
        accessibilityRole="button"
        accessibilityLabel={w.label}
        style={({ pressed }) => ({ height: 110, padding: 16, justifyContent: 'space-between', borderRadius: 28, borderCurve: 'continuous', backgroundColor: lead ? c.aInk : c.aSurface, opacity: pressed ? 0.7 : 1 })}>
        <Icon ios={w.ios as never} android={w.android as never} size={24} color={ink} />
        <Text color={ink} style={{ fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 20 }} numberOfLines={1}>
          {w.label}
        </Text>
      </Pressable>
    </Pop>
  );
}

/** The muted texts bubble: shakes once on arrival. Reduced motion: still. */
function Muted() {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const x = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    const s = (to: number) => withTiming(to, { duration: 70 });
    x.set(withDelay(150, withSequence(s(-8), s(8), s(-6), s(6), s(-3), s(0))));
  }, [reduce, x]);
  const shake = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return (
    <Animated.View style={[{ width: 160, height: 120, borderRadius: 40, borderBottomLeftRadius: 8, borderCurve: 'continuous', backgroundColor: c.aFill, alignItems: 'center', justifyContent: 'center' }, shake]}>
      <Icon ios="exclamationmark.bubble" android="comments_disabled" size={44} color={c.aText3} />
    </Animated.View>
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
    ...(isConnected('gmail') ? [] : [{ label: 'Gmail', ios: 'envelope', android: 'mail', onPress: () => router.push('/onboarding/gmail') }]),
    { label: 'Alerts', ios: 'bell', android: 'notifications', onPress: () => openNotificationAccess() },
    {
      label: 'By hand',
      ios: 'plus',
      android: 'add',
      onPress: () => {
        finishOnboarding();
        router.replace('/(tabs)');
      },
    },
  ];

  return (
    <OnbScreen
      tone="wash"
      back
      stage={
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 36, paddingHorizontal: 24 }}>
          <Muted />
          <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
            {ways.map((w, i) => (
              <WayTile key={w.label} w={w} lead={i === 0} i={i} />
            ))}
          </View>
        </View>
      }
      title="No texts? Use these."
      primary={{ label: 'Continue', onPress: () => router.push(nextAfter('sms')) }}
      secondary={{ label: 'Try texts again', onPress: () => Linking.openSettings() }}
    />
  );
}

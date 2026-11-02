import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Linking, PermissionsAndroid, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChoiceRow } from '@/components/choice-row';
import { Icon } from '@/components/icon';
import { IconButton } from '@/components/icon-button';
import { StepBadge } from '@/components/step-badge';
import { Text } from '@/components/text';
import { showToast } from '@/components/toast';
import { finishOnboarding, markConnected, nextAfter } from '@/data/onboarding';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, border, space } from '@/theme/tokens';

/** 21 SMS permission denied: other ways in, or a route to Android settings. */
export default function SmsDenied() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  // Back from Android settings with SMS allowed: carry on as if it had been granted here.
  useEffect(() => {
    if (process.env.EXPO_OS !== 'android') return;
    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active' || !(await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS))) return;
      markConnected('sms');
      router.replace(nextAfter('sms'));
    });
    return () => sub.remove();
  }, []);

  const options = [
    {
      title: 'Read payment notifications',
      detail: 'Use app alerts instead',
      tag: 'Soon',
      ios: 'bell.badge',
      android: 'notifications_active',
      bg: accent.sun,
      onPress: () => showToast('Coming soon'),
    },
    {
      title: 'Add manually',
      detail: 'Type them in',
      ios: 'pencil.line',
      android: 'edit',
      bg: accent.bubble,
      onPress: () => {
        finishOnboarding();
        router.replace('/(tabs)');
      },
    },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: 120, gap: 16 }}>
        <View style={{ alignItems: 'flex-start' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack('/onboarding')} />
        </View>
        <StepBadge ios="message.badge" android="speaker_notes_off" fill={accent.tomato} color="#FFFFFF" />
        <Text variant="title" accessibilityRole="header">
          {'No SMS access —\nno problem.'}
        </Text>
        <View style={{ gap: 12 }}>
          {options.map((o) => (
            <ChoiceRow
              key={o.title}
              kind="action"
              selected={false}
              onPress={o.onPress}
              title={o.title}
              detail={o.detail}
              tag={o.tag}
              lead={
                <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: o.bg, borderWidth: border.width, borderColor: accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }}>
                  <Icon ios={o.ios as never} android={o.android as never} color={accent.onAccent} />
                </View>
              }
            />
          ))}
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 28, alignItems: 'center' }}>
        <Pressable accessibilityRole="link" hitSlop={10} onPress={() => Linking.openSettings()}>
          <Text variant="label" style={{ fontSize: 15, textDecorationLine: 'underline' }}>
            Allow it in Settings
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

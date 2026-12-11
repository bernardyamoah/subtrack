import { router } from 'expo-router';
import { PermissionsAndroid, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { markConnected, nextAfter, stepLabel } from '@/data/onboarding';
import { format } from '@/domain/currency';
import { easeOut, overshoot, span, useLoop } from '@/features/onboarding/timing';
import { OnbScreen } from '@/features/onboarding/screen';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

/** Asks for READ_SMS on Android; elsewhere (web preview) it just continues with the sample inbox. */
async function requestSms() {
  if (process.env.EXPO_OS !== 'android') return true;
  // Reading the inbox (READ_SMS) and hearing a text as it arrives (RECEIVE_SMS) are two permissions:
  // without the second, nothing is read until the app is opened again. One "Allow" covers both.
  const result = await PermissionsAndroid.requestMultiple([PermissionsAndroid.PERMISSIONS.READ_SMS, PermissionsAndroid.PERMISSIONS.RECEIVE_SMS]);
  return result[PermissionsAndroid.PERMISSIONS.READ_SMS] === PermissionsAndroid.RESULTS.GRANTED;
}

/** A bank text on the band: logo, sender, the text. */
function Bubble({ brand, from, text }: { brand: string; from: string; text: string }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.aBandFill, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <BrandIcon slug={brand} label={from} size={22} outline="transparent" />
        <Text variant="body" color={c.aBandText} numberOfLines={1}>
          {from}
        </Text>
      </View>
      <Text variant="bodyRegular" color={c.aBandText2} style={{ fontSize: 14, lineHeight: 20 }} numberOfLines={2}>
        {text}
      </Text>
    </View>
  );
}

/**
 * Two bank texts slide down 300 ms apart; the second shrinks into the plan found in it, which rises on a spring.
 * Every 4 s. Reduced motion: the last frame, still.
 */
function TextsStage() {
  const { c } = useTheme();
  const t = useLoop(4000, 0.8);
  const fade = (v: number) => {
    'worklet';
    return 1 - span(v, 0.9, 0.98);
  };
  const first = useAnimatedStyle(() => {
    const p = easeOut(span(t.get(), 0, 0.1));
    return { opacity: 0.7 * p * fade(t.get()), transform: [{ translateY: -30 * (1 - p) }, { rotate: '-2deg' }] };
  });
  const second = useAnimatedStyle(() => {
    const p = easeOut(span(t.get(), 0.075, 0.175));
    const s = easeOut(span(t.get(), 0.35, 0.47));
    return { opacity: p * (1 - 0.45 * s) * fade(t.get()), transform: [{ translateY: -30 * (1 - p) + 6 * s }, { scale: 1 - 0.06 * s }] };
  });
  const arrow = useAnimatedStyle(() => ({ opacity: span(t.get(), 0.36, 0.44) * fade(t.get()) }));
  const card = useAnimatedStyle(() => {
    const p = overshoot(span(t.get(), 0.4, 0.56));
    return { opacity: span(t.get(), 0.4, 0.48) * fade(t.get()), transform: [{ translateY: 28 * (1 - p) }, { scale: 0.94 + 0.06 * p }] };
  });
  return (
    <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 14 }}>
      <Animated.View style={[{ marginRight: 72 }, first]}>
        <Bubble brand="mtnmomo" from="MTN MoMo" text="Payment made for GHS 289.00 to ANTHROPIC." />
      </Animated.View>
      <Animated.View style={[{ marginLeft: 36, marginTop: -26 }, second]}>
        <Bubble brand="gcb" from="GCB Bank" text="Your card was debited GHS 140.00 at NETFLIX.COM" />
      </Animated.View>
      <Animated.View style={[{ alignItems: 'center' }, arrow]}>
        <Icon ios="arrow.down" android="arrow_downward" size={20} color={c.aViolet} />
      </Animated.View>
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 8, backgroundColor: c.aRaised, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14 }, card]}>
        <BrandIcon slug="netflix" label="Netflix" size={40} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" color={c.aText} style={{ fontSize: 17, lineHeight: 22 }} numberOfLines={1}>
            Netflix
          </Text>
          <Text variant="caption" color={c.aText2} numberOfLines={1}>
            Monthly · 6 Jan
          </Text>
        </View>
        <Text variant="body" color={c.aText} style={{ fontSize: 17, lineHeight: 22 }}>
          {/* The sample texts are in cedis whatever the home currency: they are Ghanaian texts. */}
          {format(140, 'GHS')}
        </Text>
      </Animated.View>
    </View>
  );
}

const STAGE_LABEL = 'Two bank texts. Found in them: Netflix, monthly.';

/** O04 on the phone: Android asks for SMS access; an iPhone can't give it, so it sets up a Shortcut instead (I02). */
export default function Permission() {
  return process.env.EXPO_OS === 'ios' ? <ShortcutIntro /> : <SmsPermission />;
}

/** I02 Texts (iOS): the Shortcut sends payment texts over. Set up → the I03 pager. */
function ShortcutIntro() {
  return (
    <OnbScreen
      tone="band"
      back
      step={stepLabel('sms')}
      stage={<TextsStage />}
      stageLabel={STAGE_LABEL}
      title="Send payment texts by Shortcut."
      primary={{ label: 'Set up Shortcut', onPress: () => router.push('/onboarding/shortcut') }}
      secondary={{ label: 'Not now', onPress: () => router.push(nextAfter('sms')) }}
    />
  );
}

/** G04 SMS permission (O04). Allowed: next source or the scan; denied: sms-denied. */
function SmsPermission() {
  const allow = async () => {
    if (!(await requestSms())) return router.push('/onboarding/sms-denied');
    markConnected('sms');
    router.push(nextAfter('sms'));
  };

  return (
    <OnbScreen
      tone="band"
      back
      step={stepLabel('sms')}
      stage={<TextsStage />}
      stageLabel={STAGE_LABEL}
      title="We read payment texts. Nothing else."
      primary={{ label: 'Allow texts', onPress: allow }}
      secondary={{ label: 'Not now', onPress: () => router.push(nextAfter('sms')) }}
    />
  );
}

import { router } from 'expo-router';
import { TextInput, View } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { nextAfter, stepLabel } from '@/data/onboarding';
import { updateSettings } from '@/data/settings';
import { overshoot, span, useLoop } from '@/features/onboarding/timing';
import { OnbScreen } from '@/features/onboarding/screen';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

const AnimatedText = Animated.createAnimatedComponent(TextInput);

const RAW = 'KFC OSU 0244581 POS';
const GLYPHS = 'ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
const mono = { fontFamily: fonts.monoRegular, fontSize: 15, lineHeight: 20, letterSpacing: 0.5 } as const;

/**
 * The raw shop line scrambles and settles (600 ms, left to right), the spark pulses, and the tidy card drops in;
 * every 3.5 s. Phones scramble on the UI thread through a read-only field; the web shows the line still.
 * Reduced motion: the last frame, still.
 */
function AiStage() {
  const { c } = useTheme();
  const t = useLoop(3500, 0.7);
  const raw = useAnimatedProps(() => {
    const p = span(t.get(), 0.02, 0.19);
    let s = '';
    for (let i = 0; i < RAW.length; i++) s += RAW[i] === ' ' || i / RAW.length < p ? RAW[i] : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
    return { text: s, defaultValue: s } as never;
  });
  const spark = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.15 * Math.sin(Math.PI * span(t.get(), 0.2, 0.36)) }] }));
  const card = useAnimatedStyle(() => {
    const p = overshoot(span(t.get(), 0.32, 0.48));
    return { opacity: span(t.get(), 0.32, 0.4) * (1 - span(t.get(), 0.88, 0.97)), transform: [{ translateY: -18 * (1 - p) }] };
  });
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 26, paddingHorizontal: 48 }}>
      <View style={{ alignSelf: 'stretch', height: 60, borderRadius: 30, backgroundColor: c.aFill, justifyContent: 'center', paddingHorizontal: 14 }}>
        {process.env.EXPO_OS === 'web' ? (
          <Text color={c.aText2} style={mono} numberOfLines={1}>
            {RAW}
          </Text>
        ) : (
          <AnimatedText editable={false} caretHidden pointerEvents="none" defaultValue={RAW} animatedProps={raw} underlineColorAndroid="transparent" style={[mono, { color: c.aText2, padding: 0, margin: 0, includeFontPadding: false }]} />
        )}
      </View>
      <Animated.View style={[{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.aViolet, alignItems: 'center', justifyContent: 'center' }, spark]}>
        <Icon ios="sparkles" android="auto_awesome" size={26} color={c.aOnViolet} />
      </Animated.View>
      <Animated.View style={[{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: c.aRaised, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14 }, card]}>
        <View style={{ width: 44, height: 44, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.aVioletSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios="fork.knife" android="restaurant" size={22} color={c.aVioletText} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" color={c.aText} style={{ fontSize: 17, lineHeight: 22 }} numberOfLines={1}>
            KFC Osu
          </Text>
          <Text variant="caption" color={c.aVioletText} numberOfLines={1}>
            Eating out
          </Text>
        </View>
      </Animated.View>
    </View>
  );
}

/**
 * G08 Use AI (O06): the last setup step, so the first scan can sort payments and check what it finds. AI runs on
 * our relay (data/ai-sort.ts).
 */
export default function UseAi() {
  const choose = (on: boolean) => {
    updateSettings({ aiSortOk: on });
    router.push(nextAfter('ai'));
  };

  return (
    <OnbScreen
      tone="wash"
      back
      step={stepLabel('ai')}
      stage={<AiStage />}
      stageLabel="KFC OSU 0244581 POS becomes KFC Osu, Eating out"
      title="Tidy names with AI"
      primary={{ label: 'Use AI', onPress: () => choose(true) }}
      secondary={{ label: 'Skip', onPress: () => choose(false) }}
    />
  );
}

import { router } from 'expo-router';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { nextAfter, stepLabel } from '@/data/onboarding';
import { updateSettings } from '@/data/settings';
import { AStep } from '@/screens/onboarding-step';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

const sent = ['Shop names and email subjects', 'How often you pay, roughly', 'Notes you type when paying'];
const neverSent = ['Your texts or emails', 'Balances and account numbers', 'Your name or phone number'];

/** On the band: a raw shop line, and what AI makes of it. */
function Before() {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }} accessible accessibilityLabel="KFC OSU 0244 becomes KFC Osu, Eating out">
      <View style={{ flex: 1, minHeight: 56, justifyContent: 'center', backgroundColor: c.aBandFill, borderRadius: radius.lg, borderCurve: 'continuous', paddingHorizontal: 12 }}>
        <Text variant="caption" color={c.aBandText2} numberOfLines={1}>
          KFC OSU 0244581…
        </Text>
      </View>
      <Icon ios="arrow.right" android="arrow_forward" size={16} color={c.aViolet} />
      <View style={{ flex: 1, minHeight: 56, justifyContent: 'center', backgroundColor: c.aRaised, borderRadius: radius.lg, borderCurve: 'continuous', paddingHorizontal: 12, gap: 2 }}>
        <Text variant="body" color={c.aText} numberOfLines={1}>
          KFC Osu
        </Text>
        <Text variant="caption" color={c.aVioletText} numberOfLines={1}>
          Eating out
        </Text>
      </View>
    </View>
  );
}

/** A tile: its glyph, its label, then the three lines it covers. */
function Tile({ ios, android, label, lines }: { ios: 'arrow.up.right' | 'lock'; android: 'north_east' | 'lock'; label: string; lines: string[] }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${lines.join(', ')}`} style={{ flex: 1, backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', padding: 16, gap: 10 }}>
      <Icon ios={ios} android={android} size={22} color={c.aText} />
      <Text variant="caption" color={c.aText2}>
        {label}
      </Text>
      {lines.map((l) => (
        <Text key={l} variant="body" color={c.aText} style={{ fontSize: 14, lineHeight: 19 }}>
          {l}
        </Text>
      ))}
    </View>
  );
}

/**
 * G08 Use AI (O06): the last setup step, so the first scan can sort payments and check what it finds. What goes
 * out and what never does, side by side. The design's "on-phone model, 380 MB" isn't how it works: AI runs on our
 * relay (data/ai-sort.ts), so the copy says what is sent.
 */
export default function UseAi() {
  const choose = (on: boolean) => {
    updateSettings({ aiSortOk: on });
    router.push(nextAfter('ai'));
  };

  return (
    <AStep
      step={stepLabel('ai')}
      title="Sort payments for you?"
      subtitle="AI names the shop and picks a category."
      band={<Before />}
      primary={{ label: 'Use AI', onPress: () => choose(true) }}
      secondary={{ label: 'I’ll sort myself', onPress: () => choose(false) }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Tile ios="arrow.up.right" android="north_east" label="We send" lines={sent} />
        <Tile ios="lock" android="lock" label="Never sent" lines={neverSent} />
      </View>
    </AStep>
  );
}

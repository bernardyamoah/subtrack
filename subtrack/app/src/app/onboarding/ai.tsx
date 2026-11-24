import { router } from 'expo-router';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { CardStack, OnboardingStep, QuietLink, useStackColors } from '@/components/onboarding';
import { Text } from '@/components/text';
import { nextAfter, stepLabel } from '@/data/onboarding';
import { updateSettings } from '@/data/settings';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

const sent = ['Shop names and email subjects', 'How often you pay, roughly', 'Notes you type when paying'];
const neverSent = ['Your texts or emails', 'Balances and account numbers', 'Your name or phone number'];

/**
 * K16 Use AI (O06): the last setup step, so the first scan can sort payments and check what it finds. "Never
 * sent" is the grey card behind; "We send" is the ink card in front.
 */
export default function UseAi() {
  const { c } = useTheme();
  const colors = useStackColors();
  const choose = (on: boolean) => {
    updateSettings({ aiSortOk: on });
    router.push(nextAfter('ai'));
  };
  const fg = colors.near.fg;

  return (
    <OnboardingStep
      step={stepLabel('ai')}
      title="Let AI sort your payments?"
      action="Use AI"
      onAction={() => choose(true)}
      secondary={<QuietLink label="Not now" onPress={() => choose(false)} />}
      hero={
        <CardStack
          back={[
            { tone: 'far', inset: 50, radius: 18 },
            {
              tone: 'near',
              inset: 20,
              radius: 22,
              content: (
                <View style={{ paddingTop: 16, paddingHorizontal: 16, paddingBottom: 16, gap: 10 }} accessible accessibilityLabel={`Never sent: ${neverSent.join(', ')}`}>
                  <Text variant="body" color={fg} style={{ fontFamily: fonts.bodySemi }}>
                    Never sent
                  </Text>
                  {neverSent.map((s) => (
                    <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <Icon ios="xmark" android="close" size={16} color={fg} />
                      <Text variant="body" color={fg} style={{ flex: 1 }}>
                        {s}
                      </Text>
                    </View>
                  ))}
                </View>
              ),
            },
          ]}
          front={
            <View style={{ gap: 12 }} accessible accessibilityLabel={`We send: ${sent.join(', ')}`}>
              <Text variant="caption" color={c.heroSoft}>
                We send
              </Text>
              {sent.map((s) => (
                <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Icon ios="arrow.up.right" android="north_east" size={16} color={c.heroSoft} />
                  <Text variant="body" color={c.heroInk} style={{ flex: 1 }}>
                    {s}
                  </Text>
                </View>
              ))}
            </View>
          }
        />
      }
    />
  );
}

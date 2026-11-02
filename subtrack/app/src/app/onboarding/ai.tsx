import { router } from 'expo-router';
import { Pressable } from 'react-native';

import { ReadBox } from '@/components/read-box';
import { SetupScreen } from '@/components/setup-screen';
import { StepBadge } from '@/components/step-badge';
import { Text } from '@/components/text';
import { nextAfter, stepLabel } from '@/data/onboarding';
import { updateSettings } from '@/data/settings';
import { accent } from '@/theme/tokens';

/** 07i Use AI: the last setup step, so the first scan can sort payments and check what it finds. */
export default function UseAi() {
  const choose = (on: boolean) => {
    updateSettings({ aiSortOk: on });
    router.push(nextAfter('ai'));
  };

  return (
    <SetupScreen
      step={stepLabel('ai')}
      hero={<StepBadge ios="sparkles" android="auto_awesome" fill={accent.grape} />}
      title={'Let AI sort\nyour payments?'}
      action="Use AI"
      onAction={() => choose(true)}
      secondary={
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => choose(false)}>
          <Text variant="label" style={{ fontSize: 15 }}>
            Not now
          </Text>
        </Pressable>
      }>
      <ReadBox read title="We send" items={['Shop names and email subjects', 'How often you pay, roughly', 'Notes you type when paying']} />
    </SetupScreen>
  );
}

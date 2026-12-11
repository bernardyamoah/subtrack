import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { Mascot, type MascotState } from '@/components/mascot';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { fonts, motion } from '@/theme/tokens';

/**
 * One empty state for every screen that has nothing to show yet (DESIGN.md › EmptyState): the mascot at
 * xl (220) and a `heading`, centred in the space the screen leaves, with one primary button at the bottom
 * like every other screen's main action. A second way forward is a quiet text link under it, not a second
 * big button. No explanation lines. It fills what's left of the page (the page's scroll content grows to
 * the screen), so every tab's empty state puts the mascot, title and button in the same place. The page
 * fades in once (200 ms); the mascot plays its own entrance.
 */
export function EmptyState({
  state = 'wave',
  title,
  action,
  secondary,
}: {
  state?: MascotState;
  title: string;
  action?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
}) {
  return (
    <Animated.View entering={FadeIn.duration(motion.base)} style={{ flex: 1, minHeight: 440 }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20, paddingVertical: 24 }}>
        <Mascot state={state} size="xl" />
        <Text variant="heading" accessibilityRole="header" style={{ textAlign: 'center' }}>
          {title}
        </Text>
      </View>
      {(action || secondary) && (
        <View style={{ gap: 4 }}>
          {action && <Button label={action.label} onPress={action.onPress} />}
          {secondary && (
            <PressCard accessibilityLabel={secondary.label} onPress={secondary.onPress} fill="transparent" style={{ height: 52, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="body" style={{ fontFamily: fonts.body }}>
                {secondary.label}
              </Text>
            </PressCard>
          )}
        </View>
      )}
    </Animated.View>
  );
}

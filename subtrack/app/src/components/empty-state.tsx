import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Button } from '@/components/button';
import { Mascot, type MascotState } from '@/components/mascot';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { motion } from '@/theme/tokens';

// A few ₵ and ✱ marks around the coin, for the first empty screen you meet (Home).
const marks = [
  { t: '₵', l: 18, top: 28, r: -12 },
  { t: '✱', l: 216, top: 10, r: 0 },
  { t: '₵', l: 228, top: 120, r: 14 },
  { t: '✱', l: 40, top: 140, r: 0 },
];

/**
 * One empty state for every screen that has nothing to show yet: the coin in the pose that
 * fits, a short title, one line saying why, and at most two ways forward. Centred, no card.
 * Every tab uses this one, so switching between empty tabs keeps the coin, title and buttons
 * in the same place and size (no jump). It fades in once when it first appears (200ms);
 * tabs stay mounted, so switching back to it doesn't replay that.
 */
export function EmptyState({
  state = 'wave',
  title,
  body,
  action,
  secondary,
  decorated,
}: {
  state?: MascotState;
  title: string;
  body?: string;
  action?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void };
  decorated?: boolean;
}) {
  return (
    <Animated.View entering={FadeIn.duration(motion.base)} style={{ alignItems: 'center', gap: 6, paddingVertical: 32 }}>
      <View style={{ width: 260, height: 160, alignItems: 'center', justifyContent: 'center' }}>
        {decorated &&
          marks.map((m, k) => (
            <Text key={k} variant="heading" soft style={{ position: 'absolute', left: m.l, top: m.top, fontSize: 26, transform: [{ rotate: `${m.r}deg` }] }}>
              {m.t}
            </Text>
          ))}
        <Mascot state={state} size="lg" />
      </View>
      <Text variant="heading" accessibilityRole="header" style={{ textAlign: 'center', marginTop: 6 }}>
        {title}
      </Text>
      {body ? (
        <Text variant="body" soft style={{ textAlign: 'center', maxWidth: 300 }}>
          {body}
        </Text>
      ) : null}
      {(action || secondary) && (
        <View style={{ alignSelf: 'stretch', paddingTop: 14, gap: 12 }}>
          {action && <Button label={action.label} onPress={action.onPress} />}
          {secondary && (
            <PressCard onPress={secondary.onPress} accessibilityLabel={secondary.label} shadow="transparent" style={{ height: 58, borderRadius: 999, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="name" style={{ fontSize: 18 }}>
                {secondary.label}
              </Text>
            </PressCard>
          )}
        </View>
      )}
    </Animated.View>
  );
}

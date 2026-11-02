import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/text';
import { accent, border, motion } from '@/theme/tokens';

const HOLD_MS = 2000;
const out = Easing.bezier(...motion.easing.out);

/**
 * Hold to confirm a destructive action: a fill sweeps across while held (2s, linear)
 * and snaps back (200ms) if released early.
 */
export function HoldButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const progress = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [done, setDone] = useState(false);

  const finish = () => {
    setDone(true);
    if (process.env.EXPO_OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    onConfirm();
  };

  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: progress.value }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Press and hold for two seconds"
      onPressIn={() => {
        setDone(false);
        progress.set(withTiming(1, { duration: HOLD_MS, easing: Easing.linear }));
        timer.current = setTimeout(finish, HOLD_MS);
      }}
      onPressOut={() => {
        if (timer.current) clearTimeout(timer.current);
        if (progress.get() < 1) {
          cancelAnimation(progress);
          progress.set(withTiming(0, { duration: motion.base, easing: out }));
        }
      }}
      style={{ height: 54, borderRadius: 999, borderWidth: border.width, borderColor: accent.tomato, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' }}>
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, right: 0, backgroundColor: accent.tomato, transformOrigin: 'left' }, fill]} />
      <View>
        <Text variant="name" color={done ? '#FFFFFF' : accent.tomato}>
          {done ? 'Wiped' : label}
        </Text>
      </View>
    </Pressable>
  );
}

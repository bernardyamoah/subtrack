import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { fonts, motion, radius } from '@/theme/tokens';

const HOLD_MS = 2000;
const out = Easing.bezier(...motion.easing.out);

/**
 * Hold to confirm a destructive action (Emil's clip-path hold). The button is the `danger` button: `surface`,
 * hairline, `danger` label. A `danger` copy of it with a `canvas` label sits on top, clipped from the right;
 * holding reveals it left to right over 2 s, linear, and letting go early snaps it back in 200 ms ease-out.
 * RN has no clip-path, so the clip is two opposite translates: the window slides in from the left while the
 * copy inside it slides the other way, so the copy's label never moves. Press scale 0.97; reduced motion
 * keeps the fill (it is the state) and drops the scale.
 */
export function HoldButton({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const progress = useSharedValue(0);
  const pressed = useSharedValue(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [done, setDone] = useState(false);
  const [w, setW] = useState(0);

  const finish = () => {
    setDone(true);
    if (process.env.EXPO_OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    onConfirm();
  };

  const press = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : 1 - pressed.get() * (1 - motion.pressScale) }] }));
  const window = useAnimatedStyle(() => ({ transform: [{ translateX: -(1 - progress.get()) * w }] }));
  const copy = useAnimatedStyle(() => ({ transform: [{ translateX: (1 - progress.get()) * w }] }));

  const text = (color: string, shown: string) => (
    <Text variant="body" color={color} style={{ fontFamily: fonts.bodySemi }} numberOfLines={1}>
      {shown}
    </Text>
  );
  const frame = { height: 52, alignItems: 'center' as const, justifyContent: 'center' as const, paddingHorizontal: 20 };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Press and hold for two seconds"
      onPressIn={() => {
        setDone(false);
        pressed.set(withTiming(1, { duration: motion.press, easing: out }));
        progress.set(withTiming(1, { duration: HOLD_MS, easing: Easing.linear }));
        timer.current = setTimeout(finish, HOLD_MS);
      }}
      onPressOut={() => {
        pressed.set(withTiming(0, { duration: motion.release, easing: out }));
        if (timer.current) clearTimeout(timer.current);
        if (progress.get() < 1) {
          cancelAnimation(progress);
          progress.set(withTiming(0, { duration: motion.base, easing: out }));
        }
      }}>
      <Animated.View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: c.surface, borderWidth: 1, borderColor: c.hairline }, press]}>
        <View style={frame}>{text(c.danger, label)}</View>
        {w > 0 && (
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, bottom: 0, left: 0, width: w, overflow: 'hidden' }, window]}>
            <Animated.View style={[frame, { width: w, backgroundColor: c.danger }, copy]}>{text(c.canvas, done ? 'Wiped' : label)}</Animated.View>
          </Animated.View>
        )}
      </Animated.View>
    </Pressable>
  );
}

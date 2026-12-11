import * as Haptics from 'expo-haptics';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { Icon } from '@/components/icon';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { useTheme } from '@/theme/theme';
import { motion } from '@/theme/tokens';

const HOLD_MS = 2000;
const SIZE = 120;
const STROKE = 8;
const R = (SIZE - STROKE) / 2;
const LEN = 2 * Math.PI * R;
const CORE = 88;
const out = Easing.bezier(...motion.easing.out);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Hold to confirm, round (Aave): an `aDangerSoft` ring that fills `aDanger` clockwise over 2 s, linear, round an
 * 88 px `aDanger` core with a trash glyph. Letting go early runs it back in 200 ms ease-out. HoldButton's timing,
 * haptic and cancel, run as a long press on the UI thread. Reduced motion keeps the fill (it is the state) and drops
 * the press scale. A screen reader can't hold, so its activate calls `onAsk` (a confirm dialog) instead.
 */
export function HoldRing({ label, onConfirm, onAsk }: { label: string; onConfirm: () => void; onAsk: () => void }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const progress = useSharedValue(0);
  const pressed = useSharedValue(0);

  const finish = () => {
    if (process.env.EXPO_OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    onConfirm();
  };

  const ring = useAnimatedProps(() => ({ strokeDashoffset: LEN * (1 - progress.get()) }));
  const press = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : 1 - pressed.get() * (1 - motion.pressScale) }] }));

  // Held the full 2 s: done. Let go (or slid off) before that: the ring runs back.
  const hold = Gesture.LongPress()
    .runOnJS(GESTURE_JS)
    .minDuration(HOLD_MS)
    .maxDistance(40)
    .onBegin(() => {
      'worklet';
      pressed.set(withTiming(1, { duration: motion.press, easing: out }));
      progress.set(withTiming(1, { duration: HOLD_MS, easing: Easing.linear }));
    })
    .onStart(() => {
      'worklet';
      toJS(finish);
    })
    .onFinalize((_e, success) => {
      'worklet';
      pressed.set(withTiming(0, { duration: motion.release, easing: out }));
      if (success) return;
      cancelAnimation(progress);
      progress.set(withTiming(0, { duration: motion.base, easing: out }));
    });

  return (
    <GestureDetector gesture={hold}>
      <Animated.View
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityActions={[{ name: 'activate', label }]}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && onAsk()}
        style={[{ width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' }, press]}>
        <Svg width={SIZE} height={SIZE} style={{ position: 'absolute' }}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={c.aDangerSoft} strokeWidth={STROKE} fill="none" />
          <AnimatedCircle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke={c.aDanger} strokeWidth={STROKE} fill="none" strokeDasharray={[LEN, LEN]} strokeLinecap="round" transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} animatedProps={ring} />
        </Svg>
        <View style={{ width: CORE, height: CORE, borderRadius: CORE / 2, backgroundColor: c.aDanger, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios="trash" android="delete" size={30} color="#FFFFFF" />
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

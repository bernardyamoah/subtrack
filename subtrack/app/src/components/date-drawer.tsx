import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { Sheet, useSheet } from '@/components/sheet';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { accent, border, motion } from '@/theme/tokens';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';

const out = Easing.bezier(...motion.easing.out);

const WEEK = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/** Month grid: Monday-first, today ringed, the chosen day in sun, earlier days off. Swipe or use the arrows to change month; picking closes the drawer. */
function Month({ value, min, max, onPick }: { value: string; min: string; max?: string; onPick: (iso: string) => void }) {
  const { c } = useTheme();
  const { close } = useSheet();
  const v = new Date(value + 'T00:00:00Z');
  const [cursor, setCursor] = useState({ y: v.getUTCFullYear(), m: v.getUTCMonth() });
  const first = new Date(Date.UTC(cursor.y, cursor.m, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(cursor.y, cursor.m + 1, 0)).getUTCDate();
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const title = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  // No browsing into months that are entirely in the past.
  const canBack = iso(cursor.y, cursor.m, 1) > min.slice(0, 7) + '-01';
  // With a latest day (a payment date), no browsing into months entirely after it.
  const canForward = !max || iso(cursor.y, cursor.m, 1) < max.slice(0, 7) + '-01';
  const reduce = useReducedMotion();
  const [w, setW] = useState(320);
  const x = useSharedValue(0);
  // A swipe that starts on a day must not also count as tapping that day (which would pick it and close).
  const swiping = useSharedValue(false);
  const fade = useSharedValue(1);

  // Month change: the old grid slides out the way you swiped, the new one comes in from the other side.
  const step = (n: number) => {
    if ((n < 0 && !canBack) || (n > 0 && !canForward)) return;
    haptic.select();
    const swap = () => setCursor(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));
    if (reduce) {
      fade.set(withTiming(0, { duration: 90 }, () => {}));
      setTimeout(() => {
        swap();
        fade.set(withTiming(1, { duration: motion.fast }));
      }, 90);
      return;
    }
    x.set(withTiming(-n * w, { duration: 160, easing: out }));
    setTimeout(() => {
      swap();
      x.set(n * w * 0.6);
      x.set(withTiming(0, { duration: motion.base, easing: out }));
    }, 160);
  };

  // Swipe left for the next month, right for the previous; past months resist (rubber band).
  const settle = () =>
    setTimeout(() => {
      swiping.set(false);
    }, 250);
  const swipe = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .activeOffsetX([-10, 10])
    .failOffsetY([-14, 14])
    .onStart(() => {
      'worklet';
      swiping.set(true);
    })
    .onFinalize(() => {
      'worklet';
      toJS(settle);
    })
    .onUpdate((e) => {
      'worklet';
      const t = e.translationX;
      x.set(t > 0 && !canBack ? Math.sqrt(t) * 4 : t < 0 && !canForward ? -Math.sqrt(-t) * 4 : t);
    })
    .onEnd((e) => {
      'worklet';
      const n = e.translationX < -w / 3 || e.velocityX < -500 ? 1 : e.translationX > w / 3 || e.velocityX > 500 ? -1 : 0;
      if (n === 0 || (n < 0 && !canBack) || (n > 0 && !canForward)) x.set(withSpring(0, { duration: 300, dampingRatio: 0.85, velocity: e.velocityX }));
      else toJS(step, n);
    });
  const grid = useAnimatedStyle(() => ({ opacity: fade.get() * (1 - Math.min(0.5, Math.abs(x.get()) / (w * 2))), transform: [{ translateX: x.get() }] }));

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Previous month" disabled={!canBack} hitSlop={8} onPress={() => step(-1)} style={{ padding: 8, opacity: canBack ? 1 : 0.3 }}>
          <Icon ios="chevron.left" android="chevron_left" size={20} color={c.ink} />
        </Pressable>
        <Text variant="name" accessibilityRole="header" accessibilityLiveRegion="polite">
          {title}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Next month" disabled={!canForward} hitSlop={8} onPress={() => step(1)} style={{ padding: 8, opacity: canForward ? 1 : 0.3 }}>
          <Icon ios="chevron.right" android="chevron_right" size={20} color={c.ink} />
        </Pressable>
      </View>
      <GestureDetector gesture={swipe}>
        <Animated.View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ gap: 12 }, grid]}>
          <View style={{ flexDirection: 'row' }}>
            {WEEK.map((d, i) => (
              <Text key={i} variant="label" soft style={{ flex: 1, textAlign: 'center', fontSize: 12 }}>
                {d}
              </Text>
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 }}>
            {cells.map((d, i) => {
              if (d === null) return <View key={`b${i}`} style={{ width: `${100 / 7}%`, height: 44 }} />;
              const day = iso(cursor.y, cursor.m, d);
              const on = day === value;
              const today = day === (max ?? min);
              const off = day < min || (!!max && day > max);
              return (
                <View key={day} style={{ width: `${100 / 7}%`, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                  <Pressable
                    disabled={off}
                    onPress={() => {
                      if (swiping.get()) return;
                      haptic.select();
                      onPick(day);
                      close();
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on, disabled: off }}
                    accessibilityLabel={new Date(day + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })}
                    style={({ pressed }) => ({
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: on ? accent.sun : pressed ? c.paper2 : 'transparent',
                      borderWidth: on || today ? border.width : 0,
                      borderColor: on ? accent.lineOnAccent : c.line,
                      opacity: off ? 0.3 : 1,
                    })}>
                    <Text variant="label" color={on ? accent.onAccent : c.ink} style={{ fontSize: 15, fontVariant: ['tabular-nums'] }}>
                      {d}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/** "Next charge" calendar in a bottom drawer over the form. With `max` (today), it picks a past day instead. */
export function DateDrawer({ open, value, min, max, onPick, onClose, title = 'Next charge' }: { open: boolean; value: string; min: string; max?: string; onPick: (iso: string) => void; onClose: () => void; title?: string }) {
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      {open && (
        <Sheet title={title} onDismiss={onClose}>
          <Month value={value} min={min} max={max} onPick={onPick} />
        </Sheet>
      )}
    </Modal>
  );
}

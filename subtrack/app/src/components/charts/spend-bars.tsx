import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { cedi } from '@/domain/money';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts, motion } from '@/theme/tokens';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';

type Point = { label: string; value: number };
const out = Easing.bezier(...motion.easing.out);
const inOut = Easing.bezier(...motion.easing.inOut);
const GAP = 10;
const TIP = 26; // room above the tallest bar for the amount label

/** One bar (an absolute fill in a fixed slot): its height eases to the new value (data changes morph, they don't jump) and its colour fades on selection. */
function Bar({ value, max, height, width, on, index, ink }: { value: number; max: number; height: number; width: number; on: boolean; index: number; ink: string }) {
  const { c } = useTheme();
  const violet = c.aViolet;
  const reduce = useReducedMotion();
  const h = useSharedValue(reduce ? (value / max) * height : 0);
  const sel = useDerivedValue(() => withTiming(on ? 1 : 0, { duration: motion.fast, easing: out }), [on]);

  useEffect(() => {
    const target = (value / max) * height;
    // First appearance grows in, 40ms apart left to right; later changes morph together.
    h.set(reduce ? target : withDelay(h.get() === 0 ? index * 40 : 0, withTiming(target, { duration: motion.surface, easing: out })));
  }, [value, max, height, index, reduce, h]);

  const style = useAnimatedStyle(() => ({
    height: h.get(),
    backgroundColor: interpolateColor(sel.get(), [0, 1], [`${ink}73`, violet]),
  }));
  // A fixed slot with an absolute, childless fill: animating its height doesn't re-lay-out anything else.
  return (
    <View style={{ width, height }}>
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, borderRadius: 6, borderCurve: 'continuous' }, style]} />
    </View>
  );
}

/**
 * Spend bars on the web (phones use spend-bars.native.tsx, Victory on Skia). Single hue (DESIGN.md › Charts): bars are `ink` at 45%, the selected one (the latest by
 * default) `aViolet`. `ink` (6-digit hex) defaults to `aText`.
 * Tap a bar, or drag across the chart to scrub; the amount label glides to the selected bar (200 ms
 * ease-in-out) and a selection tick marks each change. Values morph when the data changes (Week / Month /
 * Year). The dotted line is the average. Reduced motion keeps the colour fades and drops the movement.
 */
export function SpendBars({ data, height = 120, ink: given }: { data: Point[]; height?: number; ink?: string }) {
  // cedi() reads the hide-amounts flag at call time; the hook re-renders on the eye flip and no memo keeps the old figures.
  'use no memo';
  useAmountsHidden();
  const { c } = useTheme();
  const ink = given ?? c.aText;
  const reduce = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState(data.length - 1);
  const sel = Math.min(picked, data.length - 1);
  const max = Math.max(...data.map((d) => d.value), 1);
  const avg = data.reduce((n, d) => n + d.value, 0) / data.length;
  const barW = width ? (width - GAP * (data.length - 1)) / data.length : 0;
  const plot = height - TIP;

  // The amount label follows the selection: x springs between bars, y to the bar's top.
  const tipX = useSharedValue(0);
  const tipY = useSharedValue(0);
  useEffect(() => {
    if (!barW) return;
    const x = sel * (barW + GAP) + barW / 2;
    const y = TIP + plot - (data[sel].value / max) * plot;
    const go = (v: number) => (reduce ? v : withTiming(v, { duration: motion.base, easing: inOut }));
    tipX.set(go(x));
    tipY.set(go(y));
  }, [sel, barW, plot, max, data, reduce, tipX, tipY]);
  const tip = useAnimatedStyle(() => ({ transform: [{ translateX: tipX.get() - 45 }, { translateY: tipY.get() - 30 }] }));
  const avgY = useDerivedValue(() => withTiming(TIP + plot - (avg / max) * plot, { duration: reduce ? 0 : motion.surface, easing: out }), [avg, max, plot]);
  const avgLine = useAnimatedStyle(() => ({ transform: [{ translateY: avgY.get() }] }));

  const choose = (i: number) => {
    haptic.select();
    setPicked(i);
  };
  // Which bar is under the finger, worked out on the UI thread; React only hears about a change of bar.
  const n = data.length;
  const last = useSharedValue(sel);
  useEffect(() => {
    last.set(sel);
  }, [sel, last]);
  const pick = (x: number) => {
    'worklet';
    if (!barW) return;
    const i = Math.max(0, Math.min(n - 1, Math.floor(x / (barW + GAP))));
    if (i !== last.get()) {
      last.set(i);
      toJS(choose, i);
    }
  };
  // Tap picks; a sideways drag scrubs. Vertical drags fall through to the page scroll.
  const tap = Gesture.Tap()
    .runOnJS(GESTURE_JS)
    .onEnd((e) => {
      'worklet';
      pick(e.x);
    });
  const pan = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .activeOffsetX([-6, 6])
    .failOffsetY([-12, 12])
    .onUpdate((e) => {
      'worklet';
      pick(e.x);
    });

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`Spend by period. ${data[sel]?.label} ${cedi(data[sel]?.value ?? 0)}`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => setPicked((i) => Math.max(0, Math.min(data.length - 1, i + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}>
      <GestureDetector gesture={Gesture.Race(pan, tap)}>
        <View style={{ height }}>
          {/* average, as a dotted line that moves with the data */}
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', justifyContent: 'space-between' }, avgLine]}>
            {Array.from({ length: 34 }, (_, i) => (
              <View key={i} style={{ width: 4, height: 1.5, backgroundColor: `${ink}80` }} />
            ))}
          </Animated.View>
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'flex-end', gap: GAP }}>{barW > 0 && data.map((d, i) => <Bar key={i} value={d.value} max={max} height={plot} width={barW} on={i === sel} index={i} ink={ink} />)}</View>
          {barW > 0 && (
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: 90, alignItems: 'center' }, tip]}>
              <View style={{ paddingVertical: 3, paddingHorizontal: 8, borderRadius: 999, backgroundColor: c.aFill }}>
                <Text variant="micro" color={ink} style={{ fontFamily: fonts.body }} numberOfLines={1}>
                  {cedi(data[sel].value)}
                </Text>
              </View>
            </Animated.View>
          )}
        </View>
      </GestureDetector>
      <View style={{ flexDirection: 'row', gap: GAP, marginTop: 6 }}>
        {data.map((d, i) => (
          <Text key={i} variant="micro" color={i === sel ? ink : `${ink}B3`} style={{ width: barW || undefined, flex: barW ? undefined : 1, textAlign: 'center', fontFamily: i === sel ? fonts.body : fonts.body }} numberOfLines={1}>
            {d.label}
          </Text>
        ))}
      </View>
      <Text variant="micro" color={`${ink}B3`} style={{ marginTop: 6 }}>
        ···· average {cedi(avg)}
      </Text>
    </View>
  );
}

import { Geist_500Medium } from '@expo-google-fonts/geist/500Medium';
import { DashPathEffect, Group, Line, matchFont, RoundedRect, Text as SkText, useFont, vec, type SkFont } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Easing, useAnimatedReaction, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { CartesianChart, Bar, useChartPressState } from 'victory-native';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/text';
import { useAmountsHidden } from '@/data/privacy';
import { cedi } from '@/domain/money';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { motion } from '@/theme/tokens';

type Point = { label: string; value: number };
const out = Easing.bezier(...motion.easing.out);
const inOut = Easing.bezier(...motion.easing.inOut);
const TIP = 26; // room above the tallest bar for the amount label
const LABELS = 18; // the x labels' strip under the bars
// A module constant: Victory re-runs the path animation whenever this object changes.
const MORPH = { type: 'timing', duration: 300, easing: out } as const;
const CORNERS = { topLeft: 6, topRight: 6 };
// The pill's amount uses the system sans: Geist has no ₵ (or ₦), and a Skia font doesn't fall back per glyph.
const amountFont = matchFont({ fontSize: 11, fontWeight: '500' });

/** `v`, eased there (200ms ease-in-out) on the UI thread whenever it changes; instant with reduced motion. */
function useGlide(v: number, reduce: boolean) {
  const s = useSharedValue(v);
  useEffect(() => {
    s.set(reduce ? v : withTiming(v, { duration: motion.base, easing: inOut }));
  }, [v, reduce, s]);
  return s;
}

/** The amount pill over the selected bar: `text` is cedi()'s, so the mask holds here too. */
function Tip({ x, y, text, font, fill, ink, reduce }: { x: number; y: number; text: string; font: SkFont; fill: string; ink: string; reduce: boolean }) {
  const gx = useGlide(x, reduce);
  const gy = useGlide(y, reduce);
  const transform = useDerivedValue(() => [{ translateX: gx.get() }, { translateY: gy.get() }]);
  const w = font.measureText(text).width + 16;
  return (
    <Group transform={transform}>
      <RoundedRect x={-w / 2} y={-TIP} width={w} height={20} r={10} color={fill} />
      <SkText x={-w / 2 + 8} y={-TIP + 14} text={text} font={font} color={ink} />
    </Group>
  );
}

/** The dotted average, gliding to its new height with the data. */
function Average({ y, left, right, color, reduce }: { y: number; left: number; right: number; color: string; reduce: boolean }) {
  const gy = useGlide(y, reduce);
  const p1 = useDerivedValue(() => vec(left, gy.get()));
  const p2 = useDerivedValue(() => vec(right, gy.get()));
  return (
    <Line p1={p1} p2={p2} color={color} strokeWidth={1.5}>
      <DashPathEffect intervals={[4, 4]} />
    </Line>
  );
}

/**
 * Spend bars on phones (Victory Native on Skia; the web keeps the View bars in spend-bars.tsx). Same API.
 * Bars are `aText3` with rounded tops, the selected one (the latest by default) `aViolet`; no axis lines or grid.
 * They grow in on first show and morph (300ms ease-out) on a data change (Week / Month / Year). Hold and drag
 * to scrub: the pressed bar turns violet, the amount pill glides to it, and a selection tick marks each change
 * of bar. The dotted line is the average. Reduced motion: no grow, no morph, no glide.
 */
export function SpendBars({ data, height = 120, ink: given }: { data: Point[]; height?: number; ink?: string }) {
  // cedi() reads the hide-amounts flag at call time; the hook re-renders on the eye flip and no memo keeps the old figures.
  'use no memo';
  useAmountsHidden();
  const { c } = useTheme();
  const ink = given ?? c.aText;
  const reduce = useReducedMotion();
  const font = useFont(Geist_500Medium, 11);
  const [picked, setPicked] = useState(data.length - 1);
  const sel = Math.min(picked, data.length - 1);
  const max = Math.max(...data.map((d) => d.value), 1);
  const avg = data.reduce((n, d) => n + d.value, 0) / data.length;
  // Bars start flat and grow once the chart has its size (a path change is what Victory animates).
  const [grown, setGrown] = useState(reduce);
  // Memoised by hand (no memo here): Victory resets its press state whenever `data` changes, which would end a scrub.
  const rows = useMemo(() => data.map((d, i) => ({ i, value: grown ? d.value : 0 })), [data, grown]);

  const choose = (i: number) => {
    haptic.select();
    setPicked(i);
  };
  // Which bar is pressed is known on the UI thread; React only hears about a change of bar.
  const { state } = useChartPressState({ x: 0, y: { value: 0 } });
  const last = useSharedValue(sel);
  useEffect(() => {
    last.set(sel);
  }, [sel, last]);
  useAnimatedReaction(
    () => (state.isActive.get() ? state.matchedIndex.get() : -1),
    (i) => {
      if (i >= 0 && i !== last.get()) {
        last.set(i);
        scheduleOnRN(choose, i);
      }
    },
  );

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`Spend by period. ${data[sel]?.label} ${cedi(data[sel]?.value ?? 0)}`}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => setPicked((i) => Math.max(0, Math.min(data.length - 1, i + (e.nativeEvent.actionName === 'increment' ? 1 : -1))))}>
      <View style={{ height: height + LABELS }}>
        <CartesianChart
          data={rows}
          xKey="i"
          yKeys={['value']}
          domain={{ y: [0, max] }}
          domainPadding={{ left: 4, right: 4 }}
          padding={{ top: TIP }}
          frame={{ lineWidth: 0 }}
          xAxis={{ font, lineWidth: 0, labelColor: c.aText3, tickValues: data.map((_, i) => i), formatXLabel: (i) => data[i]?.label ?? '' }}
          yAxis={[{ lineWidth: 0, tickCount: 0 }]}
          chartPressState={state}
          chartPressConfig={{ pan: { activateAfterLongPress: 100, activeOffsetX: [-6, 6], failOffsetY: [-12, 12] } }}
          onChartBoundsChange={() => {
            if (!grown) setGrown(true);
          }}>
          {({ points, chartBounds, yScale }) => (
            <>
              <Average y={yScale(avg)} left={chartBounds.left} right={chartBounds.right} color={`${ink}80`} reduce={reduce} />
              {/* Keyed by slot on purpose: a range switch keeps each bar mounted so its path morphs. */}
              {points.value.map((p, i) => (
                <Bar key={i} points={[p]} chartBounds={chartBounds} barCount={data.length} innerPadding={0.3} roundedCorners={CORNERS} color={i === sel ? c.aViolet : c.aText3} animate={reduce ? undefined : MORPH} />
              ))}
              {points.value[sel] && <Tip x={points.value[sel].x} y={yScale(data[sel].value)} text={cedi(data[sel].value)} font={amountFont} fill={c.aFill} ink={ink} reduce={reduce} />}
            </>
          )}
        </CartesianChart>
      </View>
      <Text variant="micro" color={`${ink}B3`} style={{ marginTop: 6 }}>
        ···· average {cedi(avg)}
      </Text>
    </View>
  );
}

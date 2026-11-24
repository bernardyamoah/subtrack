import { useEffect, useRef, useState } from 'react';
import { Image, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/theme/theme';

// P · Receipt printer (BRIEF.md): the share sheet's first page feeds up out of a small ink bar, once per open.

const ease = Easing.bezier(0.23, 1, 0.32, 1);
export const PRINTER_H = 36;
const PRINTER_W = 188;
const LIP = 20;
const CAP = 400;
/** The sheet slides in for 300 ms; the print waits for it. */
const SETTLE = 300;
/**
 * Measured later than this after open: no print, the page simply shows. 600 ms in the brief; a 4-page Spending
 * receipt takes about 1 s to measure on a OnePlus 15, so 600 meant long receipts never printed.
 */
const LATE = 1500;
const HIDDEN = 4000;

type Phase = 'idle' | 'done';

/**
 * Drives the print. `ready` turns true once the first page is measured and drawn; `restTop` is where the paper's
 * top sits at rest inside the panel, `panelH` the panel's height. Returns the animated styles for the first page
 * (`paper`) and for what fades in after (`extras`: the next page's peek and the dots), whether the printer is still
 * on screen, its style, and `finish()`, which jumps to the end (hook it to any touch or switch).
 * Reduced motion: no printer, nothing moves.
 */
export function usePrint({ ready, restTop, panelH }: { ready: boolean; restTop: number; panelH: number }) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = useState<Phase>(reduce ? 'done' : 'idle');
  const y = useSharedValue(reduce ? 0 : HIDDEN);
  const out = useSharedValue(reduce ? 1 : 0);
  const extras = useSharedValue(reduce ? 1 : 0);
  const opened = useRef(0);
  const started = useRef(reduce);

  const finish = () => {
    started.current = true;
    if (phase === 'done') return;
    cancelAnimation(y);
    cancelAnimation(out);
    cancelAnimation(extras);
    y.set(0);
    out.set(1);
    extras.set(1);
    setPhase('done');
  };

  useEffect(() => {
    opened.current = Date.now();
  }, []);

  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    const elapsed = Date.now() - opened.current;
    const d = Math.min(panelH - PRINTER_H - restTop - LIP, CAP);
    if (elapsed > LATE || d <= 0) {
      y.set(0);
      out.set(1);
      extras.set(1);
      // Deferred a tick: this runs in an effect, and the phase only unmounts the printer.
      const t = setTimeout(() => setPhase('done'), 0);
      return () => clearTimeout(t);
    }
    const wait = Math.max(0, SETTLE - elapsed);
    y.set(d);
    // Eight steps of d / 8: 85 ms each with a 30 ms dwell between, the last (the tear) 200 ms.
    const steps = Array.from({ length: 8 }, (_, i) => {
      const k = i + 1;
      return withDelay(k > 1 ? 30 : 0, withTiming(d - (k * d) / 8, { duration: k < 8 ? 85 : 200, easing: ease }));
    });
    y.set(withDelay(wait + 120, withSequence(...steps)));
    out.set(
      withDelay(
        wait + 1125,
        withTiming(1, { duration: 200, easing: ease }, (done) => {
          if (done) scheduleOnRN(setPhase, 'done');
        }),
      ),
    );
    extras.set(withDelay(wait + 1225, withTiming(1, { duration: 150, easing: ease })));
  }, [ready, restTop, panelH, y, out, extras]);

  const paper = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  const fadeIn = useAnimatedStyle(() => ({ opacity: extras.get() }));
  const printer = useAnimatedStyle(() => ({ opacity: 1 - out.get(), transform: [{ translateY: out.get() * PRINTER_H }] }));

    // Not before the page is measured: an empty machine waiting on the measure reads as broken. On the late path
  // `out` is already 1, so the frame before the phase settles draws it invisible.
  return { paper, extras: fadeIn, printer, showPrinter: ready && phase !== 'done', finish };
}

/**
 * The machine: a 188 x 36 ink bar flush with the panel's floor, a darker mouth along its top edge and the Stack mark
 * centred. A strip of the panel's own colour runs the panel's width so paper below the slot never shows beside the
 * bar, and a 14 px shade on the paper just above the mouth. Never captured: it lives only in the preview panel.
 */
export function Printer({ style, floor }: { style: ReturnType<typeof useAnimatedStyle>; floor: string }) {
  const { c, mode } = useTheme();
  const dark = mode === 'dark';
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ position: 'absolute', left: 0, right: 0, bottom: 0, height: PRINTER_H, backgroundColor: floor, alignItems: 'center' }, style]}>
      <View style={{ position: 'absolute', top: -14, width: PRINTER_W, height: 14 }}>
        <Svg width={PRINTER_W} height={14}>
          <Defs>
            <LinearGradient id="printshade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#111113" stopOpacity={0} />
              <Stop offset="1" stopColor="#111113" stopOpacity={0.12} />
            </LinearGradient>
          </Defs>
          <Rect width={PRINTER_W} height={14} fill="url(#printshade)" />
        </Svg>
      </View>
      <View
        style={{
          width: PRINTER_W,
          height: PRINTER_H,
          backgroundColor: c.hero,
          borderTopLeftRadius: 12,
          borderTopRightRadius: 12,
          borderCurve: 'continuous',
          borderWidth: dark ? 1 : 0,
          borderBottomWidth: 0,
          borderColor: c.heroLine,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <View style={{ position: 'absolute', top: 0, left: 14, right: 14, height: 5, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, backgroundColor: dark ? '#050506' : '#0A0A0B' }} />
        <Image source={require('../../assets/images/mark-glyph-dark.png')} style={{ width: 18, height: 18, marginTop: 3 }} />
      </View>
    </Animated.View>
  );
}

import { useSegments } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { useFloat } from '@/components/ink';
import { TAB_H } from '@/components/tab-bar';
import { Icon } from '@/components/icon';
import { ScalePress } from '@/components/press-card';
import { Text } from '@/components/text';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

// The snackbar (DESIGN.md › Toast; Pencil "M61b Toast"): a dark radius-16 bar along the bottom, 12 above
// the tab bar or the home bar: a status dot, the message and an Undo. One at a time; a new one takes the last
// one's place. Replaced the Sileo port on 28 Nov: Bernard found it the wrong fit for this app.

type Tone = 'done' | 'deleted' | 'error';
type Toast = { key: number; message: string; tone: Tone; undo?: () => void };

const STAY_MS = 4000;
const STAY_UNDO_MS = 6000;
const ENTER_MS = 300;
const EXIT_MS = 200;
const RISE = 16;
const SWIPE_DISMISS = 30;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

const useToast = create<{ current: Toast | null }>()(() => ({ current: null }));
const dismiss = () => useToast.setState({ current: null });

/** Show a short confirmation after something was saved or deleted (or failed), with an optional Undo. */
export function showToast(message: string, opts: { tone?: Tone; undo?: () => void } = {}) {
  const tone = opts.tone ?? 'done';
  if (tone === 'done') haptic.success();
  else haptic.warn();
  useToast.setState({ current: { key: Date.now() + Math.random(), message, tone, undo: opts.undo } });
}

// The status dot: success with a check, danger with a bin or a cross.
const dots = {
  done: { ios: 'checkmark', android: 'check' },
  deleted: { ios: 'trash', android: 'delete' },
  error: { ios: 'xmark', android: 'close' },
} as const;

/** Mounted once at the root so a toast outlives the screen that raised it. */
export function Toaster() {
  const current = useToast((s) => s.current);
  // The last toast stays mounted through its exit, then leaves.
  const [last, setLast] = useState(current);
  if (current && current !== last) setLast(current);
  useEffect(() => {
    if (current || !last) return;
    const t = setTimeout(() => setLast(null), EXIT_MS);
    return () => clearTimeout(t);
  }, [current, last]);
  const insets = useSafeAreaInsets();
  const onTabs = useSegments()[0] === '(tabs)';
  if (!last) return null;
  // The tab bar sits flush on the bottom edge over the inset; the snackbar sits 12 above it, or 12 above the home bar.
  const bottom = onTabs ? TAB_H + insets.bottom + 12 : Math.max(insets.bottom, 12) + 12;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom, alignItems: 'center' }}>
      <Snackbar key={last.key} toast={last} exiting={!current} />
    </View>
  );
}

function Snackbar({ toast, exiting }: { toast: Toast; exiting: boolean }) {
  const { c, mode } = useTheme();
  const float = useFloat(c.aBorder);
  // Dark in both modes: aInk turns white in dark, so dark mode takes the raised surface instead.
  const dark = mode === 'dark';
  const fg = dark ? c.aText : c.aOnInk;
  const dot = dots[toast.tone];
  const reduce = useReducedMotion();

  // In: rises 16 px as it fades in (300 ms, ease-out). Out: 200 ms. Reduced motion: fades only.
  const shown = useSharedValue(0);
  useEffect(() => {
    shown.set(withTiming(exiting ? 0 : 1, { duration: exiting ? EXIT_MS : ENTER_MS, easing: EASE_OUT }));
  }, [exiting, shown]);

  // Leaves on its own after 4 s (6 s with Undo); a finger on it holds it.
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hold = () => clearTimeout(timer.current);
  const wait = () => {
    hold();
    timer.current = setTimeout(dismiss, toast.undo ? STAY_UNDO_MS : STAY_MS);
  };
  useEffect(() => {
    wait();
    return hold;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Swipe down to put it away: it follows the finger, and past 30 px (or a flick) it goes.
  const drag = useSharedValue(0);
  const pan = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .activeOffsetY([-6, 6])
    .onUpdate((e) => {
      'worklet';
      drag.set(Math.max(-6, e.translationY));
    })
    .onEnd((e) => {
      'worklet';
      // Committed: it carries on down at the finger's speed while it fades. Otherwise it settles back.
      if (e.translationY > SWIPE_DISMISS || e.velocityY > 600) {
        drag.set(withSpring(e.translationY + RISE * 4, { velocity: Math.max(0, e.velocityY), dampingRatio: 1, duration: EXIT_MS }));
        toJS(dismiss);
      } else drag.set(withSpring(0, { duration: 300, dampingRatio: 1, velocity: e.velocityY }));
    });

  const style = useAnimatedStyle(() => {
    const s = shown.get();
    return { opacity: s, transform: reduce ? [] : [{ translateY: (1 - s) * RISE + drag.get() }] };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        pointerEvents={exiting ? 'none' : 'auto'}
        onTouchStart={hold}
        onTouchEnd={wait}
        onTouchCancel={wait}
        style={[
          {
            width: '100%',
            maxWidth: 560,
            minHeight: 52,
            borderRadius: 16,
            borderCurve: 'continuous',
            backgroundColor: dark ? c.aRaised : c.aInk,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 6,
            paddingLeft: 16,
            paddingRight: toast.undo ? 6 : 16,
          },
          float,
          style,
        ]}>
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: toast.tone === 'done' ? c.aSuccess : c.aDanger, alignItems: 'center', justifyContent: 'center' }}>
          <Icon ios={dot.ios} android={dot.android} size={13} color="#FFFFFF" />
        </View>
        <Text color={fg} numberOfLines={2} style={{ flex: 1, paddingVertical: 8, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 }}>
          {toast.message}
        </Text>
        {toast.undo && (
          <ScalePress
            onPress={() => {
              toast.undo?.();
              dismiss();
            }}
            accessibilityRole="button"
            accessibilityLabel={`Undo: ${toast.message}`}
            style={{ height: 40, paddingHorizontal: 14, borderRadius: 12, borderCurve: 'continuous', justifyContent: 'center', backgroundColor: '#FFFFFF14' }}>
            <Text color={c.aViolet} style={{ fontFamily: fonts.body, fontSize: 14, lineHeight: 20 }}>
              Undo
            </Text>
          </ScalePress>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

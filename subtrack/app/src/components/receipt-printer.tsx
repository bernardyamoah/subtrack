import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/lib/haptics';
import { printerSound } from '@/lib/printer-sound';
import { useTheme } from '@/theme/theme';
import { fonts, motion } from '@/theme/tokens';

// P · Receipt printer, the same machine as the website's Receipts section (site/public: index.html, styles.css,
// app.js). The printer sits on top of the share sheet's preview: a head row (the mark, Print again), a dark screen
// that says what it's doing ("Adding up your month…", "Printing your receipt…", "Ready to share") and the slot. The
// first page hangs from the slot and feeds down out of it in ten uneven pushes, like a thermal printer. The printer
// stays; it is never in a saved or shared image.

const out = Easing.bezier(...motion.easing.out);
/** The status icon's swap, as on the site. */
const swap = Easing.bezier(0.2, 0, 0, 1);

/** The site's printer, drawn at 360 wide (the receipt's own width) and scaled with the receipt. */
export const PRINTER = {
  w: 360,
  h: 163.5,
  /** From the slot's top edge to the printer's foot: the paper is clipped above this line. */
  lip: 20,
  /** The slot is inset 20 from each side, 10 wider than the paper on each side. */
  slot: 320,
} as const;

// Each push's share of the receipt, in %. Linear pushes of 130 ms with 50 ms stops: 1.75 s in all.
const PUSH = [8, 10, 12, 13, 14, 13, 11, 9, 6, 4];
const MOVE = 130;
const STEP = 180;
/** "Adding up" before the first print of an open, and before a reprint. */
const THINK = 500;
const REPRINT = 250;
/** The old paper fades out before a reprint. */
const FADE = 120;
/** Held this far above the slot until the feed starts: wholly inside the printer. */
const HIDDEN = 10000;

export type PrintStage = 'processing' | 'printing' | 'done';
type Job = { at: number; think: number };

/**
 * Drives the print. `ready` turns true once the receipt is measured; `layoutKey` names the hanging paper's layout
 * (a new receipt or page set), so a height from an old one is never used; `shift` is how far the paper's view sits
 * above the slot (its clear top margin) and `tail` how much of it lies under the paper (the clear bottom margin and
 * a page's "1 / 2"). Only the paper feeds: it starts with its foot at the slot, so the first push already shows
 * paper. Hook `onPaperLayout` to the hanging view.
 * Prints once per open; `reprint(then)` fades the paper out, runs `then` (the swap to another receipt) and prints
 * again, or jumps to the end mid-print. `finish()` jumps to the printed receipt (any touch on the preview).
 * Reduced motion: printed from the start, no Print again, nothing moves.
 */
export function usePrint({ ready, layoutKey, shift, tail }: { ready: boolean; layoutKey: string; shift: number; tail: number }) {
  const reduce = useReducedMotion();
  const [stage, setStage] = useState<PrintStage>(reduce ? 'done' : 'processing');
  // `at` 0: from the moment the sheet opened.
  const [job, setJob] = useState<Job | null>(reduce ? null : { at: 0, think: THINK });
  const [height, setHeight] = useState<{ key: string; h: number } | null>(null);
  const y = useSharedValue(reduce ? 0 : -HIDDEN);
  const fade = useSharedValue(1);
  const extras = useSharedValue(reduce ? 1 : 0);
  const opened = useRef(0);
  const swapping = useRef(false);
  const pending = useRef<(() => void) | null>(null);

  useEffect(() => {
    opened.current = Date.now();
    return () => printerSound.stop();
  }, []);

  const h = height && height.key === layoutKey ? height.h : 0;

  useEffect(() => {
    if (!job || !ready || h <= 0) return;
    const d = Math.max(1, h - shift - tail);
    const end = () => {
      setStage('done');
      extras.set(withTiming(1, { duration: motion.fast, easing: out }));
    };
    const wait = Math.max(0, (job.at || opened.current) + job.think - Date.now());
    const t = setTimeout(() => {
      setJob(null);
      setStage('printing');
      let fed = 0;
      const steps = PUSH.map((p, i) => {
        fed += p;
        const last = i === PUSH.length - 1;
        return withDelay(
          i ? STEP - MOVE : 0,
          withTiming(last ? 0 : -d + (fed * d) / 100, { duration: MOVE, easing: Easing.linear }, (finished) => {
            if (last && finished) scheduleOnRN(end);
          }),
        );
      });
      y.set(-d);
      y.set(withSequence(...steps));
      printerSound.play(PUSH, MOVE, STEP);
    }, wait);
    return () => clearTimeout(t);
  }, [job, ready, h, shift, tail, y, extras]);

  const finish = () => {
    if (reduce) return;
    printerSound.stop();
    setJob(null);
    cancelAnimation(y);
    cancelAnimation(fade);
    cancelAnimation(extras);
    y.set(0);
    fade.set(1);
    extras.set(1);
    setStage('done');
    // A swap still waiting on the fade happens now.
    swapping.current = false;
    const then = pending.current;
    pending.current = null;
    then?.();
  };

  const arm = () => {
    swapping.current = false;
    printerSound.stop();
    y.set(-HIDDEN);
    fade.set(1);
    extras.set(0);
    setStage('processing');
    setJob({ at: Date.now(), think: REPRINT });
    const then = pending.current;
    pending.current = null;
    then?.();
  };

  const reprint = (then?: () => void) => {
    if (reduce) return then?.();
    if (swapping.current) {
      // Already fading: the latest swap wins.
      if (then) pending.current = then;
      return;
    }
    if (stage !== 'done' || job) {
      // Mid-print: straight to the end, on the new receipt.
      finish();
      return then?.();
    }
    swapping.current = true;
    pending.current = then ?? null;
    // The next page's peek and the dots go with the paper, so nothing blinks out when it is armed.
    extras.set(withTiming(0, { duration: FADE, easing: out }));
    fade.set(
      withTiming(0, { duration: FADE, easing: out }, (finished) => {
        if (finished) scheduleOnRN(arm);
      }),
    );
  };

  // The sound just turned on: print the receipt again so it is heard. Mid-print, the next print has it.
  const replayIfDone = () => {
    if (stage === 'done' && !job && !swapping.current) reprint();
  };

  const onPaperLayout = (e: LayoutChangeEvent) => setHeight({ key: layoutKey, h: e.nativeEvent.layout.height });

  const paper = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ translateY: y.get() }] }));
  const fadeIn = useAnimatedStyle(() => ({ opacity: extras.get() }));

  return { stage, busy: stage !== 'done' || job !== null, paper, extras: fadeIn, onPaperLayout, finish, reprint, replayIfDone, replay: !reduce };
}

const LABELS: Record<PrintStage, string> = { processing: 'Adding up your month…', printing: 'Printing your receipt…', done: 'Ready to share' };

/**
 * The machine, as on the site: 360 x 163.5 in `hero`, radius 24, padding 10 12 30. A head row with the mark in a
 * 30 px `heroFill` tile, the speaker and Print again; the `mouth` screen with the title and figure over the status; the slot
 * (320 x 8, 12 from the foot). Drawn at `scale`, so it and the receipt under it are one picture.
 */
export function Printer({
  scale,
  slot = PRINTER.slot,
  stage,
  title,
  mark,
  figure,
  after,
  adding,
  onReplay,
  sound,
}: {
  scale: number;
  /** The slot's width (unscaled): 10 wider than the paper each side, as on the site. A narrower page, a narrower slot. */
  slot?: number;
  stage: PrintStage;
  title: string;
  /** The currency mark, small and soft beside the figure. */
  mark: string;
  figure: string;
  /** The mark goes after the figure ("12,99 €"). */
  after?: boolean;
  /** The "Adding up" line; the month by default. */
  adding?: string;
  /** Print again; none under reduced motion. */
  onReplay?: () => void;
  /** The speaker (off until turned on); none where there is no sound, or under reduced motion. */
  sound?: { on: boolean; onToggle: () => void };
}) {
  const { c } = useTheme();
  const done = stage === 'done';
  const small = <Text style={{ fontFamily: fonts.body, fontSize: 12, color: c.heroSoft }}>{mark}</Text>;
  const label = stage === 'processing' && adding ? adding : LABELS[stage];
  const slotW = useSlotWidth(slot);
  const slotStyle = useAnimatedStyle(() => ({ left: (PRINTER.w - slotW.get()) / 2, width: slotW.get() }));
  return (
    <View style={{ width: PRINTER.w * scale, height: PRINTER.h * scale }}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: PRINTER.w,
          height: PRINTER.h,
          transformOrigin: 'top left',
          transform: [{ scale }],
          paddingTop: 10,
          paddingHorizontal: 12,
          paddingBottom: 30,
          borderRadius: 24,
          borderCurve: 'continuous',
          backgroundColor: c.hero,
          boxShadow: `0 18px 32px -18px rgba(17, 17, 19, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06), inset 0 0 0 1px ${c.heroLine}`,
        }}>
        <View style={{ height: 42, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ width: 30, height: 30, borderRadius: 9, borderCurve: 'continuous', backgroundColor: c.heroFill, alignItems: 'center', justifyContent: 'center' }}>
            <Image source={require('../../assets/images/mark-glyph-dark.png')} style={{ width: 18, height: 18 }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {sound ? <Speaker on={sound.on} onPress={sound.onToggle} scale={scale} /> : null}
            {onReplay ? <Replay onPress={onReplay} scale={scale} /> : null}
          </View>
        </View>
        <View
          style={{
            height: 81.5,
            paddingTop: 14,
            paddingHorizontal: 16,
            paddingBottom: 13,
            borderRadius: 12,
            borderCurve: 'continuous',
            backgroundColor: c.mouth,
            boxShadow: 'inset 0 0 0 1px rgba(255, 255, 255, 0.04), inset 0 2px 14px rgba(0, 0, 0, 0.6)',
          }}>
          <View style={{ height: 27, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
            <Text allowFontScaling={false} numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 22.5, letterSpacing: -0.15, color: c.heroInk }}>
              {title}
            </Text>
            <Text allowFontScaling={false} numberOfLines={1} style={{ fontFamily: fonts.bodySemi, fontSize: 18, lineHeight: 27, letterSpacing: -0.36, fontVariant: ['tabular-nums'], color: c.heroInk }}>
              {after ? (
                <>
                  {figure} {small}
                </>
              ) : (
                <>
                  {small} {figure}
                </>
              )}
            </Text>
          </View>
          <View style={{ height: 19.5, marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <StatusIcon done={done} />
            <Text allowFontScaling={false} numberOfLines={1} accessibilityLiveRegion="polite" style={{ flexShrink: 1, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19.5, color: done ? c.heroInk : c.heroSoft }}>
              {label}
            </Text>
          </View>
        </View>
        <Animated.View
          style={[
            {
              position: 'absolute',
              bottom: 12,
              height: 8,
              borderRadius: 4,
              backgroundColor: c.mouth,
              boxShadow: 'inset 0 2px 3px rgba(0, 0, 0, 0.75)',
            },
            slotStyle,
          ]}
        />
      </View>
    </View>
  );
}

/**
 * The slot's width follows the paper. It changes when the receipt is measured as pages (and on Split / One image),
 * so it eases there over 200 ms instead of jumping.
 */
function useSlotWidth(slot: number) {
  const reduce = useReducedMotion();
  const w = useSharedValue(slot);
  useEffect(() => {
    w.set(reduce ? slot : withTiming(slot, { duration: motion.base, easing: out }));
  }, [slot, reduce, w]);
  return w;
}

/** The slot's shade on the paper as it comes out: 12 tall, #0A0A0B from 50% to clear, the slot's width. */
export function SlotShade({ scale, printerLeft, slot = PRINTER.slot }: { scale: number; printerLeft: number; slot?: number }) {
  const slotW = useSlotWidth(slot);
  const style = useAnimatedStyle(() => ({ left: printerLeft + ((PRINTER.w - slotW.get()) / 2) * scale, width: slotW.get() * scale }));
  // Drawn at the widest slot and clipped to the current one: the shade only runs top to bottom.
  const w = PRINTER.slot * scale;
  const h = 12 * scale;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', top: 0, height: h, overflow: 'hidden', alignItems: 'center' }, style]}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id="slotshade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#0A0A0B" stopOpacity={0.5} />
            <Stop offset="1" stopColor="#0A0A0B" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width={w} height={h} fill="url(#slotshade)" />
      </Svg>
    </Animated.View>
  );
}

/** Spinner and check share one 16 px box and swap in place (scale 0.25, 200 ms); the spinner turns every 800 ms. */
function StatusIcon({ done }: { done: boolean }) {
  const { c } = useTheme();
  const shown = useSharedValue(done ? 1 : 0);
  const turn = useSharedValue(0);

  useEffect(() => {
    shown.set(withTiming(done ? 1 : 0, { duration: motion.base, easing: swap }));
    if (done) cancelAnimation(turn);
    else {
      turn.set(0);
      turn.set(withRepeat(withTiming(360, { duration: 800, easing: Easing.linear }), -1, false));
    }
    return () => cancelAnimation(turn);
  }, [done, shown, turn]);

  const spin = useAnimatedStyle(() => ({ opacity: 1 - shown.get(), transform: [{ rotate: `${turn.get()}deg` }, { scale: 1 - 0.75 * shown.get() }] }));
  const check = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ scale: 0.25 + 0.75 * shown.get() }] }));
  const icon = { position: 'absolute', top: 0, left: 0, width: 16, height: 16 } as const;

  return (
    <View style={{ width: 16, height: 16 }}>
      <Animated.View style={[icon, spin]}>
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={c.heroSoft} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M21 12a9 9 0 1 1-6.22-8.56" />
        </Svg>
      </Animated.View>
      <Animated.View style={[icon, check]}>
        <Svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke={c.heroInk} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
          <Circle cx={12} cy={12} r={9} />
          <Path d="m8.5 12.5 2.5 2.5 4.5-5" />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Print again: a 30 high `heroFill` pill with the turn-back arrow. Its touch area reaches 48 at the printer's scale. */
function Replay({ onPress, scale }: { onPress: () => void; scale: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const pressed = useSharedValue(0);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : 1 - pressed.get() * (1 - motion.pressScale) }] }));
  // 48 on screen, in the printer's own (unscaled) units.
  const slop = Math.max(0, Math.ceil((48 / scale - 30) / 2));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Print again"
      hitSlop={{ top: slop, bottom: slop, left: 8, right: 8 }}
      onPress={onPress}
      onPressIn={() => {
        haptic.press();
        pressed.set(withTiming(1, { duration: motion.press, easing: out }));
      }}
      onPressOut={() => pressed.set(withTiming(0, { duration: motion.release, easing: out }))}>
      <Animated.View style={[{ height: 30, paddingLeft: 10, paddingRight: 12, gap: 6, flexDirection: 'row', alignItems: 'center', borderRadius: 999, backgroundColor: c.heroFill }, style]}>
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={c.heroInk} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
          <Path d="M3 12a9 9 0 1 0 3-6.7" />
          <Path d="M3 3v6h6" />
        </Svg>
        <Text allowFontScaling={false} style={{ fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 19.5, color: c.heroInk }}>
          Print again
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/**
 * The speaker: a 30 px `heroFill` circle, muted and `heroSoft` until turned on, then `heroInk` with sound waves. The
 * two icons share one box and swap in place like the status icon. Its touch never reaches the preview, so a press
 * mid-print does not end the print.
 */
function Speaker({ on, onPress, scale }: { on: boolean; onPress: () => void; scale: number }) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const pressed = useSharedValue(0);
  const shown = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    shown.set(withTiming(on ? 1 : 0, { duration: motion.base, easing: swap }));
  }, [on, shown]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: reduce ? 1 : 1 - pressed.get() * (1 - motion.pressScale) }] }));
  const offStyle = useAnimatedStyle(() => ({ opacity: 1 - shown.get(), transform: [{ scale: 1 - 0.75 * shown.get() }] }));
  const onStyle = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ scale: 0.25 + 0.75 * shown.get() }] }));
  const slop = Math.max(0, Math.ceil((48 / scale - 30) / 2));
  const icon = { position: 'absolute', top: 7.5, left: 7.5, width: 15, height: 15 } as const;
  const stroke = on ? c.heroInk : c.heroSoft;
  return (
    <View onTouchStart={(e) => e.stopPropagation()}>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Printer sound"
        accessibilityState={{ checked: on }}
        aria-checked={on}
        hitSlop={{ top: slop, bottom: slop, left: 4, right: 4 }}
        onPress={onPress}
        onPressIn={() => {
          haptic.select();
          pressed.set(withTiming(1, { duration: motion.press, easing: out }));
        }}
        onPressOut={() => pressed.set(withTiming(0, { duration: motion.release, easing: out }))}>
        <Animated.View style={[{ width: 30, height: 30, borderRadius: 999, backgroundColor: c.heroFill }, style]}>
          <Animated.View style={[icon, offStyle]}>
            <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M11 5 6 9H2v6h4l5 4V5z" />
              <Path d="m22 9-6 6M16 9l6 6" />
            </Svg>
          </Animated.View>
          <Animated.View style={[icon, onStyle]}>
            <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={stroke} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M11 5 6 9H2v6h4l5 4V5z" />
              <Path d="M15.5 8.5a5 5 0 0 1 0 7" />
              <Path d="M19 5a10 10 0 0 1 0 14" />
            </Svg>
          </Animated.View>
        </Animated.View>
      </Pressable>
    </View>
  );
}

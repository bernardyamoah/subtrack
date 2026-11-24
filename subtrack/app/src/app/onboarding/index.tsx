import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedReaction, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button } from '@/components/button';
import { claimUnfold, onboardingMesh } from '@/components/mesh';
import { titleStyle, useStackColors } from '@/components/onboarding';
import { Text } from '@/components/text';
import { findSubscription } from '@/data/mock';
import { prepareSetup } from '@/data/onboarding';
import { format } from '@/domain/currency';
import { useTheme } from '@/theme/theme';
import { accent, fonts, layout, motion, radius, space } from '@/theme/tokens';

// The sample texts are in cedis whatever the home currency: they are Ghanaian texts.
const ghs = (n: number) => format(n, 'GHS');

// ── Splash to Welcome (BRIEF.md › O, the timing table; canvas note O-T) ─────────────────────────────
// One layer: the mark is Welcome's stack in its first pose, so nothing crossfades. Times are ms from the first
// frame the unfold runs. Transform and opacity only, plus borderRadius on the three cards.
const END = 820;
const [o1, o2, o3, o4] = motion.easing.out;
const [i1, i2, i3, i4] = motion.easing.inOut;
const OUT = Easing.bezierFn(o1, o2, o3, o4);
const IN_OUT = Easing.bezierFn(i1, i2, i3, i4);

function ramp(t: number, at: number, ms: number, curve: (x: number) => number) {
  'worklet';
  return curve(Math.min(1, Math.max(0, (t - at) / ms)));
}

// The native splash's mark (design/icon/splash.svg) in its 200 dp box, centred in the window: the front card is
// 128 x 80 with its centre 14 dp below the window's centre.
const MARK = {
  far: { x: 58, y: 37, w: 84, h: 40, r: 12 },
  near: { x: 48, y: 54, w: 104, h: 40, r: 15 },
  front: { x: 36, y: 74, w: 128, h: 80, r: 18 },
  bar: { x: 20, y: 46, w: 88, h: 14, fill: 58 }, // inside the front card
};
// Welcome's radii for the three cards that unfold.
const END_R = { front: radius.xl, near: 20, far: 16 };

type Rect = { x: number; y: number; w: number; h: number };
type Node = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };
type Start = { s: number; dx: number; dy: number };
type Starts = { front: Start; near: Start; far: Start } | null;

const measure = (v: Node | null) =>
  new Promise<Rect | null>((done) => {
    if (!v) return done(null);
    v.measureInWindow((x, y, w, h) => done(w ? { x, y, w, h } : null));
  });

/** Where a card starts: scaled evenly to the mark's width, its top edge on the mark's. */
function startFor(rect: Rect, mark: { x: number; y: number; w: number }, box: { x: number; y: number }): Start {
  const s = mark.w / rect.w;
  const cx = box.x + mark.x + mark.w / 2;
  const cy = box.y + mark.y + (rect.h * s) / 2;
  return { s, dx: cx - (rect.x + rect.w / 2), dy: cy - (rect.y + rect.h / 2) };
}

/** The static mark: the first in-app frame, the same picture as the native splash on the flat canvas. */
function Mark({ style }: { style: object }) {
  const { c, mode } = useTheme();
  const colors = useStackColors();
  const { width, height } = useWindowDimensions();
  const box = { left: width / 2 - 100, top: height / 2 - 100 };
  const card = (m: { x: number; y: number; w: number; h: number; r: number }, bg: string, edge?: string) => ({
    position: 'absolute' as const,
    left: box.left + m.x,
    top: box.top + m.y,
    width: m.w,
    height: m.h,
    borderRadius: m.r,
    backgroundColor: bg,
    borderWidth: edge ? 1 : 0,
    borderColor: edge,
  });
  const f = MARK.front;
  const b = MARK.bar;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width, height }, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={card(MARK.far, colors.far.bg)} />
      <View style={card(MARK.near, colors.near.bg)} />
      <View style={card(f, c.hero, mode === 'dark' ? c.heroLine : undefined)} />
      <View style={{ position: 'absolute', left: box.left + f.x + b.x, top: box.top + f.y + b.y, width: b.w, height: b.h, borderRadius: b.h / 2, backgroundColor: c.heroFill, overflow: 'hidden' }}>
        <View style={{ width: b.fill, height: b.h, borderRadius: b.h / 2, backgroundColor: accent.sun }} />
      </View>
    </Animated.View>
  );
}

type Clock = { t: SharedValue<number>; ready: SharedValue<number>; starts: SharedValue<Starts>; reduce: boolean };

/** One of the three cards that unfold: from its place in the mark to its place on Welcome. */
function useCardMove({ t, ready, starts, reduce }: Clock, which: 'front' | 'near' | 'far', at: number) {
  const all = which === 'front'; // the grey cards' bottom corners sit under the card in front
  return useAnimatedStyle(() => {
    const v = t.get();
    const corners = (r: number) => (all ? { borderRadius: r } : { borderTopLeftRadius: r, borderTopRightRadius: r });
    const still = { translateX: 0 };
    if (v >= END) return { opacity: 1, ...corners(END_R[which]), transform: [still, { translateY: 0 }, { scale: 1 }] };
    if (reduce) return { opacity: ramp(v, 0, motion.base, OUT), transform: [still, { translateY: 0 }, { scale: 1 }] };
    const st = starts.get();
    if (!ready.get()) return { opacity: 0 };
    // Measuring failed: fade in place rather than hide until the end.
    if (!st) return { opacity: ramp(v, 80, 400, OUT), transform: [still, { translateY: 0 }, { scale: 1 }] };
    const p = ramp(v, at, 480, IN_OUT);
    const m = st[which];
    const s = m.s + (1 - m.s) * p;
    const r = (MARK[which].r + (END_R[which] - MARK[which].r) * p) / s;
    return { opacity: 1, ...corners(r), transform: [{ translateX: m.dx * (1 - p) }, { translateY: m.dy * (1 - p) }, { scale: s }] };
  });
}

/** Something that enters: up `rise`, opacity 0 to 1, over `ms` from `at`, on `out`. */
function useEnter({ t, reduce }: Clock, at: number, ms: number, rise: number) {
  return useAnimatedStyle(() => {
    const v = t.get();
    const p = reduce ? ramp(v, 0, motion.base, OUT) : ramp(v, at, ms, OUT);
    return { opacity: p, transform: [{ translateY: reduce ? 0 : rise * (1 - p) }] };
  });
}

/** A tab on a grey card: the sender's logo and name, and when. */
function Tab({ brand, from, when, fg }: { brand: string; from: string; when: string; fg: string }) {
  return (
    <View style={{ height: 34, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 }}>
      <BrandIcon slug={brand} label={from} size={18} outline="transparent" />
      <Text variant="body" color={fg} style={{ flex: 1, fontFamily: fonts.bodySemi }} numberOfLines={1}>
        {from}
      </Text>
      <Text variant="body" color={fg}>
        {when}
      </Text>
    </View>
  );
}

/** A grey card in Welcome's stack; `under` is how far it runs on beneath the cards in front of it. */
function Grey({ bg, inset, r, under = 24, children, style, cardRef }: { bg: string; inset: number; r: number; under?: number; children: ReactNode; style?: object; cardRef?: (v: Node | null) => void }) {
  return (
    <Animated.View
      ref={cardRef as never}
      style={[{ marginHorizontal: inset, backgroundColor: bg, borderTopLeftRadius: r, borderTopRightRadius: r, borderCurve: 'continuous', paddingBottom: under, marginBottom: -under }, style]}>
      {children}
    </Animated.View>
  );
}

/** K10 Welcome: the wordmark, the stack (four texts behind, the subscription found in them in front), the title, Get started. */
export default function Welcome() {
  const { c, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const colors = useStackColors();
  const reduce = useReducedMotion();
  const netflix = findSubscription('netflix')!;

  // First run, first open: play the unfold. Otherwise Welcome is simply here.
  const [unfold] = useState(() => claimUnfold());
  const [markShown, setMarkShown] = useState(unfold);
  const [live, setLive] = useState(!unfold);
  const t = useSharedValue(unfold ? 0 : END);
  const ready = useSharedValue(unfold ? 0 : 1);
  const starts = useSharedValue<Starts>(null);
  const clock: Clock = { t, ready, starts, reduce };

  const refs = useRef<{ front: Node | null; near: Node | null; far: Node | null }>({ front: null, near: null, far: null });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const started = useRef(false);

  const finish = useCallback(() => {
    setLive(true);
    setMarkShown(false);
  }, []);

  const run = useCallback(() => {
    if (started.current) return;
    started.current = true;
    ready.set(1);
    t.set(withTiming(END, { duration: END, easing: Easing.linear }));
    // The button takes presses from 580 ms (at once under reduced motion); the mark leaves once it's covered.
    timers.current.push(setTimeout(() => setLive(true), reduce ? 0 : 580));
    timers.current.push(setTimeout(finish, END));
  }, [ready, t, reduce, finish]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Reduced motion needs no measuring: the mark fades out in 150 ms while Welcome fades in over 200 ms.
  useEffect(() => {
    if (unfold && reduce) run();
  }, [unfold, reduce, run]);

  // The mesh fades in once with the unfold (400 @ 80 on `out`), and is simply on otherwise.
  useAnimatedReaction(
    () => t.get(),
    (v) => {
      if (!unfold) return;
      onboardingMesh.value = reduce ? ramp(v, 0, motion.base, OUT) : ramp(v, 80, 400, OUT);
    },
  );

  // Target rects come from layout: measure the three cards once they're placed, then start from the mark.
  const onLayout = () => {
    if (!unfold || reduce || started.current) return;
    // If measuring never answers, unfold anyway: the cards then fade in where they stand.
    timers.current.push(setTimeout(run, 400));
    requestAnimationFrame(async () => {
      const [front, near, far] = await Promise.all([measure(refs.current.front), measure(refs.current.near), measure(refs.current.far)]);
      if (started.current) return;
      if (front && near && far) {
        const box = { x: width / 2 - 100, y: height / 2 - 100 };
        starts.set({ front: startFor(front, MARK.front, box), near: startFor(near, MARK.near, box), far: startFor(far, MARK.far, box) });
      }
      run();
    });
  };

  // A tap anywhere jumps to the end pose.
  const jump = () => {
    if (!unfold || t.get() >= END) return;
    started.current = true;
    cancelAnimation(t);
    ready.set(1);
    t.set(END);
    timers.current.forEach(clearTimeout);
    finish();
  };

  const markStyle = useAnimatedStyle(() => {
    if (reduce) return { opacity: 1 - ramp(t.get(), 0, motion.fast, OUT) };
    return { opacity: ready.get() ? 0 : 1 };
  });
  const front = useCardMove(clock, 'front', 80);
  const near = useCardMove(clock, 'near', 120);
  const far = useCardMove(clock, 'far', 160);
  const mtn = useEnter(clock, 400, 240, 24);
  const gcb = useEnter(clock, 460, 240, 24);
  const content = useEnter(clock, 420, 200, 8);
  const words = useEnter(clock, 520, 240, 12);
  const action = useEnter(clock, 580, 240, 12);
  // The mark's bar sits on the front card at the card's final scale, and goes as the card starts to grow.
  const markBar = useAnimatedStyle(() => {
    const st = starts.get();
    const s = st ? st.front.s : 1;
    const v = t.get();
    return {
      opacity: reduce || !st ? 0 : 1 - ramp(v, 80, 120, OUT),
      left: MARK.bar.x / s,
      top: MARK.bar.y / s,
      width: MARK.bar.w / s,
      height: MARK.bar.h / s,
      borderRadius: MARK.bar.h / 2 / s,
    };
  });
  const markFill = useAnimatedStyle(() => {
    const st = starts.get();
    const s = st ? st.front.s : 1;
    return { width: MARK.bar.fill / s, borderRadius: MARK.bar.h / 2 / s };
  });
  const barFill = useAnimatedStyle(() => ({ transform: [{ scaleX: reduce ? 1 : 0.25 + 0.75 * ramp(t.get(), 460, 360, OUT) }] }));

  return (
    <View style={{ flex: 1 }} onLayout={onLayout} onTouchStart={jump}>
      <View style={{ flex: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <Animated.View style={[{ paddingTop: insets.top + 28, paddingHorizontal: space.gutter }, words]}>
          <Text variant="heading" style={{ fontSize: 20, lineHeight: 24 }}>
            subtrack
          </Text>
        </Animated.View>

        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: space.gutter, paddingVertical: 24 }} accessible accessibilityLabel={`Four payment texts: GCB, Telecel Cash, MTN MoMo and Ecobank. In front, what we keep: ${netflix.name}, ${ghs(netflix.amount)} a month, next on Thursday 5 November.`}>
          <Grey bg={colors.stack4.bg} inset={80} r={14} style={gcb}>
            <Tab brand="gcb" from="GCB" when="Mon" fg={colors.stack4.fg} />
          </Grey>
          {/* Runs on under MTN as far as Ecobank, so no gap shows while MTN is still to come. */}
          <Grey bg={colors.far.bg} inset={60} r={END_R.far} under={58} style={far} cardRef={(v) => (refs.current.far = v)}>
            <Animated.View style={content}>
              <Tab brand="telecelcash" from="Telecel Cash" when="Yesterday" fg={colors.far.fg} />
            </Animated.View>
          </Grey>
          <Grey bg={colors.stack2.bg} inset={40} r={18} style={mtn}>
            <Tab brand="mtnmomo" from="MTN MoMo" when="08:10" fg={colors.stack2.fg} />
          </Grey>
          <Grey bg={colors.near.bg} inset={20} r={END_R.near} style={near} cardRef={(v) => (refs.current.near = v)}>
            <Animated.View style={[{ paddingTop: 8, paddingBottom: 16, gap: 6 }, content]}>
              <Tab brand="ecobank" from="Ecobank" when="09:12" fg={colors.near.fg} />
              <Text variant="bodyRegular" color={colors.near.fg} style={{ paddingHorizontal: 16, lineHeight: 20 }}>
                Your card ending 4471 was debited GHS 140.00 at NETFLIX.COM.
              </Text>
            </Animated.View>
          </Grey>
          <Animated.View
            ref={((v: Node | null) => (refs.current.front = v)) as never}
            style={[
              { aspectRatio: 1.6, backgroundColor: c.hero, borderRadius: radius.xl, borderCurve: 'continuous', borderWidth: mode === 'dark' ? 1 : 0, borderColor: c.heroLine, padding: 24 },
              front,
            ]}>
            <Animated.View style={[{ flex: 1, justifyContent: 'space-between' }, content]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <BrandIcon slug={netflix.brand} label={netflix.name} size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="heading" color={c.heroInk} style={{ fontSize: 18 }} numberOfLines={1}>
                    {netflix.name}
                  </Text>
                  <Text variant="body" color={c.heroSoft} numberOfLines={1}>
                    Monthly · {netflix.sourceLabel}
                  </Text>
                </View>
              </View>
              <Text variant="display" color={c.heroInk}>
                {ghs(netflix.amount)}
              </Text>
              <View style={{ gap: 12 }}>
                <View style={{ height: 12, borderRadius: 6, backgroundColor: c.heroFill, overflow: 'hidden' }}>
                  <Animated.View style={[{ width: '66%', height: 12, borderRadius: 6, backgroundColor: accent.sun, transformOrigin: 'left' }, barFill]} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text variant="body" color={c.heroSoft}>
                    Thu 5 Nov
                  </Text>
                  <Text variant="body" color={c.heroInk}>
                    in 6 days
                  </Text>
                </View>
              </View>
            </Animated.View>
            {unfold && (
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', backgroundColor: c.heroFill, overflow: 'hidden' }, markBar]}>
                <Animated.View style={[{ height: '100%', backgroundColor: accent.sun }, markFill]} />
              </Animated.View>
            )}
          </Animated.View>
        </View>

        <View style={{ paddingHorizontal: space.gutter, paddingBottom: insets.bottom + 24, gap: 24 }}>
          <Animated.View style={words}>
            <Text accessibilityRole="header" style={titleStyle}>
              {/* I01: on iPhone the texts come by Shortcut, and Gmail does more of the finding. */}
              {process.env.EXPO_OS === 'ios' ? 'Every subscription, from your texts and Gmail.' : 'Every subscription, found in your texts.'}
            </Text>
          </Animated.View>
          <Animated.View style={action} pointerEvents={live ? 'auto' : 'none'}>
            <Button
              label="Get started"
              onPress={async () => {
                // Steps already done (texts allowed, Gmail connected, AI on) are skipped. Where you are comes first.
                await prepareSetup();
                router.push('/onboarding/country');
              }}
            />
          </Animated.View>
        </View>
      </View>
      {markShown && <Mark style={markStyle} />}
    </View>
  );
}

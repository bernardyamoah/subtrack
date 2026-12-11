import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { BrandIcon } from '@/components/brand-icon';
import { Text } from '@/components/text';
import { recentRise } from '@/domain/history';
import { cedi, cediShort, ringDayLabel, type monthRing } from '@/domain/money';
import { spendTick } from '@/domain/month-feed';
import { DIAL, dialAt, dialPills, ticksPath, type Box } from '@/domain/rings';
import { trialLeft } from '@/domain/trials';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { playedNow, useFocusPlay } from '@/lib/focus-play';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { motion } from '@/theme/tokens';

const { size: SIZE, r: R, mid: MID, orbit: ORBIT } = DIAL;
// Logos orbit outside the dial; the drawing and the touch area run PAD past the box so the largest chip (32) and a trial arc round it stay whole.
const PAD = 20;
const O = MID + PAD;
// The dial: three ticks a day, a charge day's middle tick longer and heavier.
const TICK = { r1: 110, r2: 124, w: 2 };
const CHARGE = { r1: 100, r2: 128, w: 3.5 };
// Payday's three ticks, longer still and always violet: the dial's own payday mark.
const PAYDAY = { r1: 96, r2: 128, w: 3.5 };
// Today's middle tick is the today marker: violet, heavier, reaching in past the others.
const TODAY = { r1: 104, r2: 128, w: 4.5 };
// The pin: a violet dot (white rim) 14 outside the ticks on a thin needle from the outer tick end. It rests on today and
// is the scrub knob: it follows the finger day by day and springs back to today on release.
const PIN = { r: 142, dot: 16, rim: 2, needle: 2 };
// A logo on today's day steps out this far, clear of the pin's dot.
const PIN_CLEAR = 12;

const AnimatedPath = Animated.createAnimatedComponent(Path);
const out = Easing.bezier(...motion.easing.out);
const outFn = Easing.bezierFn(...motion.easing.out);
// The entrance, on one linear clock (ms) whenever it replays (see useFocusPlay): past ticks colour in
// clockwise over SWEEP_MS, logos pop in day order STAGGER_MS apart (a 0.8-damped spring over POP_MS), today's dot last.
const SWEEP_MS = 700;
const STAGGER_MS = 20;
const POP_MS = 400;
const DOT = { from: 600, ms: 150 };
// Reduced motion: everything just fades in over this.
const FADE_MS = 150;

type Ring = ReturnType<typeof monthRing>;
type Tick = { k: number; day: number; cos: number; sin: number };
type Item = Ring['items'][number];

/** Every tick's day and direction, clockwise from 12 o'clock; each day's middle tick sits on `(day - 0.5) / days`, as its logo. */
const dialTicks = (days: number): Tick[] =>
  Array.from({ length: days * 3 }, (_, k) => {
    const t = (2 * Math.PI * (k + 0.5)) / (days * 3) - Math.PI / 2;
    return { k, day: Math.floor(k / 3) + 1, cos: Math.cos(t), sin: Math.sin(t) };
  });
/** Ticks flattened for a worklet: x1, y1, x2, y2, k for each. */
const segs = (list: Tick[], geo: (t: Tick) => { r1: number; r2: number }) => list.flatMap((t) => [O + geo(t).r1 * t.cos, O + geo(t).r1 * t.sin, O + geo(t).r2 * t.cos, O + geo(t).r2 * t.sin, t.k]);

const staticPath = (s: number[], n: number) => ticksPath(s, n, -1, 2, 1);

/** The underdamped step (damping ratio 0.8) that settles in about POP_MS: 0 at t=0, overshoots a touch, ends at 1. */
function pop(ms: number) {
  'worklet';
  if (ms <= 0) return 0;
  const z = 0.8;
  const w = 4 / (z * (POP_MS / 1000));
  const t = ms / 1000;
  const wd = w * Math.sqrt(1 - z * z);
  return 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * t));
}

/** A round thing centred on a circle of radius `r` (the thumb's by default) at a fraction of the way round from the top. */
const at = (frac: number, size: number, r = R) => ({ position: 'absolute' as const, borderRadius: 999, ...dialAt(frac, size, r) });
const pillAt = (b: Box | null): ViewStyle | null => b && { ...b, position: 'absolute', borderRadius: 999, alignItems: 'center', justifyContent: 'center' };

/** A stroke along a circle of radius `r` (the ring's, or one centred on `x`,`y`) from fraction `from` to `to`, clockwise from the top. */
function Arc({ from, to, r, width, color, x = O, y = O }: { from: number; to: number; r: number; width: number; color: string; x?: number; y?: number }) {
  const len = 2 * Math.PI * r;
  // Round caps reach width/2 past each end: trim that off so the arc ends where it says; a sliver stays a dot.
  const trim = width / len;
  const sweep = Math.max(0, to - from - trim);
  return (
    <Circle
      cx={x}
      cy={y}
      r={r}
      stroke={color}
      strokeWidth={width}
      fill="none"
      strokeDasharray={[Math.max(0.01, len * sweep), len]}
      strokeDashoffset={-len * (from + Math.min(trim, to - from) / 2)}
      strokeLinecap="round"
      transform={`rotate(-90 ${x} ${y})`}
    />
  );
}

/**
 * A logo chip: pops in (scale 0.6 to 1, fading up) as the entrance `clock` passes its turn `i`; presses to 0.92;
 * springs to 1.15 while its day is picked; lifts to 1.25 while its plan is previewed. Reduced motion: fades only.
 */
function Chip({ i, on, picked, pressed, clock, reduce, style, children }: { i: number; on: boolean; picked: boolean; pressed: SharedValue<number>; clock: SharedValue<number>; reduce: boolean; style: ViewStyle[]; children?: ReactNode }) {
  const lift = useDerivedValue(() => (reduce ? 1 : on ? withTiming(1.25, { duration: 150 }) : withSpring(picked ? 1.15 : 1, { dampingRatio: 0.8, duration: 300 })), [on, picked, reduce]);
  const press = useDerivedValue(() => withTiming(pressed.get() === i && !reduce ? 0.92 : 1, { duration: 120 }));
  const anim = useAnimatedStyle(() => {
    if (reduce) return { opacity: Math.min(1, clock.get() / FADE_MS) };
    const ms = clock.get() - i * STAGGER_MS;
    return {
      opacity: Math.min(1, Math.max(0, ms / 150)),
      transform: [{ scale: (0.6 + 0.4 * pop(ms)) * lift.get() * press.get() }],
    };
  });
  return <Animated.View style={[...style, anim]}>{children}</Animated.View>;
}

type Props = {
  ring: Ring;
  label: string;
  /** Screen readers hear this as the ring's value: the centre figure. */
  value: string;
  /** The tapped day, or null: the centre shows it. Cleared after 4s, by a tap off the dial, or by a scrub. */
  picked: number | null;
  onPick: (day: number | null) => void;
  /** The scrubbed day, or null. */
  scrub: number | null;
  onScrub: (day: number | null) => void;
  /** The previewed plan's id: its logos lift with a danger edge. */
  lifted: string | null;
  onLongPressPlan: (id: string) => void;
  /** Payday's day this month, when it's still to come. */
  payday: number | null;
  /** What was spent each day of the month (index 0 is the 1st): a day up to today with spending gets a longer ink tick. */
  spend: number[];
  children: ReactNode;
};

/**
 * Home's one loud element: the month as a dial of ticks, three a day. Ticks gone by are dark, today's tick is
 * violet, longer and heavier, with the pin (a needle out to a violet dot) on it, a charge day's tick is longer (violet while due); each charge's logo orbits outside on
 * its day (the next one larger with a violet edge; more on the same day step clockwise). A recent price rise shows as a red notch beside the logo; a trial gets a violet arc of the time left
 * round its logo, and a tag in its last week. Pills sit outside the ring or step along it, never over the centre. Dragging along the ring (or the pin) scrubs through the whole month, the pin following day by day and springing back to today; a long press on a logo previews cancelling
 * it. A day up to today with spending gets an ink tick, longer the more went out (spendTick). The drawing is one adjustable element; `children` go in the middle and stay focusable on their own.
 */
export function MonthRing({ ring, label, value, picked, onPick, scrub, onScrub, lifted, onLongPressPlan, payday, spend, children }: Props) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const { days, elapsedFrac } = ring;
  const todayDay = Math.round(elapsedFrac * days + 0.5);
  const frac = (day: number) => (day - 0.5) / days;
  const N = days * 3;

  // Where every logo sits, for drawing and for finding the one under a finger. Items come in day order.
  const seen = new Map<number, number>();
  const spots = ring.items.map((item) => {
    const size = item === ring.next ? 32 : 26;
    // A second charge on the same day steps clockwise along the orbit by a chip, a third by two, so none hides another.
    const nth = seen.get(item.day) ?? 0;
    seen.set(item.day, nth + 1);
    const f = frac(item.day) + (nth * (size + 4)) / (2 * Math.PI * ORBIT);
    const r = item.day === todayDay ? ORBIT + PIN_CLEAR : ORBIT;
    return { item, size, f, r, place: (px: number) => at(f, px, r) };
  });
  // Price-rise and trial marks go once per plan: on its first charge still to come, else its first logo.
  const today = `${ring.month}-${String(todayDay).padStart(2, '0')}`;
  const marked = new Set<string>();
  const marks = [...spots.filter((sp) => !sp.item.paid), ...spots.filter((sp) => sp.item.paid)].flatMap((sp) => {
    if (marked.has(sp.item.sub.id)) return [];
    marked.add(sp.item.sub.id);
    const rise = recentRise(sp.item.sub, today);
    const trial = trialLeft(sp.item.sub, today);
    return rise || trial ? [{ ...sp, rise, trial }] : [];
  });

  // The entrance clock (ms): first mount, a new month, back to the app on Home, back to Home from another tab.
  const clockEnd = Math.max(DOT.from + DOT.ms, SWEEP_MS, STAGGER_MS * spots.length + POP_MS);
  // A remount (the eye flip, a currency change) starts at rest.
  const clock = useSharedValue(playedNow(`ring:${ring.month}`) ? 99999 : 0);
  // Past ticks are a plain path at rest; only while the sweep runs are they drawn from the clock, so the resting
  // picture never depends on animated props (which web doesn't apply to a path's `d`).
  const [sweeping, setSweeping] = useState(false);
  const sweepEnd = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(sweepEnd.current), []);
  useFocusPlay(`ring:${ring.month}`, () => {
    if (!reduce) {
      setSweeping(true);
      clearTimeout(sweepEnd.current);
      sweepEnd.current = setTimeout(() => setSweeping(false), SWEEP_MS + 100);
    }
    clock.set(0);
    clock.set(withTiming(reduce ? FADE_MS : clockEnd, { duration: reduce ? FADE_MS : clockEnd, easing: Easing.linear }));
  });
  // Pills, trial arcs and today's dot fade in at the sweep's end.
  const late = useAnimatedStyle(() => ({ opacity: reduce ? Math.min(1, clock.get() / FADE_MS) : Math.min(1, Math.max(0, (clock.get() - DOT.from) / DOT.ms)) }));

  // A tapped day, shown as a scrub would be until another tap, a tap off the dial, or 4s.
  useEffect(() => {
    if (picked === null) return;
    const t = setTimeout(() => onPick(null), 4000);
    return () => clearTimeout(t);
  }, [picked]); // eslint-disable-line react-hooks/exhaustive-deps
  const charged = (day: number) => ring.items.some((i) => i.day === day);
  const dayTip = (day: number) => {
    const on = ring.items.filter((i) => i.day === day);
    const spent = spend[day - 1] ?? 0;
    return [ringDayLabel(ring, day), ...(on.length ? on.map((i: Item) => `${i.sub.name} ${cedi(i.amount)}`) : spent ? [] : ['Nothing due']), ...(spent ? [`${cedi(spent)} spent`] : [])].join(' · ');
  };

  // The highlight (scrub range or picked day) is a plain violet path per day, faded and grown in by `hiGrow`; the
  // pin rides `pinTurn`, and a drag moves it day by day on the UI thread.
  const hiGrow = useSharedValue(0);
  const pinTurn = useSharedValue(elapsedFrac);
  const scrubbing = useSharedValue(false);
  const pressed = useSharedValue(-1);
  // React-driven changes (a tap, a screen reader step, the end of a drag, a new day) animate the same values.
  useEffect(() => {
    const day = scrub ?? picked;
    if (day === null) {
      hiGrow.set(withTiming(0, { duration: 150, easing: out }));
      // Back to today, with a little give.
      if (!scrubbing.get()) pinTurn.set(reduce ? elapsedFrac : withSpring(elapsedFrac, { dampingRatio: 0.8, duration: 400 }));
      return;
    }
    // A scrub's range only extends; a new picked day grows in afresh.
    if (scrub === null) hiGrow.set(0);
    hiGrow.set(withTiming(1, { duration: scrub === null ? 180 : 120, easing: out }));
    if (scrubbing.get()) return;
    pinTurn.set(reduce ? frac(day) : withSpring(frac(day), { dampingRatio: 0.8, duration: 400 }));
  }, [scrub, picked, elapsedFrac]); // eslint-disable-line react-hooks/exhaustive-deps

  // One haptic per day crossed: payday confirms, a charge day ticks, a plain day is a light selection.
  // `quiet` on a drag's first day, where the grab is the only pulse.
  const scrubTo = (day: number | null, quiet = false) => {
    if (day !== null && !quiet) (day === payday ? haptic.confirm : charged(day) || (spend[day - 1] ?? 0) > 0 ? haptic.tick : haptic.select)();
    onScrub(day);
  };
  const startScrub = () => {
    haptic.grab();
    onPick(null);
  };
  const endScrub = () => {
    // Cleared here, after any day still on its way from the drag, so the highlight never flickers back.
    scrubbing.set(false);
    haptic.release();
    scrubTo(null);
  };
  const chipAt = (x: number, y: number) =>
    spots.find(({ size, place }) => {
      const p = place(size);
      return Math.hypot(x - p.left - size / 2, y - p.top - size / 2) <= size / 2 + 6;
    });
  const pressAt = (x: number, y: number) => {
    const hit = chipAt(x, y);
    if (!hit) return;
    onPick(null);
    onLongPressPlan(hit.item.sub.id);
  };
  // A tap on a chip, or anywhere on the ticks or orbit, picks that day; again, or off the dial, lets go.
  const tapAt = (x: number, y: number) => {
    const d = Math.hypot(x - MID, y - MID);
    const hit = chipAt(x, y);
    const turn = ((Math.atan2(y - MID, x - MID) + Math.PI / 2) / (2 * Math.PI) + 1) % 1;
    const day = hit ? hit.item.day : d >= PAYDAY.r1 && d <= ORBIT + 20 ? Math.min(days, Math.floor(turn * days) + 1) : null;
    if (day === null || day === picked) {
      if (picked !== null) haptic.nudge();
      onPick(null);
      return;
    }
    (charged(day) ? haptic.tick : haptic.nudge)();
    onPick(day);
    AccessibilityInfo.announceForAccessibility(dayTip(day));
  };

  // Chip centres in the gesture's coordinates, for the press-in scale on the UI thread.
  const chipPts = spots.flatMap(({ size, place }) => {
    const p = place(size);
    return [p.left + size / 2 + PAD, p.top + size / 2 + PAD, size / 2 + 6];
  });
  const chipIndexAt = (x: number, y: number) => {
    'worklet';
    for (let i = 0; i < chipPts.length; i += 3) if (Math.hypot(x - chipPts[i], y - chipPts[i + 1]) <= chipPts[i + 2]) return i / 3;
    return -1;
  };

  const last = useSharedValue(0);
  // The finger's day, anywhere in the month. Crossing 12 o'clock mid-drag holds at the month's end it came from: back
  // past the 1st stays on the 1st, on past the last day stays on the last.
  const dayAt = (x: number, y: number) => {
    'worklet';
    const turn = ((Math.atan2(y - O, x - O) + Math.PI / 2) / (2 * Math.PI) + 1) % 1;
    const day = Math.min(days, Math.floor(turn * days) + 1);
    const prev = last.get();
    return prev > 0 && Math.abs(day - prev) > days / 2 ? (day > prev ? 1 : days) : day;
  };
  // The pin snaps to the day's centre.
  const pinTo = (day: number) => {
    'worklet';
    pinTurn.set(reduce ? (day - 0.5) / days : withTiming((day - 0.5) / days, { duration: 90, easing: out }));
  };
  // Only a drag that starts on the track scrubs; anywhere else the page scrolls.
  const pan = Gesture.Pan()
    .runOnJS(GESTURE_JS)
    .minDistance(4)
    .onTouchesDown((e, manager) => {
      'worklet';
      const t = e.allTouches[0];
      const d = Math.hypot(t.x - O, t.y - O);
      if (d < CHARGE.r1 || d > ORBIT + 20) manager.fail();
    })
    .onStart((e) => {
      'worklet';
      scrubbing.set(true);
      pinTo(dayAt(e.x, e.y));
      toJS(startScrub);
    })
    .onUpdate((e) => {
      'worklet';
      const day = dayAt(e.x, e.y);
      pinTo(day);
      const prev = last.get();
      if (day === prev) return;
      last.set(day);
      toJS(scrubTo, day, prev === 0);
    })
    .onFinalize(() => {
      'worklet';
      if (!scrubbing.get()) return;
      if (!last.get()) {
        scrubbing.set(false);
        pinTurn.set(reduce ? elapsedFrac : withSpring(elapsedFrac, { dampingRatio: 0.8, duration: 400 }));
        return;
      }
      last.set(0);
      toJS(endScrub);
    });
  const hold = Gesture.LongPress()
    .runOnJS(GESTURE_JS)
    .minDuration(400)
    .onTouchesDown((e) => {
      'worklet';
      pressed.set(chipIndexAt(e.allTouches[0].x, e.allTouches[0].y));
    })
    .onStart((e) => {
      'worklet';
      toJS(pressAt, e.x - PAD, e.y - PAD);
    })
    .onFinalize(() => {
      'worklet';
      pressed.set(-1);
    });
  const tap = Gesture.Tap()
    .runOnJS(GESTURE_JS)
    .maxDistance(10)
    .onEnd((e, ok) => {
      'worklet';
      if (ok) toJS(tapAt, e.x - PAD, e.y - PAD);
    });

  // The dial's geometry holds for the month; its colours follow the day. Each colour and width is one path.
  const ticks = useMemo(() => dialTicks(days), [days]);
  const chargeDays = new Set(ring.items.map((i) => i.day));
  const dueDays = new Set(ring.items.filter((i) => !i.paid).map((i) => i.day));
  const maxSpend = Math.max(0, ...spend);
  // A spending day's middle tick, up to today: its inner end reaches in by how much went out; a charge or payday keeps its own.
  const spendGeo = (day: number) => {
    const len = day <= todayDay ? spendTick(spend[day - 1] ?? 0, maxSpend) : 0;
    return len ? { r1: CHARGE.r2 - len, r2: CHARGE.r2 } : null;
  };
  const geo = (t: Tick) => (t.day === payday ? PAYDAY : t.k % 3 !== 1 ? TICK : chargeDays.has(t.day) ? CHARGE : (spendGeo(t.day) ?? TICK));
  const thick = (t: Tick) => geo(t) !== TICK;
  const stretch = (t: Tick) => payday !== null && t.day >= todayDay && t.day <= payday;
  const violet = (t: Tick) => t.day >= todayDay && (t.day === payday || (geo(t) === CHARGE && dueDays.has(t.day)));
  // Today's middle tick is drawn on its own (the marker), so every other path leaves it out.
  const isToday = (t: Tick) => t.day === todayDay && t.k % 3 === 1;
  const pick = (f: (t: Tick) => boolean) => segs(ticks.filter((t) => !isToday(t) && f(t)), geo);
  // Grey under everything (days gone by too, which colour in over it), the faint stretch to payday, due charges and payday.
  const greyThin = staticPath(
    pick((t) => !thick(t) && !(stretch(t) && !violet(t))),
    N,
  );
  const greyThick = staticPath(
    pick((t) => thick(t) && !violet(t)),
    N,
  );
  const stretchThin = staticPath(
    pick((t) => !thick(t) && stretch(t)),
    N,
  );
  const violetThick = staticPath(pick(violet), N);
  const pastThin = pick((t) => t.day < todayDay && !thick(t));
  const pastThick = pick((t) => t.day < todayDay && thick(t));
  // The marker reaches at least TODAY.r1 in, further when today's spending, a charge or payday reach further.
  const todayPath = staticPath(
    segs(ticks.filter(isToday), (t) => ({ r1: Math.min(TODAY.r1, geo(t).r1), r2: TODAY.r2 })),
    N,
  );
  // Days gone by, coloured in clockwise from 12 o'clock to today as the clock runs.
  const pastTo = () => {
    'worklet';
    return elapsedFrac * (reduce ? 1 : outFn(Math.min(1, clock.get() / SWEEP_MS)));
  };
  const pastThinD = useAnimatedProps(() => ({ d: ticksPath(pastThin, N, -1, pastTo(), 1) }));
  const pastThickD = useAnimatedProps(() => ({ d: ticksPath(pastThick, N, -1, pastTo(), 1) }));
  // The highlight: today to the scrubbed day either way, or the picked day; the last one stays drawn while it fades out.
  const hi = scrub !== null ? { from: Math.min(todayDay, scrub), to: Math.max(todayDay, scrub) } : picked !== null ? { from: picked, to: picked } : null;
  const [lastHi, setLastHi] = useState(hi);
  if (hi && (hi.from !== lastHi?.from || hi.to !== lastHi?.to)) setLastHi(hi);
  const range = hi ?? lastHi;
  const lit = (t: Tick) => range !== null && t.day >= range.from && t.day <= range.to;
  // Days to come in violet; days gone by (scrubbed back) in a fainter violet over their ink.
  const ahead = (t: Tick) => t.day >= todayDay;
  const hiThin = staticPath(
    pick((t) => lit(t) && ahead(t) && !thick(t)),
    N,
  );
  const hiThick = staticPath(
    pick((t) => lit(t) && ahead(t) && thick(t)),
    N,
  );
  const hiPastThin = staticPath(
    pick((t) => lit(t) && !ahead(t) && !thick(t)),
    N,
  );
  const hiPastThick = staticPath(
    pick((t) => lit(t) && !ahead(t) && thick(t)),
    N,
  );
  // Grows out from the middle as it fades in; reduced motion fades only.
  const hiStyle = useAnimatedStyle(() => ({ opacity: hiGrow.get(), transform: [{ scale: reduce ? 1 : 0.96 + 0.04 * hiGrow.get() }] }));
  // The pin turns about the dial's centre (drawn pointing at 12 o'clock); the entrance fades it in last.
  const pinStyle = useAnimatedStyle(() => ({
    opacity: reduce ? Math.min(1, clock.get() / FADE_MS) : Math.min(1, Math.max(0, (clock.get() - DOT.from) / DOT.ms)),
    transform: [{ rotate: `${pinTurn.get() * 360}deg` }],
  }));

  // Each plan's price rise and trial tag, so later pills step round earlier ones; none covers a logo.
  const placed = dialPills(
    spots,
    marks.map(({ f, size, rise, trial }) => ({ f, size, rise: rise !== null, trial: !!trial && trial.days <= 7 })),
  );
  const pills = marks.map(({ item, rise, trial }, i) => ({
    item,
    rise: rise === null ? null : { at: pillAt(placed.marks[i].rise), rise },
    trial: trial && trial.days <= 7 ? { at: pillAt(placed.marks[i].trial), trial } : null,
  }));
  const tick = { fill: 'none', strokeLinecap: 'round' } as const;

  return (
    // The stage runs PAD past the box on every side (Android drops touches outside a parent), so edge chips and the
    // outer scrub band get touches. Negative margins keep the gaps under the header and above the deck as they were.
    <View style={{ width: SIZE + 2 * PAD, height: SIZE + 2 * PAD, marginTop: -8, marginBottom: -PAD, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <GestureDetector gesture={Gesture.Race(pan, Gesture.Exclusive(hold, tap))}>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{ text: value }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            const next = (scrub ?? todayDay) + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
            scrubTo(next < 1 ? null : Math.min(days, next));
          }}
          style={{ position: 'absolute', inset: 0 }}>
          {/* The drawing keeps the box's coordinates. */}
          <View style={{ position: 'absolute', left: PAD, top: PAD, width: SIZE, height: SIZE }}>
            <Svg width={SIZE + 2 * PAD} height={SIZE + 2 * PAD} style={{ position: 'absolute', left: -PAD, top: -PAD }}>
              <Path d={greyThin} stroke={c.aBorder} strokeWidth={TICK.w} {...tick} />
              <Path d={greyThick} stroke={c.aBorder} strokeWidth={CHARGE.w} {...tick} />
              <Path d={stretchThin} stroke={c.aViolet} strokeOpacity={0.4} strokeWidth={TICK.w} {...tick} />
              <Path d={violetThick} stroke={c.aViolet} strokeWidth={CHARGE.w} {...tick} />
              {sweeping ? (
                <>
                  <AnimatedPath d="M0 0" animatedProps={pastThinD} stroke={c.aText} strokeWidth={TICK.w} {...tick} />
                  <AnimatedPath d="M0 0" animatedProps={pastThickD} stroke={c.aText} strokeWidth={CHARGE.w} {...tick} />
                </>
              ) : (
                <>
                  <Path d={staticPath(pastThin, N)} stroke={c.aText} strokeWidth={TICK.w} {...tick} />
                  <Path d={staticPath(pastThick, N)} stroke={c.aText} strokeWidth={CHARGE.w} {...tick} />
                </>
              )}
            </Svg>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -PAD, top: -PAD }, hiStyle]}>
              <Svg width={SIZE + 2 * PAD} height={SIZE + 2 * PAD}>
                <Path d={hiThin} stroke={c.aViolet} strokeWidth={TICK.w} {...tick} />
                <Path d={hiThick} stroke={c.aViolet} strokeWidth={CHARGE.w} {...tick} />
                <Path d={hiPastThin} stroke={c.aViolet} strokeOpacity={0.5} strokeWidth={TICK.w} {...tick} />
                <Path d={hiPastThick} stroke={c.aViolet} strokeOpacity={0.5} strokeWidth={CHARGE.w} {...tick} />
              </Svg>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -PAD, top: -PAD }, late]}>
              <Svg width={SIZE + 2 * PAD} height={SIZE + 2 * PAD}>
                {/* A trial's time left as a thin violet arc round its logo. */}
                {marks.map(({ item, size, place, trial }) => {
                  if (!trial) return null;
                  const p = place(size);
                  return <Arc key={item.sub.id} from={0} to={trial.frac} r={size / 2 + 3} width={2} color={c.aViolet} x={p.left + size / 2 + PAD} y={p.top + size / 2 + PAD} />;
                })}
              </Svg>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -PAD, top: -PAD }, late]}>
              <Svg width={SIZE + 2 * PAD} height={SIZE + 2 * PAD}>
                <Path d={todayPath} stroke={c.aViolet} strokeWidth={TODAY.w} {...tick} />
              </Svg>
            </Animated.View>
            {spots.map(({ item, size, place }, i) => {
              const on = item.sub.id === lifted;
              const edge = on || item === ring.next ? 2 : 1;
              return (
                <Chip
                  key={`${item.sub.id}-${item.day}`}
                  i={i}
                  on={on}
                  picked={picked === item.day}
                  pressed={pressed}
                  clock={clock}
                  reduce={reduce}
                  style={[place(size), { borderWidth: edge, borderColor: on ? c.aDanger : item === ring.next ? c.aViolet : c.aHairline, backgroundColor: '#FFFFFF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
                  <BrandIcon slug={item.sub.brand} label={item.sub.name} size={size - 2 * edge} outline="transparent" />
                </Chip>
              );
            })}
            {pills.map(({ item, rise, trial }) => (
              <Animated.View key={item.sub.id} pointerEvents="none" style={[{ position: 'absolute', inset: 0 }, late]}>
                {rise?.at && (
                  <View style={[rise.at, { backgroundColor: c.aDanger }]}>
                    <Text variant="body" color={c.aCanvas} numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>
                      ↑{cediShort(rise.rise)}
                    </Text>
                  </View>
                )}
                {trial?.at && (
                  <View style={[trial.at, { backgroundColor: c.aVioletSoft }]}>
                    <Text variant="body" color={c.aVioletText} numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>
                      Trial · {trial.trial.days} {trial.trial.days === 1 ? 'day' : 'days'}
                    </Text>
                  </View>
                )}
              </Animated.View>
            ))}
            {/* The pin over everything, so it reads as the handle: needle from the outer tick end, then the dot. */}
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0 }, pinStyle]}>
              <View style={{ position: 'absolute', left: MID - PIN.needle / 2, top: MID - PIN.r, width: PIN.needle, height: PIN.r - TODAY.r2, backgroundColor: c.aViolet }} />
              <View style={{ position: 'absolute', left: MID - PIN.dot / 2, top: MID - PIN.r - PIN.dot / 2, width: PIN.dot, height: PIN.dot, borderRadius: PIN.dot / 2, backgroundColor: c.aViolet, borderWidth: PIN.rim, borderColor: '#FFFFFF' }} />
            </Animated.View>
          </View>
        </View>
      </GestureDetector>
      {children}
    </View>
  );
}

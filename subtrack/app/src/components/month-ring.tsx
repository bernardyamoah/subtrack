import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedProps, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line } from 'react-native-svg';

import { BrandIcon } from '@/components/brand-icon';
import { Text } from '@/components/text';
import { recentRise } from '@/domain/history';
import { cedi, cediShort, ringDayLabel, type monthRing } from '@/domain/money';
import { DIAL, dialAt, dialPills, type Box } from '@/domain/rings';
import { trialLeft } from '@/domain/trials';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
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

const AnimatedLine = Animated.createAnimatedComponent(Line);
const out = Easing.bezier(...motion.easing.out);
// The first ring of an app open sweeps in (600ms, as the count-up) and its logos fade up 25ms apart, 250ms each.
// Later mounts (the eye flip, a currency change, a tab revisit) show it at rest.
let swept = false;
const SWEEP_MS = 600;
const STAGGER_MS = 25;
const LOGO_MS = 250;

type Ring = ReturnType<typeof monthRing>;
type Tick = { k: number; day: number; cos: number; sin: number };

/** Every tick's day and direction, clockwise from 12 o'clock; each day's middle tick sits on `(day - 0.5) / days`, as its logo. */
const dialTicks = (days: number): Tick[] =>
  Array.from({ length: days * 3 }, (_, k) => {
    const t = (2 * Math.PI * (k + 0.5)) / (days * 3) - Math.PI / 2;
    return { k, day: Math.floor(k / 3) + 1, cos: Math.cos(t), sin: Math.sin(t) };
  });
const tickLine = ({ cos, sin }: Tick, g: { r1: number; r2: number }) => ({ x1: O + g.r1 * cos, y1: O + g.r1 * sin, x2: O + g.r2 * cos, y2: O + g.r2 * sin });

/** A tick gone by, coloured in as the first ring's sweep passes it: tick `k` of the `n` past ones. */
function SweepTick({ tick, g, k, n, color, sweep, reduce }: { tick: Tick; g: typeof TICK; k: number; n: number; color: string; sweep: SharedValue<number>; reduce: boolean }) {
  const shown = useAnimatedProps(() => ({ strokeOpacity: reduce ? 1 : Math.min(1, Math.max(0, sweep.get() * n - k)) }));
  return <AnimatedLine {...tickLine(tick, g)} stroke={color} strokeWidth={g.w} strokeLinecap="round" animatedProps={shown} />;
}
type Item = Ring['items'][number];

/** A round thing centred on a circle of radius `r` (the thumb's by default) at a fraction of the way round from the top. */
const at = (frac: number, size: number, r = R) => ({ position: 'absolute' as const, borderRadius: 999, ...dialAt(frac, size, r) });
const pillAt = (b: Box | null): ViewStyle | null => b && { ...b, position: 'absolute', borderRadius: 999, alignItems: 'center', justifyContent: 'center' };

/** A stroke along a circle of radius `r` (the ring's, or one centred on `x`,`y`) from fraction `from` to `to`, clockwise from the top. */
function Arc({ from, to, r, width, color, x = O, y = O }: { from: number; to: number; r: number; width: number; color: string; x?: number; y?: number }) {
  const len = 2 * Math.PI * r;
  return <Circle cx={x} cy={y} r={r} stroke={color} strokeWidth={width} fill="none" strokeDasharray={[len * Math.max(0, to - from), len]} strokeDashoffset={-len * from} strokeLinecap="round" transform={`rotate(-90 ${x} ${y})`} />;
}

/**
 * A logo that lifts (scale 1.25 in 150ms) while its plan is previewed, and on the first ring fades up from 0.95 as
 * `clock` (ms) passes its turn `i`. Reduced motion: no lift, no scale, the fade stays.
 */
function Lift({ on, i, clock, style, children }: { on: boolean; i: number; clock: SharedValue<number>; style: ViewStyle[]; children?: ReactNode }) {
  const reduce = useReducedMotion();
  const lifted = useDerivedValue(() => withTiming(on && !reduce ? 1.25 : 1, { duration: 150 }), [on, reduce]);
  const lift = useAnimatedStyle(() => {
    const x = Math.min(1, Math.max(0, (clock.get() - i * STAGGER_MS) / LOGO_MS));
    const t = 1 - (1 - x) ** 3; // ease-out
    return { opacity: t, transform: [{ scale: lifted.get() * (reduce ? 1 : 0.95 + 0.05 * t) }] };
  });
  return <Animated.View style={[...style, lift]}>{children}</Animated.View>;
}

type Props = {
  ring: Ring;
  label: string;
  /** Screen readers hear this as the ring's value: the centre figure. */
  value: string;
  /** The scrubbed day, or null. */
  scrub: number | null;
  onScrub: (day: number | null) => void;
  /** The previewed plan's id: its logos lift with a danger edge. */
  lifted: string | null;
  onLongPressPlan: (id: string) => void;
  /** Payday's day this month, when it's still to come. */
  payday: number | null;
  children: ReactNode;
};

/**
 * Home's one loud element: the month as a dial of ticks, three a day. Ticks gone by are dark, today's violet
 * dot sits just outside, a charge day's tick is longer (violet while due); each charge's logo orbits outside on
 * its day (the next one larger with a violet edge; more on the same day step clockwise). A recent price rise shows as a red notch beside the logo; a trial gets a violet arc of the time left
 * round its logo, and a tag in its last week. Pills sit outside the ring or step along it, never over the centre. Dragging along the ring scrubs ahead through the month; a long press on a logo previews cancelling
 * it. The drawing is one adjustable element; `children` go in the middle and stay focusable on their own.
 */
export function MonthRing({ ring, label, value, scrub, onScrub, lifted, onLongPressPlan, payday, children }: Props) {
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const { days, elapsedFrac } = ring;
  // 0 to 1 over the sweep, and a linear ms clock for the logos' stagger; both start at rest after the first ring.
  const [first] = useState(() => !swept);
  const clockEnd = LOGO_MS + STAGGER_MS * Math.max(0, ring.items.length);
  const sweep = useSharedValue(first ? 0 : 1);
  const clock = useSharedValue(first ? 0 : 99999);
  useEffect(() => {
    swept = true;
    if (!first) return;
    sweep.set(withTiming(1, { duration: SWEEP_MS, easing: out }));
    clock.set(withTiming(clockEnd, { duration: clockEnd, easing: Easing.linear }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const late = useAnimatedStyle(() => ({ opacity: sweep.get() }));
  const todayDay = Math.round(elapsedFrac * days + 0.5);
  const frac = (day: number) => (day - 0.5) / days;

  // Where every logo sits, for drawing and for finding the one under a long press.
  const seen = new Map<number, number>();
  const spots = ring.items.map((item) => {
    const size = item === ring.next ? 32 : 26;
    // A second charge on the same day steps clockwise along the orbit by a chip, a third by two, so none hides another.
    const nth = seen.get(item.day) ?? 0;
    seen.set(item.day, nth + 1);
    const f = frac(item.day) + (nth * (size + 4)) / (2 * Math.PI * ORBIT);
    return { item, size, f, r: ORBIT, place: (px: number) => at(f, px, ORBIT) };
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

  // A tapped day, shown as a scrub would be until another tap, a tap off the dial, or 4s.
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => {
    if (picked === null) return;
    const t = setTimeout(() => setPicked(null), 4000);
    return () => clearTimeout(t);
  }, [picked]);
  // A cancel preview (from the dial or an Up next row) takes over from a tapped day: reset while rendering, as React advises.
  const [seenLifted, setSeenLifted] = useState(lifted);
  if (lifted !== seenLifted) {
    setSeenLifted(lifted);
    if (lifted) setPicked(null);
  }
  const charged = (day: number) => ring.items.some((i) => i.day === day);
  const dayTip = (day: number) => {
    const on = ring.items.filter((i) => i.day === day);
    return [ringDayLabel(ring, day), ...(on.length ? on.map((i: Item) => `${i.sub.name} ${cedi(i.amount)}`) : ['Nothing due'])].join(' · ');
  };

  // One haptic per day crossed: payday confirms, a charge day ticks, a plain day is a light selection.
  // `quiet` on a drag's first day, where the grab is the only pulse.
  const scrubTo = (day: number | null, quiet = false) => {
    if (day !== null && !quiet) (day === payday ? haptic.confirm : ring.items.some((i) => !i.paid && i.day === day) ? haptic.tick : haptic.select)();
    onScrub(day);
  };
  const startScrub = () => {
    haptic.grab();
    setPicked(null);
  };
  const endScrub = () => {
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
    setPicked(null);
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
      setPicked(null);
      return;
    }
    (charged(day) ? haptic.tick : haptic.nudge)();
    setPicked(day);
    AccessibilityInfo.announceForAccessibility(dayTip(day));
  };

  const last = useSharedValue(0);
  const dayAt = (x: number, y: number) => {
    'worklet';
    const turn = ((Math.atan2(y - O, x - O) + Math.PI / 2) / (2 * Math.PI) + 1) % 1;
    const day = Math.min(days, Math.max(todayDay, Math.floor(turn * days) + 1));
    // Crossing 12 o'clock jumps half the month: backwards past today holds at today, forwards past the end holds at the end.
    const prev = last.get();
    return prev > 0 && Math.abs(day - prev) > days / 2 ? (day > prev ? todayDay : days) : day;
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
    .onUpdate((e) => {
      'worklet';
      const day = dayAt(e.x, e.y);
      const prev = last.get();
      if (day === prev) return;
      last.set(day);
      toJS(scrubTo, day, prev === 0);
    })
    .onStart(() => {
      'worklet';
      toJS(startScrub);
    })
    .onFinalize(() => {
      'worklet';
      if (!last.get()) return;
      last.set(0);
      toJS(endScrub);
    });
  const hold = Gesture.LongPress()
    .runOnJS(GESTURE_JS)
    .minDuration(400)
    .onStart((e) => {
      'worklet';
      toJS(pressAt, e.x - PAD, e.y - PAD);
    });
  const tap = Gesture.Tap()
    .runOnJS(GESTURE_JS)
    .maxDistance(10)
    .onEnd((e, ok) => {
      'worklet';
      if (ok) toJS(tapAt, e.x - PAD, e.y - PAD);
    });

  // The dial's geometry holds for the month; its colours follow the day.
  const ticks = useMemo(() => dialTicks(days), [days]);
  const chargeDays = new Set(ring.items.map((i) => i.day));
  const dueDays = new Set(ring.items.filter((i) => !i.paid).map((i) => i.day));
  const geo = (t: Tick) => (t.day === payday ? PAYDAY : t.k % 3 === 1 && chargeDays.has(t.day) ? CHARGE : TICK);
  const past = ticks.filter((t) => t.day < todayDay);
  const toPayday = (t: Tick) => payday !== null && t.day >= todayDay && t.day <= payday;

  // A scrub wins over a tapped day.
  const shown = scrub ?? picked;
  const scrubbed = shown === null ? [] : ring.items.filter((i) => i.day === shown);
  const thumb = shown === null ? null : at(frac(shown), 46);
  const tip = shown === null ? '' : dayTip(shown);
  const lit = (t: Tick) => (scrub !== null ? t.day >= todayDay && t.day <= scrub : t.day === picked);
  const TIP_W = 240;

  // Each plan's price rise and trial tag, so later pills step round earlier ones; none covers a logo.
  const placed = dialPills(spots, marks.map(({ f, size, rise, trial }) => ({ f, size, rise: rise !== null, trial: !!trial && trial.days <= 7 })));
  const pills = marks.map(({ item, rise, trial }, i) => ({
    item,
    rise: rise === null ? null : { at: pillAt(placed.marks[i].rise), rise },
    trial: trial && trial.days <= 7 ? { at: pillAt(placed.marks[i].trial), trial } : null,
  }));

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
            const next = (scrub ?? todayDay - 1) + (e.nativeEvent.actionName === 'increment' ? 1 : -1);
            scrubTo(next < todayDay ? null : Math.min(days, next));
          }}
          style={{ position: 'absolute', inset: 0 }}>
          {/* The drawing keeps the box's coordinates. */}
          <View style={{ position: 'absolute', left: PAD, top: PAD, width: SIZE, height: SIZE }}>
            <Svg width={SIZE + 2 * PAD} height={SIZE + 2 * PAD} style={{ position: 'absolute', left: -PAD, top: -PAD }}>
              {/* Days gone by start grey and colour in under the sweep; the stretch to payday is a faint violet. */}
              {ticks.map((t) => {
                const g = geo(t);
                const color = t.day >= todayDay && ((g === CHARGE && dueDays.has(t.day)) || g === PAYDAY || toPayday(t)) ? c.aViolet : c.aBorder;
                return <Line key={t.k} {...tickLine(t, g)} stroke={color} strokeOpacity={g === TICK && toPayday(t) ? 0.4 : 1} strokeWidth={g.w} strokeLinecap="round" />;
              })}
              {past.map((t) => (
                <SweepTick key={t.k} tick={t} g={geo(t)} k={t.k} n={past.length} color={c.aText} sweep={sweep} reduce={reduce} />
              ))}
            </Svg>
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
            {/* Between the dial and the logos, drawn under them so a logo due today stays whole. */}
            <Animated.View style={[at(elapsedFrac, 8, 136), { backgroundColor: c.aViolet }, late]} />
            {spots.map(({ item, size, place }, i) => {
              const on = item.sub.id === lifted;
              const edge = on || item === ring.next ? 2 : 1;
              return (
                <Lift key={`${item.sub.id}-${item.day}`} on={on} i={i} clock={clock} style={[place(size), { borderWidth: edge, borderColor: on ? c.aDanger : item === ring.next ? c.aViolet : c.aHairline, backgroundColor: '#FFFFFF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
                  <BrandIcon slug={item.sub.brand} label={item.sub.name} size={size - 2 * edge} outline="transparent" />
                </Lift>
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
            {shown !== null && thumb && (
              <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(150)} pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
                <Svg width={SIZE + 2 * PAD} height={SIZE + 2 * PAD} style={{ position: 'absolute', left: -PAD, top: -PAD }}>
                  {ticks.map((t) => (lit(t) ? <Line key={t.k} {...tickLine(t, geo(t))} stroke={c.aViolet} strokeWidth={geo(t).w} strokeLinecap="round" /> : null))}
                </Svg>
                <View style={[thumb, { backgroundColor: c.aCanvas, borderWidth: 4, borderColor: c.aViolet, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
                  {scrubbed[0] && (
                    <View style={{ width: 32, height: 32, borderRadius: 16, overflow: 'hidden' }}>
                      <BrandIcon slug={scrubbed[0].sub.brand} label={scrubbed[0].sub.name} size={32} outline="transparent" />
                    </View>
                  )}
                </View>
                {/* Above the thumb, or below it near the top; kept within 24 of the ring's sides. */}
                <View style={{ position: 'absolute', width: TIP_W, alignItems: 'center', left: Math.min(SIZE + 24 - TIP_W, Math.max(-24, thumb.left + 23 - TIP_W / 2)), top: thumb.top < 40 ? thumb.top + 52 : thumb.top - 34 }}>
                  <View style={{ height: 28, paddingHorizontal: 12, borderRadius: 999, backgroundColor: c.aInk, justifyContent: 'center' }}>
                    <Text variant="body" color={c.aOnInk} numberOfLines={1} style={{ fontSize: 12, lineHeight: 16 }}>
                      {tip}
                    </Text>
                  </View>
                </View>
              </Animated.View>
            )}
          </View>
        </View>
      </GestureDetector>
      {children}
    </View>
  );
}

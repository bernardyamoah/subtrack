import { Fragment, useEffect, useState, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeOut, useAnimatedProps, useAnimatedStyle, useDerivedValue, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';

import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { recentRise } from '@/domain/history';
import { cedi, cediShort, ringDayLabel, type monthRing } from '@/domain/money';
import { trialLeft } from '@/domain/trials';
import { GESTURE_JS, toJS } from '@/lib/gesture-thread';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/theme';
import { motion } from '@/theme/tokens';

const SIZE = 300;
const STROKE = 15;
const R = (SIZE - STROKE) / 2; // 142.5, the stroke's centreline
const MID = SIZE / 2;
// The drawing runs PAD past the ring so the payday span can sit just outside the track.
const PAD = 16;
const O = MID + PAD;

const LEN = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const out = Easing.bezier(...motion.easing.out);
// The first ring of an app open sweeps in (600ms, as the count-up) and its logos fade up 25ms apart, 250ms each.
// Later mounts (the eye flip, a currency change, a tab revisit) show it at rest.
let swept = false;
const SWEEP_MS = 600;
const STAGGER_MS = 25;
const LOGO_MS = 250;

type Ring = ReturnType<typeof monthRing>;
type Item = Ring['items'][number];

/** A round thing centred on a circle of radius `r` (the stroke's centreline by default) at a fraction of the way round from the top. */
const at = (frac: number, size: number, r = R) => {
  const t = 2 * Math.PI * frac - Math.PI / 2;
  return { position: 'absolute' as const, left: MID + r * Math.cos(t) - size / 2, top: MID + r * Math.sin(t) - size / 2, width: size, height: size, borderRadius: 999 };
};

/** A stroke along a circle of radius `r` (the ring's, or one centred on `x`,`y`) from fraction `from` to `to`, clockwise from the top. */
function Arc({ from, to, r, width, color, x = O, y = O }: { from: number; to: number; r: number; width: number; color: string; x?: number; y?: number }) {
  const len = 2 * Math.PI * r;
  return <Circle cx={x} cy={y} r={r} stroke={color} strokeWidth={width} fill="none" strokeDasharray={[len * Math.max(0, to - from), len]} strokeDashoffset={-len * from} strokeLinecap="round" transform={`rotate(-90 ${x} ${y})`} />;
}

type Box = { left: number; top: number; width: number; height: number };
// The centre figure's column, which no pill may cover.
const CENTRE: Box = { left: 40, top: 70, width: 220, height: 160 };
const hits = (a: Box, b: Box) => a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
// On a 360dp screen: 30 spare beside the ring, a little above it, nothing below it (the deck sits there).
const onScreen = (b: Box) => b.left > -26 && b.left + b.width < SIZE + 26 && b.top > -8 && b.top + b.height <= SIZE;

/**
 * Where a 24-high pill `w` wide goes for a thing at a fraction of the way round: at radius `out`, else beside it
 * along the ring (radius `r`, `step` either way), whichever first stays on screen, off the centre and clear of
 * pills already `taken`. Null when none fits: the pill is dropped.
 */
function placePill(frac: number, w: number, out: number, r: number, step: number, taken: Box[]): (Box & ViewStyle) | null {
  const t = 2 * Math.PI * frac - Math.PI / 2;
  const box = (x: number, y: number) => ({ left: x - w / 2, top: y - 12, width: w, height: 24 });
  const tries = [box(MID + out * Math.cos(t), MID + out * Math.sin(t)), ...[1, -1].map((d) => box(MID + r * Math.cos(t) - d * step * Math.sin(t), MID + r * Math.sin(t) + d * step * Math.cos(t)))];
  const b = tries.find((x) => onScreen(x) && !hits(x, CENTRE) && !taken.some((y) => hits(x, y)));
  if (!b) return null;
  taken.push(b);
  return { ...b, position: 'absolute', borderRadius: 999, alignItems: 'center', justifyContent: 'center' };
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
 * Home's one loud element: the month as a ring. The dark arc is the month gone by, ending on today's violet
 * dot; each charge sits on its day as a logo (the next one large on a violet halo; more on the same day fan
 * inward). A recent price rise shows as a red notch beside the logo; a trial gets a violet arc of the time left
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
  const elapsedArc = useAnimatedProps(() => ({ strokeDashoffset: LEN * (1 - elapsedFrac * (reduce ? 1 : sweep.get())) }));
  const late = useAnimatedStyle(() => ({ opacity: sweep.get() }));
  const todayDay = Math.round(elapsedFrac * days + 0.5);
  const frac = (day: number) => (day - 0.5) / days;

  // Where every logo sits, for drawing and for finding the one under a long press.
  const seen = new Map<number, number>();
  const spots = ring.items.map((item) => {
    const size = item === ring.next ? 40 : item.paid ? 22 : 28;
    // A second charge on the same day steps in by its size, a third by two, so none hides another and none leaves the screen.
    const nth = seen.get(item.day) ?? 0;
    seen.set(item.day, nth + 1);
    const r = R - nth * size;
    return { item, size, r, place: (px: number) => at(frac(item.day), px, r) };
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

  const scrubTo = (day: number | null) => {
    if (day !== null && ring.items.some((i) => !i.paid && i.day === day)) haptic.select();
    onScrub(day);
  };
  const pressAt = (x: number, y: number) => {
    const hit = spots.find(({ size, place }) => {
      const p = place(size);
      return Math.hypot(x - p.left - size / 2, y - p.top - size / 2) <= size / 2 + 6;
    });
    if (hit) onLongPressPlan(hit.item.sub.id);
  };

  const last = useSharedValue(0);
  const dayAt = (x: number, y: number) => {
    'worklet';
    const turn = ((Math.atan2(y - MID, x - MID) + Math.PI / 2) / (2 * Math.PI) + 1) % 1;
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
      const d = Math.hypot(t.x - MID, t.y - MID);
      if (d < R - 32 || d > R + 24) manager.fail();
    })
    .onUpdate((e) => {
      'worklet';
      const day = dayAt(e.x, e.y);
      if (day === last.get()) return;
      last.set(day);
      toJS(scrubTo, day);
    })
    .onFinalize(() => {
      'worklet';
      if (!last.get()) return;
      last.set(0);
      toJS(scrubTo, null);
    });
  const hold = Gesture.LongPress()
    .runOnJS(GESTURE_JS)
    .minDuration(400)
    .onStart((e) => {
      'worklet';
      toJS(pressAt, e.x, e.y);
    });

  const scrubbed = scrub === null ? [] : ring.items.filter((i) => i.day === scrub);
  const thumb = scrub === null ? null : at(frac(scrub), 46);
  const tip = scrub === null ? '' : [ringDayLabel(ring, scrub), ...scrubbed.map((i: Item) => `${i.sub.name} ${cedi(i.amount)}`)].join(' · ');
  const TIP_W = 240;

  // Payday first, then each plan's price rise and trial tag, so later pills step round earlier ones.
  const taken: Box[] = [];
  const pill = payday === null ? null : placePill(frac(payday), 84, R + 30, R, 48, taken);
  const pills = marks.map(({ item, size, r, rise, trial }) => {
    const reach = size / 2 + 6;
    return {
      item,
      rise: rise === null ? null : { at: placePill(frac(item.day), 56, r + reach + 12, r, reach + 28, taken), rise },
      trial: trial && trial.days <= 7 ? { at: placePill(frac(item.day), 92, r + reach + 12, r, reach + 46, taken), trial } : null,
    };
  });

  return (
    <View style={{ width: SIZE, height: SIZE, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' }}>
      <GestureDetector gesture={Gesture.Race(pan, hold)}>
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
          <Svg width={SIZE + 2 * PAD} height={SIZE + 2 * PAD} style={{ position: 'absolute', left: -PAD, top: -PAD }}>
            <Circle cx={O} cy={O} r={R} stroke={c.aFill} strokeWidth={STROKE} fill="none" />
            <AnimatedCircle cx={O} cy={O} r={R} stroke={c.aText} strokeWidth={STROKE} fill="none" strokeDasharray={[LEN, LEN]} strokeLinecap="round" transform={`rotate(-90 ${O} ${O})`} animatedProps={elapsedArc} />
          </Svg>
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -PAD, top: -PAD }, late]}>
          <Svg width={SIZE + 2 * PAD} height={SIZE + 2 * PAD}>
            {payday !== null && <Arc from={elapsedFrac} to={frac(payday)} r={R + STROKE / 2 + 6} width={6} color={c.aVioletSoft} />}
            {/* A trial's time left as a thin violet arc round its logo. */}
            {marks.map(({ item, size, place, trial }) => {
              if (!trial) return null;
              const p = place(size);
              // Outside the next charge's 54px halo, which is drawn over this layer.
              return <Arc key={item.sub.id} from={0} to={trial.frac} r={(item === ring.next ? 27 : size / 2) + 3} width={2} color={c.aViolet} x={p.left + size / 2 + PAD} y={p.top + size / 2 + PAD} />;
            })}
          </Svg>
          </Animated.View>
          {spots.map(({ item, size, place }, i) => {
            const on = item.sub.id === lifted;
            return (
              <Fragment key={`${item.sub.id}-${item.day}`}>
                {item === ring.next && <Lift on={false} i={i} clock={clock} style={[place(54), { backgroundColor: c.aVioletSoft }]} />}
                <Lift on={on} i={i} clock={clock} style={[place(size), { borderWidth: 3, borderColor: on ? c.aDanger : c.aCanvas, backgroundColor: '#FFFFFF', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }]}>
                  <BrandIcon slug={item.sub.brand} label={item.sub.name} size={size - 6} outline="transparent" />
                </Lift>
              </Fragment>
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
          {/* On the track's inner edge, so a logo due today stays visible. */}
          <Animated.View style={[at(elapsedFrac, 18, R - 14), { borderWidth: 3, borderColor: c.aCanvas, backgroundColor: c.aViolet }, late]} />
          {pill && (
            <Animated.View style={[pill, { backgroundColor: c.aViolet, flexDirection: 'row', gap: 4 }, late]}>
              <Icon ios="wallet.pass" android="account_balance_wallet" size={14} color={c.aOnViolet} />
              <Text variant="body" color={c.aOnViolet} style={{ fontSize: 12, lineHeight: 16 }}>
                Payday
              </Text>
            </Animated.View>
          )}
          {scrub !== null && thumb && (
            <Animated.View entering={FadeIn.duration(120)} exiting={FadeOut.duration(150)} pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
              <Svg width={SIZE + 2 * PAD} height={SIZE + 2 * PAD} style={{ position: 'absolute', left: -PAD, top: -PAD }}>
                <Arc from={elapsedFrac} to={frac(scrub)} r={R} width={STROKE} color={c.aViolet} />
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
      </GestureDetector>
      {children}
    </View>
  );
}

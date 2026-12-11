import { Image } from 'expo-image';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { useTheme } from '@/theme/theme';

/**
 * "Stack", the app icon's stack with a face (DESIGN.md › Mascot and sprites). One pose per mood:
 * wave (hello), celebrate (good things), searching (looking), sleepy (quiet), sad (something's gone).
 * The still poses are the approved PNGs from design/mascot/png; the entrance is drawn from the same SVGs.
 */
const stills = {
  light: {
    wave: require('@/assets/images/mascot-wave.png'),
    celebrate: require('@/assets/images/mascot-celebrate.png'),
    searching: require('@/assets/images/mascot-searching.png'),
    sleepy: require('@/assets/images/mascot-sleepy.png'),
    sad: require('@/assets/images/mascot-sad.png'),
  },
  dark: {
    wave: require('@/assets/images/mascot-wave-dark.png'),
    celebrate: require('@/assets/images/mascot-celebrate-dark.png'),
    searching: require('@/assets/images/mascot-searching-dark.png'),
    sleepy: require('@/assets/images/mascot-sleepy-dark.png'),
    sad: require('@/assets/images/mascot-sad-dark.png'),
  },
};
export type MascotState = keyof typeof stills.light;

/**
 * One size scale, picked by the space the mascot fills: sm 64 sits inline in a row beside text,
 * md 120 fills an empty section of a busier screen, lg 160 is for a celebration or a sheet,
 * xl 220 is for when the whole screen is the empty state. Drawn on a 220 grid. Below 64, use a glyph.
 */
export const mascotSizes = { sm: 64, md: 120, lg: 160, xl: 220 } as const;
export type MascotSize = keyof typeof mascotSizes;

// ── Colours (DESIGN.md › Mascot and sprites) ─────────────────────────────────────────────────────
type Tone = { card: string; edge?: string; near: string; far: string; confettiInk: string };
const tones: Record<'light' | 'dark', Tone> = {
  light: { card: '#151517', near: '#8F8F8E', far: '#CFCFCD', confettiInk: '#151517' },
  dark: { card: '#1F1F23', edge: '#2E2E33', near: '#B0B0AE', far: '#4F4F4F', confettiInk: '#F5F5F2' },
};
const FACE = '#F5F5F2';
const TRACK = '#4A4A4F';
// The Aave violet (aViolet), the mark's bar colour, where the Ink mascot had the yellow sun.
const SUN = '#998EFF';

// ── The entrance: one clock, every part reads its own rows from it ───────────────────────────────
const OUT = Easing.bezierFn(0.23, 1, 0.32, 1);
const IN_OUT = Easing.bezierFn(0.77, 0, 0.175, 1);
type Seg = { from: number; to: number; at: number; ms: number; out?: boolean };
type Tracks = { opacity?: Seg[]; x?: Seg[]; y?: Seg[]; rotate?: Seg[]; scaleY?: Seg[] };
type Layer = { key: string; art: ReactNode; pivot?: [number, number]; tracks?: Tracks };

/** One row of the motion table: from → to over `ms`, starting `at`; `out` picks ease.out, else ease.inOut. */
const seg = (from: number, to: number, ms: number, at: number, out = true): Seg => ({ from, to, ms, at, out });

function sample(t: number, segs: Seg[] | undefined, rest: number) {
  'worklet';
  if (!segs || segs.length === 0) return rest;
  let v = segs[0].from;
  for (const s of segs) {
    if (t < s.at) break;
    const p = Math.min(1, (t - s.at) / s.ms);
    v = s.from + (s.to - s.from) * (s.out ? OUT(p) : IN_OUT(p));
  }
  return v;
}

/** The front card: ink in both modes, with the 2 px edge on the dark canvas. */
function Card({ tone, y = 76 }: { tone: Tone; y?: number }) {
  return tone.edge ? (
    <Rect x={31} y={y + 1} width={158} height={104} rx={25} fill={tone.card} stroke={tone.edge} strokeWidth={2} />
  ) : (
    <Rect x={30} y={y} width={160} height={106} rx={26} fill={tone.card} />
  );
}

/** Every pose as layers, back to front, on the 220 grid. Each still pose is where every row ends. */
function layersOf(state: MascotState, tone: Tone): { ms: number; layers: Layer[] } {
  switch (state) {
    case 'wave':
      return {
        ms: 600,
        layers: [
          { key: 'far', art: <Rect x={42} y={60} width={136} height={96} rx={22} fill={tone.far} /> },
          {
            key: 'hand',
            art: <Rect x={110} y={36} width={80} height={56} rx={14} transform="rotate(-24 150 64)" fill={tone.near} />,
            pivot: [124.85, 105.85],
            tracks: { rotate: [seg(16, 0, 200, 0), seg(0, 10, 160, 200, false), seg(10, 0, 240, 360, false)] },
          },
          {
            key: 'arcs',
            art: (
              <>
                <Path fill="none" d="M194.4 26.7A58 58 0 0 1 206.7 51.9" stroke={tone.near} strokeWidth={6} strokeLinecap="round" />
                <Path fill="none" d="M206.4 26A68 68 0 0 1 214.7 43" stroke={tone.near} strokeWidth={6} strokeLinecap="round" />
              </>
            ),
            tracks: { opacity: [seg(0, 1, 150, 100)] },
          },
          {
            key: 'face',
            art: (
              <>
                <Card tone={tone} />
                <Rect x={74} y={96} width={18} height={28} rx={9} fill={FACE} />
                <Rect x={128} y={96} width={18} height={28} rx={9} fill={FACE} />
                <Path fill="none" d="M62 144Q110 166 158 144" stroke={TRACK} strokeWidth={12} strokeLinecap="round" />
                <Path fill="none" d="M62 144Q91.76 157.64 121.52 154.37" stroke={SUN} strokeWidth={12} strokeLinecap="round" />
              </>
            ),
          },
        ],
      };
    case 'celebrate': {
      const bit = (key: string, art: ReactNode, at: number): Layer => ({ key, art, tracks: { y: [seg(-14, 0, 260, at)], opacity: [seg(0, 1, 160, at)] } });
      return {
        ms: 600,
        layers: [
          { key: 'ground', art: <Rect x={70} y={202} width={80} height={8} rx={4} fill={tone.far} />, tracks: { opacity: [seg(0, 1, 200, 60)] } },
          {
            key: 'left',
            art: <Rect x={20} y={15} width={68} height={46} rx={12} transform="rotate(-14 54 38)" fill={tone.near} />,
            pivot: [54, 38],
            tracks: { x: [seg(18, 0, 280, 0)], y: [seg(46, 0, 280, 0)], rotate: [seg(14, 0, 280, 0)] },
          },
          {
            key: 'right',
            art: <Rect x={131} y={13} width={62} height={42} rx={11} transform="rotate(18 162 34)" fill={tone.far} />,
            pivot: [162, 34],
            tracks: { x: [seg(-14, 0, 280, 40)], y: [seg(50, 0, 280, 40)], rotate: [seg(-18, 0, 280, 40)] },
          },
          bit('square', <Rect x={103} y={18} width={12} height={12} rx={3} transform="rotate(18 109 24)" fill={SUN} />, 160),
          bit('inkPill', <Rect x={101} y={46} width={6} height={16} rx={3} transform="rotate(-30 104 54)" fill={tone.confettiInk} />, 290),
          bit('pill', <Rect x={202} y={52} width={6} height={16} rx={3} transform="rotate(24 205 60)" fill={SUN} />, 200),
          bit('dot', <Circle cx={13} cy={80} r={5} fill={SUN} />, 250),
          bit('greyDot', <Circle cx={127} cy={62} r={4} fill={tone.near} />, 340),
          {
            key: 'face',
            art: (
              <>
                <Card tone={tone} y={78} />
                <Path fill="none" d="M72 120Q83 100 94 120" stroke={FACE} strokeWidth={8} strokeLinecap="round" />
                <Path fill="none" d="M126 120Q137 100 148 120" stroke={FACE} strokeWidth={8} strokeLinecap="round" />
                <Path fill="none" d="M62 142Q110 174 158 142" stroke={SUN} strokeWidth={12} strokeLinecap="round" />
              </>
            ),
            tracks: { y: [seg(8, 0, 240, 0)] },
          },
        ],
      };
    }
    case 'searching':
      return {
        ms: 500,
        layers: [
          {
            key: 'body',
            art: (
              <>
                <Rect x={70} y={44} width={112} height={96} rx={18} fill={tone.far} />
                <Rect x={50} y={60} width={136} height={96} rx={22} fill={tone.near} />
                {tone.edge ? (
                  <Rect x={31} y={77} width={158} height={104} rx={25} fill={tone.card} stroke={tone.edge} strokeWidth={2} />
                ) : (
                  <Rect x={30} y={76} width={160} height={106} rx={26} fill={tone.card} />
                )}
              </>
            ),
          },
          {
            key: 'eyes',
            art: (
              <>
                <Rect x={82} y={96} width={18} height={28} rx={9} fill={FACE} />
                <Rect x={137} y={95} width={20} height={30} rx={10} fill={FACE} />
              </>
            ),
            tracks: { x: [seg(0, -7, 220, 0, false), seg(-7, 0, 280, 220, false)] },
          },
          {
            key: 'lens',
            art: (
              <>
                <Circle cx={146} cy={110} r={21} stroke={FACE} strokeWidth={8} />
                <Path fill="none" d="M164 128L175 139" stroke={FACE} strokeWidth={12} strokeLinecap="round" />
                <Path fill="none" d="M62 156H146" stroke={TRACK} strokeWidth={12} strokeLinecap="round" />
              </>
            ),
          },
          { key: 'chunk', art: <Path fill="none" d="M90 156H120" stroke={SUN} strokeWidth={12} strokeLinecap="round" />, tracks: { x: [seg(-28, 0, 500, 0, false)] } },
        ],
      };
    case 'sleepy':
      return {
        ms: 640,
        layers: [
          {
            key: 'zSmall',
            art: <Path fill="none" d="M152 40H164L152 54H164" stroke={tone.near} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />,
            tracks: { y: [seg(6, 0, 200, 340)], opacity: [seg(0, 1, 200, 340)] },
          },
          {
            key: 'zBig',
            art: <Path fill="none" d="M176 18H194L176 40H194" stroke={tone.near} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />,
            tracks: { y: [seg(6, 0, 200, 440)], opacity: [seg(0, 1, 200, 440)] },
          },
          {
            key: 'body',
            art: (
              <>
                <Rect x={42} y={60} width={136} height={96} rx={22} fill={tone.far} />
                <Card tone={tone} />
                <Path fill="none" d="M94 131H126" stroke={TRACK} strokeWidth={12} strokeLinecap="round" />
                <Path fill="none" d="M94 131H98" stroke={SUN} strokeWidth={12} strokeLinecap="round" />
              </>
            ),
          },
          {
            key: 'open',
            art: (
              <>
                <Rect x={74} y={96} width={18} height={28} rx={9} fill={FACE} />
                <Rect x={128} y={96} width={18} height={28} rx={9} fill={FACE} />
              </>
            ),
            pivot: [110, 110],
            tracks: { scaleY: [seg(1, 0.2, 180, 120, false)], opacity: [seg(1, 0, 100, 260)] },
          },
          {
            key: 'shut',
            art: (
              <>
                <Path fill="none" d="M73 106Q83 116 93 106" stroke={FACE} strokeWidth={8} strokeLinecap="round" />
                <Path fill="none" d="M127 106Q137 116 147 106" stroke={FACE} strokeWidth={8} strokeLinecap="round" />
              </>
            ),
            tracks: { opacity: [seg(0, 1, 120, 260)] },
          },
          { key: 'blanket', art: <Rect x={22} y={148} width={176} height={42} rx={18} fill={tone.near} />, tracks: { y: [seg(-10, 0, 300, 0)] } },
        ],
      };
    case 'sad':
      return {
        ms: 520,
        layers: [
          {
            key: 'outline',
            art: <Path fill="none" d="M54 63V62A18 18 0 0 1 72 44H148A18 18 0 0 1 166 62V63" stroke={tone.near} strokeWidth={6} strokeLinecap="round" strokeDasharray="0.01 12" />,
            tracks: { opacity: [seg(0, 1, 240, 160)] },
          },
          {
            key: 'farCard',
            art: <Rect x={54} y={44} width={112} height={96} rx={18} fill={tone.far} />,
            tracks: { y: [seg(0, -10, 300, 0)], opacity: [seg(1, 0, 300, 0)] },
          },
          {
            key: 'body',
            art: (
              <>
                <Rect x={42} y={60} width={136} height={96} rx={22} fill={tone.near} />
                <Card tone={tone} />
                <Rect x={74} y={100} width={18} height={28} rx={9} fill={FACE} />
                <Rect x={128} y={100} width={18} height={28} rx={9} fill={FACE} />
              </>
            ),
          },
          {
            key: 'lids',
            art: (
              <>
                <Path d="M68 96H98V105L68 117Z" fill={tone.card} />
                <Path d="M152 96H122V105L152 117Z" fill={tone.card} />
              </>
            ),
            tracks: { y: [seg(-16, 0, 260, 260, false)] },
          },
          {
            key: 'flatBar',
            art: (
              <>
                <Path fill="none" d="M78 152H142" stroke={TRACK} strokeWidth={12} strokeLinecap="round" />
                <Path fill="none" d="M78 152H104" stroke={SUN} strokeWidth={12} strokeLinecap="round" />
              </>
            ),
            tracks: { y: [seg(0, 5, 220, 200, false)], opacity: [seg(1, 0, 220, 200, false)] },
          },
          {
            key: 'frown',
            art: (
              <>
                <Path fill="none" d="M78 160Q110 142 142 160" stroke={TRACK} strokeWidth={12} strokeLinecap="round" />
                <Path fill="none" d="M78 160h.01" stroke={SUN} strokeWidth={12} strokeLinecap="round" />
              </>
            ),
            tracks: { y: [seg(-5, 0, 220, 200, false)], opacity: [seg(0, 1, 220, 200, false)] },
          },
        ],
      };
  }
}

function Part({ layer, t, px }: { layer: Layer; t: SharedValue<number>; px: number }) {
  const k = px / 220;
  const tr = layer.tracks;
  const style = useAnimatedStyle(() => {
    const now = t.get();
    return {
      opacity: sample(now, tr?.opacity, 1),
      transform: [
        { translateX: sample(now, tr?.x, 0) * k },
        { translateY: sample(now, tr?.y, 0) * k },
        { rotate: `${sample(now, tr?.rotate, 0)}deg` },
        { scaleY: sample(now, tr?.scaleY, 1) },
      ],
    };
  });
  const origin = layer.pivot ? { transformOrigin: [layer.pivot[0] * k, layer.pivot[1] * k, 0] as [number, number, number] } : null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, origin, tr ? style : null]}>
      <Svg viewBox="0 0 220 220" width={px} height={px}>
        {layer.art}
      </Svg>
    </Animated.View>
  );
}

/** The pose drawn as moving parts, playing its entrance once on mount and ending on the still pose. */
function Entrance({ state, px, tone }: { state: MascotState; px: number; tone: Tone }) {
  const { ms, layers } = layersOf(state, tone);
  const t = useSharedValue(0);
  useEffect(() => {
    // One linear clock; each part eases its own rows. No withDelay (it never started on Android here).
    t.set(withTiming(ms, { duration: ms, easing: Easing.linear }));
  }, [t, ms]);
  return (
    <View style={{ width: px, height: px }}>
      {layers.map((l) => (
        <Part key={l.key} layer={l} t={t} px={px} />
      ))}
    </View>
  );
}

/**
 * The mascot. Used only in calm or happy moments (empty states, all caught up, celebrations), never on busy
 * screens. Upright and laid out in the flow, so it never overlaps a card. It plays one entrance when it mounts
 * (never loops, never replays on focus); at `sm` it is still, and under reduced motion it fades in still.
 */
export function Mascot({ state = 'wave', size }: { state?: MascotState; size: MascotSize }) {
  const { mode } = useTheme();
  const reduce = useReducedMotion();
  const px = mascotSizes[size];
  const still = <Image source={stills[mode][state]} style={{ width: px, height: px }} contentFit="contain" />;
  let body: ReactNode = still;
  if (size !== 'sm') body = reduce ? <FadeStill>{still}</FadeStill> : <Entrance key={`${state}-${mode}`} state={state} px={px} tone={tones[mode]} />;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {body}
    </View>
  );
}

/** Reduced motion: the still pose with a 150 ms opacity fade on ease.out, nothing else. */
function FadeStill({ children }: { children: ReactNode }) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.set(withTiming(1, { duration: 150, easing: OUT }));
  }, [o]);
  const style = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

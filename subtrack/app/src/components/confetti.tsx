import { useEffect, useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Rect } from 'react-native-svg';

import { useTheme } from '@/theme/theme';

const GRAVITY = 1400; // px/s², tuned so a burst lands in about two seconds on a phone

// The four pieces (DESIGN.md › Confetti): card 14 x 10 r3, bar 5 x 16 pill, tile 10 x 10 r3, dot 8. No outline.
const SHAPES = [
  { w: 14, h: 10, r: 3 },
  { w: 5, h: 16, r: 2.5 },
  { w: 10, h: 10, r: 3 },
  { w: 8, h: 8, r: 4 },
] as const;

type Piece = { vx: number; vy: number; spin: number; flip: number; sway: number; w: number; h: number; r: number; tone: 'violet' | 'success' | 'soft'; life: number };

function makePieces(n: number): Piece[] {
  return Array.from({ length: n }, (_, i) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9; // mostly upward, fanning out
    const speed = 520 + Math.random() * 520;
    const shape = SHAPES[i % SHAPES.length];
    return {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: (Math.random() - 0.5) * 1080, // degrees over its life
      flip: 4 + Math.random() * 8, // paper turning over as it falls
      sway: 10 + Math.random() * 22,
      ...shape,
      // A third each: violet, success, and a soft grey; all three read on the dark band and on the canvas.
      tone: i % 3 === 0 ? 'violet' : i % 3 === 1 ? 'success' : 'soft',
      life: 1.9 + Math.random() * 0.9, // seconds
    };
  });
}

/**
 * One piece: thrown out of the origin, slowed by drag, then drifting down with a sway, spinning and turning
 * over (scaleY ~ cos), fading out at the end of its life. All of it from one shared clock on the UI thread.
 */
function Paper({ p, color, delay, at }: { p: Piece; color: string; delay: number; at: { x: number; y: number } }) {
  const t = useSharedValue(0);
  useEffect(() => {
    // A timer, not withDelay: on Android a delayed timing never started the clock.
    const id = setTimeout(() => t.set(withTiming(p.life, { duration: p.life * 1000, easing: Easing.linear })), delay);
    return () => clearTimeout(id);
  }, [t, p.life, delay]);
  const style = useAnimatedStyle(() => {
    const s = t.get();
    const drag = 1 - Math.exp(-3 * s);
    const x = (p.vx / 3) * drag + Math.sin(s * 5 + p.flip) * p.sway * Math.min(1, s * 2);
    const y = (p.vy / 3) * drag + 0.5 * GRAVITY * 0.35 * s * s;
    const fade = s < p.life * 0.75 ? 1 : Math.max(0, 1 - (s - p.life * 0.75) / (p.life * 0.25));
    return {
      opacity: s === 0 ? 0 : fade,
      transform: [{ translateX: x }, { translateY: y }, { rotate: `${p.spin * (s / p.life)}deg` }, { scaleY: Math.cos(s * p.flip) }],
    };
  });
  return <Animated.View style={[{ position: 'absolute', left: at.x - p.w / 2, top: at.y - p.h / 2, width: p.w, height: p.h, borderRadius: p.r, backgroundColor: color }, style]} />;
}

/** The still set of five (design/mascot/confetti-still.svg), 160 x 64, for reduced motion. */
export function ConfettiStill({ width = 160 }: { width?: number }) {
  const { c } = useTheme();
  return (
    <Svg viewBox="0 0 160 64" width={width} height={(width * 64) / 160} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Rect x={12} y={30} width={14} height={10} rx={3} transform="rotate(-18 19 35)" fill={c.aViolet} />
      <Rect x={46} y={8} width={5} height={16} rx={2.5} transform="rotate(28 48.5 16)" fill={c.aSuccess} />
      <Rect x={75} y={38} width={10} height={10} rx={3} transform="rotate(14 80 43)" fill={c.aViolet} />
      <Circle cx={112} cy={16} r={4} fill={c.aBandText2} />
      <Rect x={136} y={28} width={14} height={10} rx={3} transform="rotate(22 143 33)" fill={c.aSuccess} />
    </Svg>
  );
}

/**
 * A one-time burst of confetti for the rare big moments (first scan done, a cancel). `origin` is where it bursts
 * from, in screen points. Doesn't block touches. Under reduced motion it shows the still set at the origin instead.
 */
export function Confetti({ origin, count = 56, delay = 0 }: { origin?: { x: number; y: number }; count?: number; delay?: number }) {
  const { width, height } = useWindowDimensions();
  const { c } = useTheme();
  const reduce = useReducedMotion();
  const pieces = useMemo(() => makePieces(count), [count]);
  const at = origin ?? { x: width / 2, y: height * 0.32 };
  const colors = { violet: c.aViolet, success: c.aSuccess, soft: c.aBandText2 };
  if (reduce)
    return (
      <View pointerEvents="none" style={{ position: 'absolute', left: at.x - 80, top: at.y - 32 }}>
        <ConfettiStill />
      </View>
    );
  return (
    // Drawn before the screen's content, so the pieces fly out from behind the card.
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
      {/* Each piece is placed at the burst point inside this full-screen layer: a zero-size parent would clip them on Android. */}
      {pieces.map((p, i) => (
        <Paper key={i} p={p} color={colors[p.tone]} at={at} delay={delay + (i % 8) * 12} />
      ))}
    </View>
  );
}

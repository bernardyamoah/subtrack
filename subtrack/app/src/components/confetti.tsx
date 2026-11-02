import { useEffect, useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { accent } from '@/theme/tokens';

const COLORS = [accent.sun, accent.tomato, accent.grape, accent.sky, accent.bubble, accent.mint];
const INK = '#1E1712';
const GRAVITY = 1400; // px/s², tuned so a burst lands in about two seconds on a phone

type Piece = { vx: number; vy: number; spin: number; flip: number; sway: number; w: number; h: number; round: boolean; color: string; life: number };

function makePieces(n: number): Piece[] {
  return Array.from({ length: n }, (_, i) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9; // mostly upward, fanning out
    const speed = 520 + Math.random() * 520;
    return {
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      spin: (Math.random() - 0.5) * 1080, // degrees over its life
      flip: 4 + Math.random() * 8, // paper turning over as it falls
      sway: 10 + Math.random() * 22,
      w: 8 + Math.random() * 8,
      h: 10 + Math.random() * 10,
      round: i % 5 === 0,
      color: COLORS[i % COLORS.length],
      life: 1.9 + Math.random() * 0.9, // seconds
    };
  });
}

/**
 * One piece of paper: thrown out of the origin, slowed by gravity, then drifting down with a
 * sway, spinning and turning over (scaleY ~ cos), fading out at the end of its life. All of it
 * computed from one shared clock on the UI thread: no re-renders while it falls.
 */
function Paper({ p, delay, at }: { p: Piece; delay: number; at: { x: number; y: number } }) {
  const t = useSharedValue(0);
  useEffect(() => {
    // A timer, not withDelay: on Android a delayed timing never started the clock.
    const id = setTimeout(() => t.set(withTiming(p.life, { duration: p.life * 1000, easing: Easing.linear })), delay);
    return () => clearTimeout(id);
  }, [t, p.life, delay]);
  const style = useAnimatedStyle(() => {
    const s = t.get();
    // Air drag: the throw slows quickly, then gravity takes over.
    const drag = 1 - Math.exp(-3 * s);
    const x = (p.vx / 3) * drag + Math.sin(s * 5 + p.flip) * p.sway * Math.min(1, s * 2);
    const y = (p.vy / 3) * drag + 0.5 * GRAVITY * 0.35 * s * s;
    const fade = s < p.life * 0.75 ? 1 : Math.max(0, 1 - (s - p.life * 0.75) / (p.life * 0.25));
    return {
      opacity: s === 0 ? 0 : fade,
      transform: [{ translateX: x }, { translateY: y }, { rotate: `${p.spin * (s / p.life)}deg` }, { scaleY: Math.cos(s * p.flip) }],
    };
  });
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: at.x - p.w / 2, top: at.y - p.h / 2, width: p.w, height: p.round ? p.w : p.h, borderRadius: p.round ? p.w : 2, backgroundColor: p.color, borderWidth: 1.5, borderColor: INK },
        style,
      ]}
    />
  );
}

/**
 * A burst of real confetti for the rare big moments (the delight budget: a cancel celebration).
 * `origin` is where it bursts from, in screen points. Doesn't block touches. Render it only
 * when motion is allowed; with reduced motion, show a still arrangement instead.
 */
export function Confetti({ origin, count = 56, delay = 0 }: { origin?: { x: number; y: number }; count?: number; delay?: number }) {
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(() => makePieces(count), [count]);
  const at = origin ?? { x: width / 2, y: height * 0.32 };
  return (
    // Drawn before the screen's content, so the pieces fly out from behind the card and coin.
    <View pointerEvents="none" style={{ position: 'absolute', inset: 0 }}>
      {/* Each piece is placed at the burst point inside this full-screen layer: a zero-size
          parent would clip them on Android. */}
      {pieces.map((p, i) => (
        <Paper key={i} p={p} at={at} delay={delay + (i % 8) * 12} />
      ))}
    </View>
  );
}

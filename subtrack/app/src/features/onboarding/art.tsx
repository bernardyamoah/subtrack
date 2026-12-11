import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';

import { BrandIcon } from '@/components/brand-icon';
import { Icon } from '@/components/icon';
import { Pop } from '@/features/onboarding/motion';
import { useTheme } from '@/theme/theme';

type Logo = { id?: string; slug: string; name: string };

/** One logo on the orbit, popping in, held upright while the orbit turns. */
function OrbitLogo({ logo, x, y, size, delay, turn }: { logo: Logo; x: number; y: number; size: number; delay: number; turn?: SharedValue<number> }) {
  const upright = useAnimatedStyle(() => ({ transform: [{ rotate: `${-(turn?.get() ?? 0) * 360}deg` }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: x - size / 2, top: y - size / 2 }, upright]}>
      <Pop delay={delay}>
        <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
          <BrandIcon slug={logo.slug} label={logo.name} size={size} outline="transparent" />
        </View>
      </Pop>
    </Animated.View>
  );
}

/**
 * Brand logos on a circle of `radius` round `children` (the centre), clockwise from `start` degrees (0: 12 o'clock),
 * `slots` places round; each pops in `stagger` ms after the last. `turn` (0 to 1) turns the whole orbit.
 */
export function LogoOrbit({
  logos,
  radius,
  size = 36,
  slots,
  start = 0,
  delay = 0,
  stagger = 40,
  turn,
  children,
}: {
  logos: Logo[];
  radius: number;
  size?: number;
  slots?: number;
  start?: number;
  delay?: number;
  stagger?: number;
  turn?: SharedValue<number>;
  children?: ReactNode;
}) {
  const box = 2 * radius + size;
  const places = slots ?? logos.length;
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${(turn?.get() ?? 0) * 360}deg` }] }));
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      {children}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', inset: 0 }, spin]}>
        {logos.slice(0, places).map((l, i) => {
          const a = ((start + (i * 360) / places - 90) * Math.PI) / 180;
          return <OrbitLogo key={l.id ?? l.slug} logo={l} x={box / 2 + radius * Math.cos(a)} y={box / 2 + radius * Math.sin(a)} size={size} delay={delay + i * stagger} turn={turn} />;
        })}
      </Animated.View>
    </View>
  );
}

/** The envelope tile: a 200 by 128 surface with the mail glyph. */
export function Envelope({ color, children }: { color?: string; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 200, height: 128, borderRadius: 32, borderCurve: 'continuous', backgroundColor: c.aSurface, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios="envelope" android="mail" size={52} color={color ?? c.aViolet} />
      {children}
    </View>
  );
}

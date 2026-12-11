import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';

import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { accent, motion, radius } from '@/theme/tokens';

const out = Easing.bezier(...motion.easing.out);

/**
 * The one dark card per screen (DESIGN.md › InkCard). Holds the figure the screen is about plus at most one row of
 * support. Never nest a card inside it. Pass onPress to make the whole card a button.
 */
export function InkCard({ children, onPress, style, label }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; label?: string }) {
  const { c, mode } = useTheme();
  const base: ViewStyle = {
    backgroundColor: c.hero,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    padding: 24,
    gap: 20,
    borderWidth: mode === 'dark' ? 1 : 0,
    borderColor: c.heroLine,
  };
  if (onPress)
    return (
      <PressCard onPress={onPress} fill={c.hero} accessibilityLabel={label} style={[base, style]}>
        {children}
      </PressCard>
    );
  return <View style={[base, style]}>{children}</View>;
}

/**
 * The edge of a floating layer (tab bar, sheet, toast): the soft float shadow in light, a 1 px hairline in dark
 * (DESIGN.md › Shape: no shadows in dark).
 */
export function useFloat(edge?: string): ViewStyle {
  const { c, mode } = useTheme();
  return mode === 'dark' ? { borderWidth: 1, borderColor: edge ?? c.hairline } : { boxShadow: c.floatShadow };
}

/** Label + big figure inside an InkCard. */
export function InkFigure({ label, value, size = 'display' }: { label?: string; value: string; size?: 'display' | 'title' }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      {label ? (
        <Text variant="caption" color={c.heroSoft}>
          {label}
        </Text>
      ) : null}
      <Text variant={size} color={c.heroInk}>
        {value}
      </Text>
    </View>
  );
}

/** Thin progress track. On an ink card the track is heroFill; on canvas it is fill. */
/**
 * A bar's fill: full width, scaled from the left to `value` (0..1), moving in 200 ms ease-out when it changes
 * (transform, not width, so it never re-lays out). It starts where it is on mount. Reduced motion: it jumps.
 */
export function BarFill({ value, height, color }: { value: number; height: number; color: string }) {
  const reduce = useReducedMotion();
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleX: reduce ? value : withTiming(value, { duration: motion.base, easing: out }) }] }));
  return <Animated.View style={[{ width: '100%', height, borderRadius: height / 2, backgroundColor: color, transformOrigin: 'left' }, fill]} />;
}

export function ProgressBar({ value, onInk = true, color, height = 6 }: { value: number; onInk?: boolean; color?: string; height?: number }) {
  const { c } = useTheme();
  const v = Math.max(0, Math.min(1, value));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: onInk ? c.heroFill : c.fill, overflow: 'hidden' }}>
      <BarFill value={v} height={height} color={color ?? accent.sun} />
    </View>
  );
}

type ChipTone = 'sun' | 'hero' | 'fill' | 'ink' | 'danger' | 'success';

/** Pill chip, 36 high, 15 semibold (DESIGN.md › Mobile layout › Chips). `sun` is the one attention chip on an ink card. */
export function Chip({ label, tone = 'fill', onPress }: { label: string; tone?: ChipTone; onPress?: () => void }) {
  const { c } = useTheme();
  const map: Record<ChipTone, [string, string]> = {
    sun: [accent.sun, accent.onSun],
    hero: [c.heroFill, c.heroInk],
    fill: [c.fill, c.ink],
    ink: [c.ink, c.canvas],
    danger: [c.dangerSoft, c.danger],
    success: [c.successSoft, c.success],
  };
  const [bg, fg] = map[tone];
  const body = (
    <Text variant="label" color={fg}>
      {label}
    </Text>
  );
  const style: ViewStyle = { height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: bg, justifyContent: 'center', alignSelf: 'flex-start' };
  if (onPress)
    return (
      <PressCard onPress={onPress} fill={bg} style={style} accessibilityLabel={label}>
        {body}
      </PressCard>
    );
  return <View style={style}>{body}</View>;
}

/** A section: its heading (22 bold, optional right value) above its content. Sentence case, no eyebrows. */
export function Section({ title, right, children, gap = 8 }: { title?: string; right?: string; children: ReactNode; gap?: number }) {
  return (
    <View style={{ gap }}>
      {title || right ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: 4 }}>
          {title ? (
            <Text variant="section" accessibilityRole="header">
              {title}
            </Text>
          ) : (
            <View />
          )}
          {right ? (
            <Text variant="label" soft>
              {right}
            </Text>
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

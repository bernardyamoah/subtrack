import { StatusBar } from 'expo-status-bar';
import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useReducedMotion, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ARoundButton, StatusScrim } from '@/components/aave';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { PressCard, ScalePress } from '@/components/press-card';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { BAND_R, group } from '@/screens/band-style';
import { fonts, layout, radius, space } from '@/theme/tokens';

// The band screens on Aave (Pencil "App · Aave", E and A frames): a dark `aBand` header with rounded bottom corners
// holding the screen's one figure, then flat `aSurface` groups on `aCanvas`. Shared by spend/*, safe/* and the add
// flows (new/*, review). Outside src/app so expo-router doesn't take it for a route.

type Glyph = Pick<ComponentProps<typeof Icon>, 'ios' | 'android'>;
const page = { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' } as const;
const OUT = Easing.bezier(0.23, 1, 0.32, 1);

/** A plain 24 px glyph in a 44 hit area, as in the designs' bars. */
export function BarIcon({ ios, android, label, color, onPress }: Glyph & { label: string; color: string; onPress: () => void }) {
  return (
    <ScalePress onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={4} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios} android={android} size={24} color={color} />
    </ScalePress>
  );
}

/** A BarIcon on the band, with the select haptic. */
export function BandIcon({ ios, android, label, onPress }: Glyph & { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <BarIcon
      ios={ios}
      android={android}
      label={label}
      color={c.aBandText}
      onPress={() => {
        haptic.select();
        onPress();
      }}
    />
  );
}

/** The dark header: back (or `lead`) and `actions` in a 44 bar, then the screen's figure. Bottom corners 28. */
export function Band({ children, actions, lead, back, style }: { children?: ReactNode; actions?: ReactNode; lead?: ReactNode; back?: () => void; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[{ backgroundColor: c.aBand, borderBottomLeftRadius: BAND_R, borderBottomRightRadius: BAND_R, borderCurve: 'continuous', paddingTop: insets.top + 4, paddingBottom: 24 }, style]}>
      <View style={[page, { paddingHorizontal: 20, gap: 16 }]}>
        <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -10 }}>
          {lead ?? <BandIcon ios="arrow.left" android="arrow_back" label="Back" onPress={back ?? (() => goBack())} />}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>{actions}</View>
        </View>
        {children}
      </View>
    </View>
  );
}

/**
 * The light page top, as Home: back in a 40 round `aFill` button with `actions` beside it, then the 34/600 title (with
 * `right` beside it) and the screen's figure, all on `aCanvas`. The status bar follows the theme.
 */
export function PageTop({ title, right, actions, back, children }: { title?: string; right?: ReactNode; actions?: ReactNode; back?: () => void; children?: ReactNode }) {
  const { c, mode } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[page, { paddingHorizontal: 20, paddingTop: insets.top + 4, gap: 16 }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <ARoundButton ios="chevron.left" android="arrow_back" label="Back" onPress={back ?? (() => goBack())} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{actions}</View>
      </View>
      {title ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <Text accessibilityRole="header" color={c.aText} numberOfLines={1} style={{ flexShrink: 1, fontFamily: fonts.bodySemi, fontSize: 34, lineHeight: 40, letterSpacing: -1 }}>
            {title}
          </Text>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** A screen on `aCanvas`: the band, the content 16 from the edges, and an optional pinned action at the bottom. */
export function BandPage({
  band,
  children,
  primary,
  footer,
  gap = 24,
  onCanvas,
}: {
  band: ReactNode;
  children?: ReactNode;
  primary?: { label: string; onPress: () => void; disabled?: boolean };
  footer?: ReactNode;
  gap?: number;
  /** The top is a PageTop on the canvas, not the dark band: the strip under the status bar is canvas too. */
  onCanvas?: boolean;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const pinned = primary || footer;
  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        {band}
        <View style={[page, { paddingHorizontal: space.gutter, paddingTop: 24, gap }]}>{children}</View>
        {/* Room under the content for the pinned action or the home indicator. */}
        <View style={{ height: pinned ? 120 : insets.bottom + 32 }} />
      </ScrollView>
      {/* Nothing scrolls under the clock: a strip in the top's own colour. */}
      <StatusScrim color={onCanvas ? c.aCanvas : c.aBand} />
      {pinned && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, backgroundColor: c.aCanvas }}>
          <View style={[page, { maxWidth: layout.maxWidth - space.gutter * 2 }]}>{footer ?? (primary && <Button tone="aInk" label={primary.label} disabled={primary.disabled} onPress={primary.onPress} />)}</View>
        </View>
      )}
    </View>
  );
}

/** A section heading (17/500 `aText`) with an optional `aText3` value on the right, 4 in from the groups' edge. */
export function Heading({ title, right, onRight, action }: { title: string; right?: string; onRight?: () => void; action?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 4 }}>
      <Text variant="body" color={c.aText} accessibilityRole="header" style={{ fontSize: 17, lineHeight: 22 }}>
        {title}
      </Text>
      {right ? (
        onRight ? (
          <ScalePress onPress={onRight} accessibilityRole="button" accessibilityLabel={right} hitSlop={14}>
            <Text variant="caption" color={c.aText3}>
              {right}
            </Text>
          </ScalePress>
        ) : (
          <Text variant="caption" color={c.aText3}>
            {right}
          </Text>
        )
      ) : (
        action
      )}
    </View>
  );
}

/**
 * One day of rows: the weekday over the day's number on the left, the rows in a group beside it. `onDay` makes the
 * date a button (the day's slip), labelled `a11y`.
 */
export function DayGroup({ date, children, onDay, a11y }: { date: string; children: ReactNode; onDay?: () => void; a11y?: string }) {
  const { c } = useTheme();
  const d = new Date(date + 'T00:00:00Z');
  const day = (
    <>
      <Text variant="caption" color={c.aText3} style={{ fontSize: 12, lineHeight: 16 }}>
        {d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })}
      </Text>
      <Text variant="body" color={c.aText} style={{ fontSize: 22, lineHeight: 28, letterSpacing: -0.5 }}>
        {d.getUTCDate()}
      </Text>
    </>
  );
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      {onDay ? (
        <ScalePress onPress={onDay} accessibilityRole="button" accessibilityLabel={a11y} hitSlop={8} style={{ width: 40, paddingTop: 14, alignItems: 'center', alignSelf: 'flex-start' }}>
          {day}
        </ScalePress>
      ) : (
        <View accessible accessibilityLabel={a11y} style={{ width: 40, paddingTop: 14, alignItems: 'center' }}>
          {day}
        </View>
      )}
      <View style={[group(c), { flex: 1 }]}>{children}</View>
    </View>
  );
}

/** A small stat tile: label over value. `onBand` sits it on the band (`aBandFill`); `loud` puts the value in violet. */
export function StatTile({ label, value, sub, onBand, loud }: { label: string; value: string; sub?: string; onBand?: boolean; loud?: boolean }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={`${label}: ${[sub, value].filter(Boolean).join(', ')}`} style={{ flex: 1, gap: 2, padding: 14, borderRadius: 16, borderCurve: 'continuous', backgroundColor: onBand ? c.aBandFill : c.aSurface }}>
      <Text variant="caption" color={onBand ? c.aBandText2 : c.aText2} numberOfLines={2} style={{ fontSize: 12, lineHeight: 16 }}>
        {label}
      </Text>
      {sub ? (
        <Text variant="body" color={onBand ? c.aBandText : c.aText} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
      <Text variant="body" color={loud ? (onBand ? c.aViolet : c.aVioletText) : onBand ? c.aBandText : c.aText} numberOfLines={1} style={{ fontSize: 16, lineHeight: 22 }}>
        {value}
      </Text>
    </View>
  );
}

/**
 * A chart bar that grows up from nothing on mount: scaleY 0 to 1 from the bottom, 400ms ease-out, `index` × 15ms
 * after the first. Reduced motion: it fades in instead.
 */
export function GrowBar({ index, style }: { index: number; style: StyleProp<ViewStyle> }) {
  const reduce = useReducedMotion();
  const grow = () => {
    'worklet';
    const t = { duration: 400, easing: OUT };
    return reduce
      ? { initialValues: { opacity: 0 }, animations: { opacity: withDelay(index * 15, withTiming(1, t)) } }
      : { initialValues: { transform: [{ scaleY: 0 }] }, animations: { transform: [{ scaleY: withDelay(index * 15, withTiming(1, t)) }] } };
  };
  return <Animated.View entering={grow} style={[{ transformOrigin: 'bottom' }, style]} />;
}

/** The add flows' band: `aBand`, bottom corners 28, back arrow when there's somewhere to go, then what the screen is about. */
export function FlowBand({ onBack, children }: { onBack?: () => void; children?: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: c.aBand, borderBottomLeftRadius: BAND_R, borderBottomRightRadius: BAND_R, borderCurve: 'continuous', paddingTop: insets.top + 4, paddingBottom: 24, paddingHorizontal: space.gutter }}>
      <StatusBar style="light" />
      <View style={{ width: '100%', maxWidth: layout.maxWidth - space.gutter * 2, alignSelf: 'center', gap: 12 }}>
        {onBack && (
          <View style={{ marginLeft: -10 }}>
            <BarIcon ios="arrow.left" android="arrow_back" label="Back" color={c.aBandText} onPress={onBack} />
          </View>
        )}
        {children}
      </View>
    </View>
  );
}

/** A rounded `aSurface` group (radius 20) for ARows. */
export function Group({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[{ backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', paddingHorizontal: 16, paddingVertical: 4 }, style]}>{children}</View>;
}

/** A 56 pill with any fill: the outline secondary (`aCanvas` + `aBorder`) and the white action on a dark band. */
export function Pill({ label, fill, text, outline, onPress, disabled }: { label: string; fill: string; text: string; outline?: string; onPress: () => void; disabled?: boolean }) {
  return (
    <PressCard
      onPress={onPress}
      disabled={disabled}
      fill={fill}
      outline={outline}
      accessibilityLabel={label}
      style={{ height: 56, borderRadius: radius.pill, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
      <Text variant="body" color={text} style={{ fontSize: 17, lineHeight: 22 }} numberOfLines={1}>
        {label}
      </Text>
    </PressCard>
  );
}

/** The main action pinned in thumb reach, over the screen's background. */
export function Pinned({ children, bg }: { children: ReactNode; bg?: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, backgroundColor: bg }}>
      <View style={{ width: '100%', maxWidth: layout.maxWidth - space.gutter * 2, alignSelf: 'center', gap: 8 }}>{children}</View>
    </View>
  );
}

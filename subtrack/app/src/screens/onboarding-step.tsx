import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandIcon } from '@/components/brand-icon';
import { Button, type ButtonIcon } from '@/components/button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { BAND_R, bandTitle } from '@/screens/band-style';
import { layout, radius, space } from '@/theme/tokens';

// Onboarding on Aave (Pencil "App · Aave", G02 to G10): a dark band on top holds back, the title, the step bar and
// what the step is about; the canvas under it holds what we keep; the actions sit at the bottom.


/** "Step 2 of 4" → [2, 4]; `within` (0 to 1) is how far into the current step the bar stands. */
function parse(step: string) {
  const m = /(\d+)\D+(\d+)/.exec(step);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** The step bar: one segment per step, `aViolet` up to this one, `aBandFill` after. Read out as the label. */
export function StepBar({ step, within = 1 }: { step: string; within?: number }) {
  const { c } = useTheme();
  const p = parse(step);
  if (!p) return null;
  const [n, total] = p;
  return (
    <View accessible accessibilityLabel={step} style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: total }, (_, i) => {
        const share = i < n - 1 ? 1 : i === n - 1 ? within : 0;
        return (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: c.aBandFill, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(share * 100)}%`, height: 4, borderRadius: 2, backgroundColor: c.aViolet }} />
          </View>
        );
      })}
    </View>
  );
}

/** A pill with a hairline ring and no fill: the quiet action under the main one. `band`: drawn on the dark band. */
export function LineButton({ label, onPress, role = 'button', band }: { label: string; onPress: () => void; role?: 'button' | 'link'; band?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.press();
        onPress();
      }}
      accessibilityRole={role}
      accessibilityLabel={label}
      style={({ pressed }) => ({ height: 52, borderRadius: radius.pill, borderWidth: 1, borderColor: band ? c.aBandFill : c.aBorder, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, opacity: pressed ? 0.6 : 1 })}>
      <Text variant="body" color={band ? c.aBandText : c.aText} style={{ fontSize: 16, lineHeight: 22 }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * One onboarding step: the dark band (back, title, subtitle, step bar, `band`), the canvas content, then the main
 * action and the quiet one pinned at the bottom.
 */
export function AStep({
  step,
  within,
  title,
  subtitle,
  band,
  children,
  primary,
  secondary,
  back = true,
  onBack,
}: {
  step?: string;
  /** How far into a multi-screen step this screen is (0 to 1). */
  within?: number;
  title: string;
  subtitle?: string;
  band?: ReactNode;
  children?: ReactNode;
  primary?: { label: string; onPress: () => void; disabled?: boolean; icon?: ButtonIcon };
  secondary?: { label: string; onPress: () => void; role?: 'button' | 'link' };
  back?: boolean;
  onBack?: () => void;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const wide = { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' } as const;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView bounces={false} style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
        <View style={{ backgroundColor: c.aBand, borderBottomLeftRadius: BAND_R, borderBottomRightRadius: BAND_R, borderCurve: 'continuous', paddingTop: insets.top + 8, paddingBottom: 24, paddingHorizontal: space.gutter + 4 }}>
          <View style={[wide, { gap: 16 }]}>
            <View style={{ height: 44, justifyContent: 'center' }}>
              {back ? (
                <Pressable
                  onPress={() => {
                    haptic.select();
                    (onBack ?? (() => goBack('/onboarding')))();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Back"
                  hitSlop={10}
                  style={({ pressed }) => ({ width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                  <Icon ios="arrow.left" android="arrow_back" size={24} color={c.aBandText} />
                </Pressable>
              ) : null}
            </View>
            <View style={{ gap: 12 }}>
              <Text accessibilityRole="header" color={c.aBandText} style={bandTitle}>
                {title}
              </Text>
              {subtitle ? (
                <Text variant="bodyRegular" color={c.aBandText2}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {step ? <StepBar step={step} within={within} /> : null}
            {band}
          </View>
        </View>
        <View style={[wide, { paddingHorizontal: space.gutter, paddingTop: 24, gap: 12 }]}>{children}</View>
      </ScrollView>
      {primary || secondary ? (
        <View style={[wide, { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, gap: 10 }]}>
          {primary ? <Button tone="aInk" label={primary.label} onPress={primary.onPress} disabled={primary.disabled} icon={primary.icon} /> : null}
          {secondary ? <LineButton label={secondary.label} onPress={secondary.onPress} role={secondary.role} /> : null}
        </View>
      ) : null}
    </View>
  );
}

/** A text or an email as it came, on the band: the sender's logo and name, when, then the text. */
export function BandMessage({ brand, from, when, text, lines }: { brand?: string; from: string; when: string; text: string; lines?: number }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={`${from}, ${when}. ${text}`} style={{ backgroundColor: c.aBandFill, borderRadius: radius.lg, borderCurve: 'continuous', padding: 14, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {brand ? <BrandIcon slug={brand} label={from} size={20} outline="transparent" /> : null}
        <Text variant="body" color={c.aBandText} style={{ flex: 1 }} numberOfLines={1}>
          {from}
        </Text>
        <Text variant="caption" color={c.aBandText2}>
          {when}
        </Text>
      </View>
      <Text variant="bodyRegular" color={c.aBandText2} style={{ fontSize: 14, lineHeight: 20 }} numberOfLines={lines}>
        {text}
      </Text>
    </View>
  );
}

/** What we keep from a text: a letter tile (or a logo), the name, when and from where, and the amount. */
export function KeptRow({ name, detail, amount, brand, a11y }: { name: string; detail: string; amount?: string; brand?: string; a11y: string }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={a11y} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: c.aSurface, borderRadius: radius.lg, borderCurve: 'continuous', padding: 16 }}>
      {brand ? (
        <BrandIcon slug={brand} label={name} size={44} />
      ) : (
        <View style={{ width: 44, height: 44, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: c.aFill, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="body" color={c.aText2} style={{ fontSize: 17, lineHeight: 22 }}>
            {name.slice(0, 1).toUpperCase()}
          </Text>
        </View>
      )}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" color={c.aText} style={{ fontSize: 17, lineHeight: 22 }} numberOfLines={1}>
          {name}
        </Text>
        <Text variant="caption" color={c.aText2} numberOfLines={1}>
          {detail}
        </Text>
      </View>
      {amount ? (
        <Text variant="body" color={c.aText} style={{ fontSize: 20, lineHeight: 26, letterSpacing: -0.6 }}>
          {amount}
        </Text>
      ) : null}
    </View>
  );
}

/** A caption over a group on the canvas. */
export function ACaption({ children }: { children: string }) {
  const { c } = useTheme();
  return (
    <Text variant="caption" color={c.aText2} style={{ paddingHorizontal: 4 }}>
      {children}
    </Text>
  );
}

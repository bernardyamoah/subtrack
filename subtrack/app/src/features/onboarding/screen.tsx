import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout } from '@/theme/tokens';

// Onboarding (Pencil onb B0F9A to V5wyD): a stage on top that shows the step as a moving picture, then one short
// title and the actions. No body copy: the picture says it.

export type Tone = 'band' | 'wash';

/** The stage's height: 520 on a 844 phone, less on smaller ones so the title and buttons still fit. */
const STAGE = 520;
const PAD = 24;

/** "Step 2 of 4" → [2, 4]. */
function parse(step: string) {
  const m = /(\d+)\D+(\d+)/.exec(step);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** Back and the step dots, over the stage's top edge. */
function TopRow({ tone, step, back, onBack }: { tone: Tone; step?: string; back?: boolean; onBack?: () => void }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const ink = tone === 'band' ? c.aBandText : c.aText;
  return (
    <View style={{ width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, marginTop: insets.top + 4, paddingHorizontal: back ? PAD - 12 : PAD }}>
      {back ? (
        <Pressable
          onPress={() => {
            haptic.select();
            (onBack ?? (() => goBack('/onboarding')))();
          }}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={8}
          style={({ pressed }) => ({ width: 40, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
          <Icon ios="arrow.left" android="arrow_back" size={22} color={ink} />
        </Pressable>
      ) : null}
      {step ? <StepDots step={step} tone={tone} /> : null}
    </View>
  );
}

/** The plain text action under the main one. */
function QuietButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={() => {
        haptic.press();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({ height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}>
      <Text variant="body" color={c.aText2} style={{ fontSize: 16, lineHeight: 22 }} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Step dots: done ones full, this one a 22 wide pill, the rest faint. Read out as the label. */
export function StepDots({ step, tone }: { step: string; tone: Tone }) {
  const { c } = useTheme();
  const p = parse(step);
  if (!p) return null;
  const [n, total] = p;
  const ink = tone === 'band' ? c.aBandText : c.aText;
  return (
    <View accessible accessibilityLabel={step} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {Array.from({ length: total }, (_, i) => (
        <View key={i} style={{ width: i === n - 1 ? 22 : 6, height: 6, borderRadius: 3, backgroundColor: ink, opacity: i < n ? 1 : 0.3 }} />
      ))}
    </View>
  );
}

/** One onboarding step: the stage (back, dots, the picture), the title and what sits under it, the actions. */
export function OnbScreen({
  tone,
  step,
  stage,
  stageLabel,
  title,
  children,
  above,
  primary,
  secondary,
  back,
  onBack,
}: {
  tone: Tone;
  step?: string;
  stage: ReactNode;
  /** What the picture shows, for screen readers. */
  stageLabel?: string;
  title?: string;
  /** Under the title. */
  children?: ReactNode;
  /** Just above the actions. */
  above?: ReactNode;
  primary?: { label: string; onPress: () => void; disabled?: boolean };
  secondary?: { label: string; onPress: () => void };
  back?: boolean;
  onBack?: () => void;
}) {
  const { c, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const bg = tone === 'band' ? c.aBand : c.aVioletSoft;
  const wide = { width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' } as const;
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={tone === 'band' || mode === 'dark' ? 'light' : 'dark'} />
      <View style={{ height: Math.min(STAGE, Math.round(height * 0.62)), backgroundColor: bg, overflow: 'hidden' }}>
        <View accessible={!!stageLabel} accessibilityLabel={stageLabel} style={{ position: 'absolute', top: insets.top + (back || step ? 48 : 0), left: 0, right: 0, bottom: 0 }}>
          {stage}
        </View>
        {back || step ? <TopRow tone={tone} step={step} back={back} onBack={onBack} /> : null}
      </View>
      <View style={[wide, { flex: 1, paddingHorizontal: PAD, paddingTop: 28, paddingBottom: insets.bottom + 16, gap: 16 }]}>
        {title ? (
          <Text accessibilityRole="header" color={c.aText} style={{ fontFamily: fonts.bodySemi, fontSize: 32, lineHeight: 34, letterSpacing: -1.2 }}>
            {title}
          </Text>
        ) : null}
        {children}
        <View style={{ flex: 1 }} />
        {above}
        {primary ? <Button tone="aInk" label={primary.label} onPress={primary.onPress} disabled={primary.disabled} /> : null}
        {secondary ? <QuietButton label={secondary.label} onPress={secondary.onPress} /> : null}
      </View>
    </View>
  );
}

import { StatusBar } from 'expo-status-bar';
import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { BarFill } from '@/components/ink';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { fonts, layout, radius, space } from '@/theme/tokens';

// Settings on Aave (DESIGN.md top block; Pencil "App · Aave"): the page, its flat rows and small parts.

type Glyph = Pick<ComponentProps<typeof Icon>, 'ios' | 'android'>;

/** A 40 round `aFill` button with an `aText` glyph, as in Home's header. Scales to 0.97 under the finger (PressCard). */
export function ARoundButton({ ios, android, label, onPress }: Glyph & { label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <PressCard onPress={onPress} accessibilityLabel={label} hitSlop={4} fill={c.aFill} style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios} android={android} size={20} color={c.aText} />
    </PressCard>
  );
}

/**
 * A settings page on `aCanvas`: back (none on the tab), the 28/500 title with `actions` beside it, an optional
 * subtitle, the content, and one pinned `aInk` action.
 */
export function AaveScreen({
  title,
  subtitle,
  actions,
  children,
  primary,
  footer,
  tab,
  back = '/settings',
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  primary?: { label: string; onPress: () => void; disabled?: boolean };
  /** Pinned at the bottom instead of `primary` (the wipe hold). */
  footer?: ReactNode;
  /** The Settings tab: no back, room for the tab bar. */
  tab?: boolean;
  back?: Parameters<typeof goBack>[0];
}) {
  const { c, mode } = useTheme();
  const insets = useSafeAreaInsets();
  const pinned = primary || footer;
  return (
    <View style={{ flex: 1, backgroundColor: c.aCanvas }}>
      {/* A dark screen left behind in the stack may have set light icons: this page's canvas sets them back. */}
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: space.gutter,
          gap: 24,
          flexGrow: 1,
          width: '100%',
          maxWidth: layout.maxWidth,
          alignSelf: 'center',
        }}>
        {/* The insets sit on the header and a spacer, not the content container, so nothing relays out under them. */}
        <View style={{ gap: 12, paddingTop: insets.top + (tab ? 20 : 4) }}>
          {!tab && (
            <View style={{ height: 44, justifyContent: 'center' }}>
              <ARoundButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack(back)} />
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 4 }}>
            <Text accessibilityRole="header" color={c.aText} numberOfLines={1} style={{ flex: 1, fontFamily: fonts.body, fontSize: 28, lineHeight: 34, letterSpacing: -1 }}>
              {title}
            </Text>
            {actions}
          </View>
          {subtitle ? (
            <Text variant="bodyRegular" color={c.aText2} style={{ paddingHorizontal: 4 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        {children}
        {/* Room under the content for the tab bar or the pinned action (less the gap above it). */}
        <View style={{ height: (tab ? insets.bottom + 120 : pinned ? 200 : insets.bottom + 40) - 24 }} />
      </ScrollView>
      <StatusScrim />
      {pinned && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, backgroundColor: c.aCanvas }}>
          <View style={{ width: '100%', maxWidth: layout.maxWidth - space.gutter * 2, alignSelf: 'center' }}>
            {footer ?? (primary && <Button tone="aInk" label={primary.label} disabled={primary.disabled} onPress={primary.onPress} />)}
          </View>
        </View>
      )}
    </View>
  );
}

/** The canvas under the status bar, over a scroll view, so scrolled content never draws under the clock. */
export function StatusScrim({ color }: { color?: string }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: color ?? c.aCanvas }} />;
}

/** A row's glyph: 20 px in a 36 px `aFill` tile, radius 10; `danger` on `aDangerSoft`. */
export function ATile({ ios, android, danger }: Glyph & { danger?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: 36, height: 36, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: danger ? c.aDangerSoft : c.aFill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios} android={android} size={20} color={danger ? c.aDanger : c.aText} />
    </View>
  );
}

/**
 * A flat Aave row: lead (an ATile or a logo), the 15/500 label, a value in `aText3`, then a control or a chevron when
 * it opens something. 52 high, an `aHairline` line above every row but the first.
 */
export function ARow({
  lead,
  label,
  detail,
  value,
  right,
  first,
  danger,
  onPress,
}: {
  lead?: ReactNode;
  label: string;
  detail?: string;
  value?: string;
  right?: ReactNode;
  first?: boolean;
  danger?: boolean;
  onPress?: () => void;
}) {
  const { c } = useTheme();
  const body = (
    <>
      {lead}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="body" color={danger ? c.aDanger : c.aText} numberOfLines={1}>
          {label}
        </Text>
        {detail ? (
          <Text variant="caption" color={c.aText3} numberOfLines={1}>
            {detail}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="bodyRegular" color={c.aText3} numberOfLines={1} style={{ flexShrink: 1 }}>
          {value}
        </Text>
      ) : null}
      {right ?? (onPress && <Icon ios="chevron.right" android="chevron_right" size={18} color={c.aText3} />)}
    </>
  );
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 52, paddingVertical: 8, borderTopWidth: first ? 0 : 1, borderTopColor: c.aHairline };
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <PressCard onPress={onPress} fill="transparent" accessibilityLabel={[label, detail, value].filter(Boolean).join(', ')} style={[style, { borderRadius: 0 }]}>
      {body}
    </PressCard>
  );
}

/** A small pill label: 24 high, 12/500. `outline` draws it as a hairline ring with no fill. */
export function APill({ label, bg, fg, outline }: { label: string; bg?: string; fg: string; outline?: string }) {
  return (
    <View style={{ height: 24, paddingHorizontal: 10, borderRadius: radius.pill, justifyContent: 'center', backgroundColor: bg ?? 'transparent', borderWidth: outline ? 1 : 0, borderColor: outline }}>
      <Text color={fg} style={{ fontFamily: fonts.body, fontSize: 12, lineHeight: 16 }}>
        {label}
      </Text>
    </View>
  );
}

/** Thin `aFill` track with an `aViolet` share; `null` while the total isn't known yet. */
export function ABar({ share }: { share: number | null }) {
  const { c } = useTheme();
  return (
    <View style={{ height: 6, borderRadius: 3, backgroundColor: c.aFill, overflow: 'hidden' }}>
      <BarFill value={Math.min(1, share ?? 0.12)} height={6} color={share === null ? c.aBorder : c.aViolet} />
    </View>
  );
}

/** A status block on `aFill` (radius 20): a 17/500 line, one detail line, an optional bar and one `aInk` action. */
export function AStatus({ title, detail, bar, action }: { title: string; detail?: string; bar?: number | null; action?: { label: string; onPress: () => void } }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: c.aFill, borderRadius: radius.lg, borderCurve: 'continuous', padding: 20, gap: 14 }}>
      <View style={{ gap: 4 }}>
        <Text color={c.aText} style={{ fontFamily: fonts.body, fontSize: 17, lineHeight: 22 }}>
          {title}
        </Text>
        {detail ? (
          <Text variant="caption" color={c.aText3}>
            {detail}
          </Text>
        ) : null}
      </View>
      {bar !== undefined && <ABar share={bar} />}
      {action && <Button tone="aInk" label={action.label} onPress={action.onPress} />}
    </View>
  );
}

/** A section heading on Aave: 15/500 `aText2`, on the rows' 16 edge. */
export function AHeading({ children }: { children: string }) {
  const { c } = useTheme();
  return (
    <Text variant="body" color={c.aText2} accessibilityRole="header">
      {children}
    </Text>
  );
}

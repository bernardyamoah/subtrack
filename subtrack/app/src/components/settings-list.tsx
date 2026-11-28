import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

/** Mood A labels were uppercase eyebrows ("SENDERS WE READ"); Ink labels are sentence case. */
export const sentence = (s: string) => (s === s.toUpperCase() && /[A-Z]/.test(s) ? s.charAt(0) + s.slice(1).toLowerCase() : s);

/**
 * A group of rows (DESIGN.md › Mobile layout › Lists): `surface`, radius 20, 16 from the screen edge. The label is
 * optional, a section heading (22 bold) 20 from the edge above it, sentence case; leave it off when the rows explain
 * themselves (Settings groups have none).
 */
export function Group({ title, children, note }: { title?: string; children: ReactNode; note?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      {title ? (
        <Text variant="section" accessibilityRole="header" style={{ paddingHorizontal: 4 }}>
          {sentence(title)}
        </Text>
      ) : null}
      <View style={{ backgroundColor: c.surface, borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden' }}>{children}</View>
      {note && (
        <Text variant="caption" soft style={{ paddingHorizontal: 4 }}>
          {note}
        </Text>
      )}
    </View>
  );
}

/**
 * One row (DESIGN.md › Mobile layout › Rows): a 44 glyph tile or logo, the label (17), then a value (15), a control,
 * or a chevron when it opens something. 16 padding, 64 high (76 with a tile); the hairline above it starts at the
 * text, not the edge. Pressed: `fill`.
 */
export function Row({
  lead,
  label,
  detail,
  detailColor,
  labelColor,
  value,
  right,
  first,
  onPress,
  tag,
}: {
  lead?: ReactNode;
  label: string;
  detail?: string;
  detailColor?: string;
  /** For a destructive row ("Wipe data"): pass `c.danger`. */
  labelColor?: string;
  value?: string;
  right?: ReactNode;
  first?: boolean;
  onPress?: () => void;
  tag?: string;
}) {
  const { c } = useTheme();
  const body = (
    <>
      {lead}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: lead ? 76 : 64, paddingVertical: 16, paddingRight: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flexShrink: 1, gap: 2 }}>
            <Text variant="body" color={labelColor ?? c.ink} numberOfLines={1}>
              {label}
            </Text>
            {detail && (
              <Text variant="caption" color={detailColor ?? c.inkSoft} numberOfLines={1}>
                {detail}
              </Text>
            )}
          </View>
          {tag && (
            <View style={{ height: 24, justifyContent: 'center', paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: c.fill }}>
              <Text variant="micro">{tag}</Text>
            </View>
          )}
        </View>
        {value && (
          <Text variant="caption" soft numberOfLines={1}>
            {value}
          </Text>
        )}
        {right ?? (onPress && <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkFaint} />)}
      </View>
    </>
  );
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, paddingLeft: 16 };
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable
      onPress={() => {
        haptic.press();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={[label, detail, value, tag].filter(Boolean).join(', ')}
      style={({ pressed }) => [style, { backgroundColor: pressed ? c.fill : 'transparent' }]}>
      {body}
    </Pressable>
  );
}

/** A row's glyph: 22 px in a 44 px `fill` tile (radius 12), as on M06 Settings. `color` for a destructive row. */
export const RowIcon = ({ ios, android, color }: { ios: string; android: string; color?: string }) => {
  const { c } = useTheme();
  return (
    <View style={{ width: 44, height: 44, borderRadius: radius.tile, borderCurve: 'continuous', backgroundColor: color === c.danger ? c.dangerSoft : c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={ios as never} android={android as never} size={22} color={color ?? c.ink} />
    </View>
  );
};

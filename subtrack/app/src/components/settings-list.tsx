import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { border, radius } from '@/theme/tokens';
import { haptic } from '@/lib/haptics';

/** A titled group of rows (Settings and its sub-screens). */
export function Group({ title, children, note }: { title: string; children: ReactNode; note?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label" soft style={{ letterSpacing: 0.6 }}>
        {title}
      </Text>
      <View style={{ backgroundColor: c.surface, borderRadius: radius.md, borderWidth: border.width, borderColor: c.line, overflow: 'hidden' }}>{children}</View>
      {note && (
        <Text variant="detail" soft style={{ paddingHorizontal: 4 }}>
          {note}
        </Text>
      )}
    </View>
  );
}

/** One row: icon or logo, label, then a value, a control, or a chevron when it opens something. */
export function Row({ lead, label, detail, detailColor, value, right, first, onPress, tag }: { lead: ReactNode; label: string; detail?: string; detailColor?: string; value?: string; right?: ReactNode; first?: boolean; onPress?: () => void; tag?: string }) {
  const { c } = useTheme();
  const body = (
    <>
      {lead}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flexShrink: 1, gap: 2 }}>
          <Text variant="body" style={{ fontFamily: 'DMSans_600SemiBold' }} numberOfLines={1}>
            {label}
          </Text>
          {detail && (
            <Text variant="detail" color={detailColor ?? c.inkSoft} numberOfLines={1}>
              {detail}
            </Text>
          )}
        </View>
        {tag && (
          <View style={{ paddingVertical: 2, paddingHorizontal: 8, borderRadius: 999, backgroundColor: c.paper2 }}>
            <Text variant="label" style={{ fontSize: 11 }}>
              {tag}
            </Text>
          </View>
        )}
      </View>
      {value && (
        <Text variant="detail" soft numberOfLines={1}>
          {value}
        </Text>
      )}
      {right ?? (onPress && <Icon ios="chevron.right" android="chevron_right" size={18} color={c.inkSoft} />)}
    </>
  );
  const style = { flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12, minHeight: 52, paddingHorizontal: 14, paddingVertical: detail ? 9 : 0, borderTopWidth: first ? 0 : 1, borderTopColor: c.inkFaint };
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable
      onPress={() => {
        haptic.press();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={[label, detail, value, tag].filter(Boolean).join(', ')}
      style={({ pressed }) => [style, { backgroundColor: pressed ? c.paper2 : 'transparent' }]}>
      {body}
    </Pressable>
  );
}

export const RowIcon = ({ ios, android }: { ios: string; android: string }) => {
  const { c } = useTheme();
  return <Icon ios={ios as never} android={android as never} size={20} color={c.ink} />;
};

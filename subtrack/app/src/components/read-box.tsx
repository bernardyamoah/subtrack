import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/**
 * "We read" / "We never read" on the permission explainers: a `surface` group, radius 20, the title in
 * `body` semibold, then one line per item with a `success` tick or a `danger` cross.
 */
export function ReadBox({ read, items, children, title }: { read: boolean; items: string[]; children?: ReactNode; title?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ padding: 16, gap: 12, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: c.surface }}>
      <Text variant="body" style={{ fontFamily: fonts.bodySemi }}>
        {title ?? (read ? 'We read' : 'We never read')}
      </Text>
      {items.map((t) => (
        <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon ios={read ? 'checkmark.circle' : 'xmark.circle'} android={read ? 'check_circle' : 'cancel'} size={18} color={read ? c.success : c.danger} />
          <Text variant="caption" style={{ flex: 1 }}>
            {t}
          </Text>
        </View>
      ))}
      {children}
    </View>
  );
}

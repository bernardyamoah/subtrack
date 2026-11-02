import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { border, radius } from '@/theme/tokens';

/** "We read" / "We never read" box on the permission explainers (07, 07b). */
export function ReadBox({ read, items, children, title }: { read: boolean; items: string[]; children?: ReactNode; title?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ padding: 16, gap: 10, borderRadius: radius.md, borderWidth: border.width, borderColor: c.line, backgroundColor: read ? c.mintSoft : c.tomatoSoft }}>
      <Text variant="name" style={{ fontSize: 15 }}>
        {title ?? (read ? 'We read' : 'We never read')}
      </Text>
      {items.map((t) => (
        <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Icon ios={read ? 'checkmark.circle' : 'xmark.circle'} android={read ? 'check_circle' : 'cancel'} size={18} color={c.ink} />
          <Text variant="detail" style={{ flex: 1 }}>
            {t}
          </Text>
        </View>
      ))}
      {children}
    </View>
  );
}

import { View } from 'react-native';

import { Icon } from '@/components/icon';
import type { Category } from '@/data/spending';
import { useTheme } from '@/theme/theme';
import { accent } from '@/theme/tokens';

/** A category's mark: its icon on a tinted square (Subscriptions: sun on ink). */
export function CategoryIcon({ category, size = 36 }: { category: Pick<Category, 'color' | 'ios' | 'android'>; size?: number }) {
  const { c } = useTheme();
  const dark = category.color === '#1E1712';
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.28, backgroundColor: category.color, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={category.ios as never} android={category.android as never} size={Math.round(size * 0.5)} color={dark ? accent.sun : accent.onAccent} />
    </View>
  );
}

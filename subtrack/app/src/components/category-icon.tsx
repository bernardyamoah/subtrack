import { View } from 'react-native';

import { Icon } from '@/components/icon';
import type { Category } from '@/data/spending';
import { useTheme } from '@/theme/theme';

/**
 * A category's mark: its glyph in `ink` on a `fill` tile (32 by default; 36 in lists that mix it with brand
 * logos so the titles line up). Ink has no per-category colours, so `category.color` is no longer drawn.
 * `onInk` for a tile on the ink card or a selected ink tile.
 */
export function CategoryIcon({ category, size = 32, onInk }: { category: Pick<Category, 'color' | 'ios' | 'android'>; size?: number; onInk?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), borderCurve: 'continuous', backgroundColor: onInk ? c.aBandFill : c.aFill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios={category.ios as never} android={category.android as never} size={Math.round(size * 0.55)} color={onInk ? c.aBandText : c.aText} />
    </View>
  );
}

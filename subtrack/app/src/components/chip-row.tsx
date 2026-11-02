import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';

import { space } from '@/theme/tokens';

/**
 * A single line of option chips that scrolls sideways instead of wrapping.
 * It bleeds to the screen edges so chips slide in from the edge, not from the gutter.
 */
export function ChipRow({ children, gutter = space.gutter }: { children: ReactNode; gutter?: number }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="radiogroup" style={{ marginHorizontal: -gutter, flexGrow: 0 }} contentContainerStyle={{ flexDirection: 'row', gap: 8, paddingHorizontal: gutter }}>
      {children}
    </ScrollView>
  );
}

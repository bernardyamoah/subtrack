import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';

/** Scrolling page on paper, padded for the status bar and the floating tab bar. */
export function Screen({ children, tabBar = true, gap = 16 }: { children: ReactNode; tabBar?: boolean; gap?: number }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: c.paper }}
      contentContainerStyle={{
        paddingTop: insets.top + 10,
        paddingBottom: insets.bottom + (tabBar ? 120 : 32),
        paddingHorizontal: space.gutter,
        gap,
        width: '100%',
        maxWidth: layout.maxWidth,
        alignSelf: 'center',
      }}>
      {children}
    </ScrollView>
  );
}

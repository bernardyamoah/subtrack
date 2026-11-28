import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';

/** Scrolling page on the `canvas`, padded for the status bar and the floating tab bar; 20 gutter. */
export function Screen({ children, tabBar = true, gap = 16 }: { children: ReactNode; tabBar?: boolean; gap?: number }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: c.canvas }}
      // A tap on a row or button while the keyboard is up acts at once (search), instead of only closing the keyboard.
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        paddingTop: insets.top + 10,
        paddingBottom: insets.bottom + (tabBar ? 120 : 32),
        paddingHorizontal: space.gutter,
        gap,
        // Lets an empty state fill what's left of the screen, so its button sits at the bottom.
        flexGrow: 1,
        width: '100%',
        maxWidth: layout.maxWidth,
        alignSelf: 'center',
      }}>
      {children}
    </ScrollView>
  );
}

import type { ReactNode } from 'react';
import { View } from 'react-native';

import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';

/**
 * The top of a screen on the mobile layout (DESIGN.md › Mobile layout › Titles): the title as a 34 bold large
 * title on the left. With `onBack`, a 44 high bar holds only icons (back left, `actions` right) and the title sits
 * under it; `onClose` is the same for a flow opened over the app (close on the right, as M21); without either, the
 * title shares its row with `actions` (a tab's top level). Sheets and dialogs keep their
 * small heading and don't use this. Lives inside the screen's gutter; the title is pulled to 20 from the edge.
 */
export function ScreenHeader({ title, onBack, onClose, actions, backIcon = 'back' }: { title?: string; onBack?: () => void; onClose?: () => void; actions?: ReactNode; backIcon?: 'back' | 'close' }) {
  const heading = title ? (
    <Text variant="largeTitle" accessibilityRole="header" numberOfLines={1} style={{ flexShrink: 1, paddingHorizontal: 4 }}>
      {title}
    </Text>
  ) : null;
  const right = actions ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>{actions}</View> : null;
  if (onClose && !onBack)
    return (
      <View style={{ gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, height: 44, marginHorizontal: -6 }}>
          {actions}
          <IconButton ios="xmark" android="close" label="Close" onPress={onClose} />
        </View>
        {heading}
      </View>
    );
  if (!onBack)
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 8 }}>
        {heading}
        {right}
      </View>
    );
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 44, marginHorizontal: -6 }}>
        {backIcon === 'close' ? (
          <IconButton ios="xmark" android="close" label="Close" onPress={onBack} />
        ) : (
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={onBack} />
        )}
        {right}
      </View>
      {heading}
    </View>
  );
}

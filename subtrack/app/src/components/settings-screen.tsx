import type { ReactNode, RefObject } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { accent, space } from '@/theme/tokens';

/**
 * Settings sub-screen: back + title, then content, then one pinned primary action
 * and an optional quieter (or destructive) secondary. One clear primary per screen.
 */
export function SettingsScreen({
  title,
  children,
  primary,
  secondary,
  sheet,
  closeRef,
}: {
  title: string;
  children: ReactNode;
  primary?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void; destructive?: boolean };
  /** Render as a bottom sheet (the route must be presented as a transparent modal). */
  sheet?: boolean;
  closeRef?: RefObject<((then?: () => void) => void) | null>;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  if (sheet)
    return (
      <Sheet
        title={title}
        closeRef={closeRef}
        footer={
          primary && (
            <View style={{ alignSelf: 'stretch' }}>
              <Button label={primary.label} onPress={primary.onPress} />
            </View>
          )
        }>
        {children}
      </Sheet>
    );
  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: 170, gap: 18 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack('/settings')} />
          <Text variant="name" accessibilityRole="header">
            {title}
          </Text>
          <View style={{ width: 48 }} />
        </View>
        {children}
      </ScrollView>
      {primary && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, gap: 14, alignItems: 'center', backgroundColor: c.paper }}>
          <View style={{ alignSelf: 'stretch' }}>
            <Button label={primary.label} onPress={primary.onPress} />
          </View>
          {secondary && (
            <Pressable accessibilityRole="button" hitSlop={10} onPress={secondary.onPress}>
              <Text variant="name" color={secondary.destructive ? accent.tomato : c.ink} style={{ fontSize: 15 }}>
                {secondary.label}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

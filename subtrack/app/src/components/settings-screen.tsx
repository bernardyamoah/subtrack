import type { ReactNode, RefObject } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, type ButtonTone } from '@/components/button';
import { Sheet } from '@/components/sheet';
import { ScreenHeader } from '@/components/header';
import { goBack } from '@/navigation/go-back';
import { useTheme } from '@/theme/theme';
import { layout, space } from '@/theme/tokens';

/**
 * Settings sub-screen (M40-M47): a bar with the back icon, the large title under it, then content (the page's
 * status ink card first), then one pinned primary action. The secondary is a full-width `danger`
 * button when destructive, a `ghost` one otherwise. One primary per screen. `primaryTone` for a page whose
 * main action belongs on the canvas in another tone.
 */
export function SettingsScreen({
  title,
  children,
  primary,
  secondary,
  sheet,
  closeRef,
  primaryTone = 'primary',
}: {
  title: string;
  children: ReactNode;
  primary?: { label: string; onPress: () => void };
  secondary?: { label: string; onPress: () => void; destructive?: boolean };
  /** Render as a bottom sheet (the route must be presented as a transparent modal). */
  sheet?: boolean;
  closeRef?: RefObject<((then?: () => void) => void) | null>;
  primaryTone?: ButtonTone;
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
            <View style={{ alignSelf: 'stretch', gap: 8 }}>
              {/* Inside a sheet the main action is sun. */}
              <Button tone="accent" label={primary.label} onPress={primary.onPress} />
              {secondary && <Button tone={secondary.destructive ? 'danger' : 'ghost'} label={secondary.label} onPress={secondary.onPress} />}
            </View>
          )
        }>
        {children}
      </Sheet>
    );
  const pinned = primary || secondary;
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 4, paddingHorizontal: space.gutter, paddingBottom: pinned ? 190 : 40, gap: space.section, flexGrow: 1, width: '100%', maxWidth: layout.maxWidth, alignSelf: 'center' }}>
        <ScreenHeader title={title} onBack={() => goBack('/settings')} />
        {children}
      </ScrollView>
      {pinned && (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, gap: 8, backgroundColor: c.canvas }}>
          <View style={{ width: '100%', maxWidth: layout.maxWidth - space.gutter * 2, alignSelf: 'center', gap: 8 }}>
            {primary && <Button tone={primaryTone} label={primary.label} onPress={primary.onPress} />}
            {secondary && <Button tone={secondary.destructive ? 'danger' : 'ghost'} label={secondary.label} onPress={secondary.onPress} />}
          </View>
        </View>
      )}
    </View>
  );
}

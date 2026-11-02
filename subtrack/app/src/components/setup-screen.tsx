import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { space } from '@/theme/tokens';
import { goBack } from '@/navigation/go-back';

/** Onboarding setup step: back + step count, an optional badge, one title, content, one pinned action. */
export function SetupScreen({
  step,
  title,
  children,
  action,
  onAction,
  secondary,
  disabled,
  hero,
}: {
  step?: string;
  title: string;
  children: ReactNode;
  action: string;
  onAction: () => void;
  secondary?: ReactNode;
  disabled?: boolean;
  hero?: ReactNode;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.paper }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: space.gutter, paddingBottom: 160, gap: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton ios="chevron.left" android="arrow_back" label="Back" onPress={() => goBack('/onboarding')} />
          {step && (
            <Text variant="label" soft>
              {step}
            </Text>
          )}
        </View>
        {hero}
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {children}
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: insets.bottom + 24, gap: 14, alignItems: 'center', backgroundColor: c.paper }}>
        <View style={{ alignSelf: 'stretch' }}>
          <Button label={action} onPress={onAction} disabled={disabled} />
        </View>
        {secondary}
      </View>
    </View>
  );
}

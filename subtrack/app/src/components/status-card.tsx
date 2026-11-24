import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/button';
import { InkCard } from '@/components/ink';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';

/**
 * The status at the top of a settings sub-page (K40-K47): the page's ink card, holding a `heading` and one
 * caption line, no label and no status chip. Its one action, when it has one, is an `accent` button inside.
 * `alert` turns the caption `heroDanger` for a problem ("Signed out of Gmail").
 * `fill`, `ios` and `android` are Mood A props, kept so call sites compile; Ink draws no icon here.
 */
export function StatusCard({
  title,
  detail,
  alert,
  action,
  children,
}: {
  fill?: string;
  ios?: string;
  android?: string;
  title: string;
  detail?: string;
  alert?: boolean;
  action?: { label: string; onPress: () => void };
  children?: ReactNode;
}) {
  const { c } = useTheme();
  return (
    <InkCard style={{ gap: 16 }}>
      <View style={{ gap: 6 }}>
        <Text variant="heading" color={c.heroInk} accessibilityRole="header">
          {title}
        </Text>
        {detail ? (
          <Text variant="caption" color={alert ? c.heroDanger : c.heroSoft}>
            {detail}
          </Text>
        ) : null}
      </View>
      {children}
      {action && <Button tone="accent" label={action.label} onPress={action.onPress} />}
    </InkCard>
  );
}

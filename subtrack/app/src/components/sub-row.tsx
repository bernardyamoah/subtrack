import { View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { brandColors } from '@/data/brands';
import { useToday } from '@/data/today';
import { cedi, daysUntil, dueLabel } from '@/domain/money';
import type { Subscription } from '@/domain/types';
import { useTheme } from '@/theme/theme';
import { accent } from '@/theme/tokens';

const cycleLabel = { weekly: 'Weekly', monthly: 'Monthly', yearly: 'Yearly' } as const;

/**
 * A subscription in a list. Rows are quiet (the logo carries the brand); only a
 * `featured` row, the one charge to look at first, gets the full brand colour.
 * Urgency shows on the due label: tomato within two days.
 */
export function SubRow({ sub, onPress, featured }: { sub: Subscription; onPress?: () => void; featured?: boolean }) {
  const today = useToday();
  const { c } = useTheme();
  const days = daysUntil(sub.nextCharge, today);
  const branded = featured && brandColors[sub.brand];
  const fg = branded ? '#FFFFFF' : c.ink;

  return (
    <PressCard
      onPress={onPress}
      fill={branded || undefined}
      outline={branded ? accent.lineOnAccent : undefined}
      shadow={branded ? undefined : 'transparent'}
      accessibilityLabel={`${sub.name}, ${cedi(sub.amount)}, ${dueLabel(sub.nextCharge, today)}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 }}>
      <BrandIcon slug={sub.brand} label={sub.name} outline={branded ? '#FFFFFF' : undefined} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="name" color={fg} numberOfLines={1}>
          {sub.name}
        </Text>
        <Text variant="detail" color={branded ? '#FFFFFFCC' : c.inkSoft} numberOfLines={1}>
          {cycleLabel[sub.cycle]} · {sub.sourceLabel}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text variant="name" color={fg} selectable>
          {cedi(sub.amount)}
        </Text>
        <Text variant="label" color={branded ? '#FFE27A' : days <= 2 ? accent.tomato : c.inkSoft}>
          {dueLabel(sub.nextCharge, today)}
        </Text>
      </View>
    </PressCard>
  );
}

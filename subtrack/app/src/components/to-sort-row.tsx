import { router } from 'expo-router';
import { View } from 'react-native';

import { Icon } from '@/components/icon';
import { PressCard } from '@/components/press-card';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/**
 * "To sort" (K01's review row): a `surface` row, radius 20, with the count in a small `ink` circle, the label
 * and a chevron. Opens the To sort deck. Nothing when there's nothing to sort. `flat`: no fill, hairlines above and below.
 */
export function ToSortRow({ count, label = 'Payments to sort', flat }: { count: number; label?: string; flat?: boolean }) {
  const { c } = useTheme();
  if (!count) return null;
  return (
    <PressCard
      onPress={() => router.push('/spend/sort')}
      accessibilityLabel={`${count} payment${count === 1 ? '' : 's'} to sort`}
      fill={flat ? 'transparent' : undefined}
      style={[{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 14, paddingHorizontal: 16 }, flat && { borderRadius: 0, paddingHorizontal: 4, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.aHairline }]}>
      <View style={{ minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: c.aInk, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="caption" color={c.aOnInk} style={{ fontFamily: fonts.body }}>
          {count}
        </Text>
      </View>
      <Text variant="body" style={{ flex: 1 }}>
        {label}
      </Text>
      <Icon ios="chevron.right" android="chevron_right" size={20} color={c.aText2} />
    </PressCard>
  );
}

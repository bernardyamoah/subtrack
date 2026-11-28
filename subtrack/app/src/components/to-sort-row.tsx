import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { fonts, radius } from '@/theme/tokens';

/**
 * "To sort" (K01's review row): a `surface` row, radius 20, with the count in a small `ink` circle, the label
 * and a chevron. Opens the To sort deck. Nothing when there's nothing to sort.
 */
export function ToSortRow({ count, label = 'Payments to sort' }: { count: number; label?: string }) {
  const { c } = useTheme();
  if (!count) return null;
  return (
    <Pressable
      onPress={() => router.push('/spend/sort')}
      accessibilityRole="button"
      accessibilityLabel={`${count} payment${count === 1 ? '' : 's'} to sort`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 14, paddingHorizontal: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: pressed ? c.fill : c.surface })}>
      <View style={{ minWidth: 28, height: 28, paddingHorizontal: 8, borderRadius: radius.pill, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="caption" color={c.canvas} style={{ fontFamily: fonts.bodySemi }}>
          {count}
        </Text>
      </View>
      <Text variant="body" style={{ flex: 1 }}>
        {label}
      </Text>
      <Icon ios="chevron.right" android="chevron_right" size={20} color={c.inkSoft} />
    </Pressable>
  );
}

import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useTheme } from '@/theme/theme';
import { accent, border, radius } from '@/theme/tokens';

/** "N payments to sort": a quiet row that opens the To sort deck (nothing when there's nothing). */
export function ToSortRow({ count }: { count: number }) {
  const { c } = useTheme();
  if (!count) return null;
  return (
    <Pressable
      onPress={() => router.push('/spend/sort')}
      accessibilityRole="button"
      accessibilityLabel={`${count} payments to sort`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: pressed ? c.paper2 : c.surface, borderWidth: border.soft, borderColor: c.line })}>
      <View style={{ width: 32, height: 32, borderRadius: 10, backgroundColor: accent.sun, borderWidth: border.soft, borderColor: accent.lineOnAccent, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="name" color={accent.onAccent} style={{ fontSize: 15 }}>
          {count}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="name" style={{ fontSize: 15 }}>
          {count} payment{count === 1 ? '' : 's'} to sort
        </Text>
      </View>
      <Icon ios="chevron.right" android="chevron_right" size={20} color={c.ink} />
    </Pressable>
  );
}

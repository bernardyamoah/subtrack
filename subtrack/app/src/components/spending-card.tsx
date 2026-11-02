import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Text } from '@/components/text';
import { useExpenses, useToSort } from '@/data/spending';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { inMonth, monthOf, total } from '@/domain/spending';
import { useTheme } from '@/theme/theme';
import { accent, border, radius } from '@/theme/tokens';

/**
 * Home's way into the spending log: a quiet card under the tiles (subscriptions stay the
 * hero). The only colour is the "to sort" chip, and only when there's something to sort.
 */
export function SpendingCard() {
  const { c } = useTheme();
  const today = useToday();
  const expenses = useExpenses();
  const toSort = useToSort();
  if (!expenses.length) return null;
  const month = new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  const spent = total(inMonth(expenses, monthOf(today)));
  return (
    <Pressable
      onPress={() => router.navigate({ pathname: '/(tabs)/insights', params: { scope: 'all' } })}
      accessibilityRole="button"
      accessibilityLabel={`Spent in ${month}: ${cedi(spent)} in all${toSort.length ? `, ${toSort.length} to sort` : ''}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: radius.md, backgroundColor: pressed ? c.paper2 : c.surface, borderWidth: border.soft, borderColor: c.line })}>
      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: accent.mint, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' }}>
        <Icon ios="wallet.pass" android="account_balance_wallet" size={18} color={accent.onAccent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" soft>
          Spent in {month}
        </Text>
        <Text variant="name">{cedi(spent)} in all</Text>
      </View>
      {toSort.length > 0 && (
        <View style={{ paddingVertical: 5, paddingHorizontal: 10, borderRadius: 999, backgroundColor: accent.sun, borderWidth: border.soft, borderColor: accent.lineOnAccent }}>
          <Text variant="label" color={accent.onAccent}>
            {toSort.length} to sort
          </Text>
        </View>
      )}
      <Icon ios="chevron.right" android="chevron_right" size={20} color={c.ink} />
    </Pressable>
  );
}

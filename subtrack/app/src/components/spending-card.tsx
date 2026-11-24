import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/icon';
import { Chip } from '@/components/ink';
import { Text } from '@/components/text';
import { useExpenses, useToSort } from '@/data/spending';
import { useToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { inMonth, monthOf, total } from '@/domain/spending';
import { useTheme } from '@/theme/theme';
import { radius } from '@/theme/tokens';

/** The wallet glyph in a 36 px `fill` tile, shared by the safe and spending cards. */
export function WalletTile() {
  const { c } = useTheme();
  return (
    <View style={{ width: 36, height: 36, borderRadius: radius.sm, borderCurve: 'continuous', backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' }}>
      <Icon ios="wallet.pass" android="account_balance_wallet" size={18} color={c.ink} />
    </View>
  );
}

/**
 * Home's way into the spending log when there's no balance to work a safe-to-spend from (K08, third state):
 * "Spent in November" and the month's figure, plus an `ink` "N to sort" chip when there's something to sort.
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
      accessibilityLabel={`Spent in ${month}: ${cedi(spent)}${toSort.length ? `, ${toSort.length} to sort` : ''}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: pressed ? c.fill : c.surface })}>
      <WalletTile />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="caption" soft>
          Spent in {month}
        </Text>
        <Text variant="heading">{cedi(spent)}</Text>
      </View>
      {toSort.length > 0 && <Chip tone="ink" label={`${toSort.length} to sort`} />}
    </Pressable>
  );
}

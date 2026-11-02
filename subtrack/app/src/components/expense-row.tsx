import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { CategoryIcon } from '@/components/category-icon';
import { Text } from '@/components/text';
import { sourceLabels } from '@/data/brands';
import { categoryOf, type Category, type Expense } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { cedi } from '@/domain/money';
import { useTheme } from '@/theme/theme';

export const paidFrom = (source: Expense['source']) => (source === 'cash' ? 'Cash' : sourceLabels[source]);

/**
 * One payment in a list: a subscription keeps its logo and plan name; everything else shows
 * its category's icon. The line under says where it's filed and what paid for it.
 */
export function ExpenseRow({ e, categories, first, sub, onPress, hideCategory }: { e: Expense; categories: Category[]; first: boolean; sub?: string; onPress?: () => void; hideCategory?: boolean }) {
  const { c } = useTheme();
  const subs = useSubscriptions();
  const plan = e.subId ? subs.find((s) => s.id === e.subId) : undefined;
  const cat = categoryOf(e.category, categories);
  // A hand-logged payment is named after its category: don't say it twice.
  const line = sub ?? [hideCategory || e.name === cat.label ? null : cat.label, paidFrom(e.source), e.usd ? `$${e.usd}` : null, e.note ? `“${e.note}”` : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress ?? (() => router.push(`/spend/${e.id}`))}
      accessibilityRole="button"
      accessibilityLabel={`${e.name}, ${cedi(e.amount)}, ${line}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 14, borderTopWidth: first ? 0 : 1, borderTopColor: c.inkFaint, backgroundColor: pressed ? c.paper2 : 'transparent' })}>
      {plan || e.brand ? <BrandIcon slug={plan?.brand ?? e.brand!} label={e.name} size={36} /> : <CategoryIcon category={cat} />}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="name" style={{ fontSize: 15 }} numberOfLines={1}>
          {e.name}
        </Text>
        <Text variant="detail" soft numberOfLines={1}>
          {line}
        </Text>
      </View>
      <Text variant="name" style={{ fontSize: 15 }}>
        {e.usd ? '≈ ' : ''}
        {cedi(e.amount)}
      </Text>
    </Pressable>
  );
}

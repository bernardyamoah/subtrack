import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { CategoryIcon } from '@/components/category-icon';
import { Text } from '@/components/text';
import { sourceLabels } from '@/data/brands';
import { categoryOf, type Category, type Expense } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { cedi, original } from '@/domain/money';
import { useTheme } from '@/theme/theme';
import { fonts } from '@/theme/tokens';

export const paidFrom = (source: Expense['source']) => (source === 'cash' ? 'Cash' : sourceLabels[source]);
/** "4:12 pm" from an ISO datetime, in the phone's time zone. */
export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?([ap])\.?m\.?/i, ' $1m').toLowerCase();

/**
 * One payment in a list: a subscription keeps its logo and plan name; everything else shows
 * its category's icon. The line under says where it's filed and what paid for it. Ink row: 14 / 16
 * padding, a hairline inset to the text between rows, `fill` when pressed.
 */
export function ExpenseRow({ e, categories, first, sub, onPress, hideCategory }: { e: Expense; categories: Category[]; first: boolean; sub?: string; onPress?: () => void; hideCategory?: boolean }) {
  const { c } = useTheme();
  const subs = useSubscriptions();
  const plan = e.subId ? subs.find((s) => s.id === e.subId) : undefined;
  const cat = categoryOf(e.category, categories);
  // A hand-logged payment is named after its category: don't say it twice.
  const line = sub ?? [hideCategory || e.name === cat.label ? null : cat.label, paidFrom(e.source), e.fx ? original(e.fx.amount, e.fx.currency) : e.usd ? `$${e.usd}` : null, e.note ? `“${e.note}”` : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      onPress={onPress ?? (() => router.push(`/spend/${e.id}`))}
      accessibilityRole="button"
      accessibilityLabel={`${e.name}, ${cedi(e.amount)}, ${line}${e.at ? `, ${timeOf(e.at)}` : ''}`}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, backgroundColor: pressed ? c.fill : 'transparent' })}>
      {plan || e.brand ? <BrandIcon slug={plan?.brand ?? e.brand!} label={e.name} size={36} /> : <CategoryIcon category={cat} size={36} />}
      {/* The hairline sits on the text side, so it starts where the titles do. */}
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingRight: 16, borderTopWidth: first ? 0 : 1, borderTopColor: c.hairline }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="body" numberOfLines={1}>
            {e.name}
          </Text>
          <Text variant="caption" soft numberOfLines={1}>
            {line}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text variant="body" style={{ fontFamily: fonts.bodySemi }}>
            {e.usd || e.fx ? '≈ ' : ''}
            {cedi(e.amount)}
          </Text>
          {e.at && (
            <Text variant="caption" soft>
              {timeOf(e.at)}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

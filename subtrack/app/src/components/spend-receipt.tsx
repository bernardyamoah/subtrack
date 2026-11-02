import type { Ref } from 'react';
import { Image, View } from 'react-native';

import { Barcode, FAINT, INK, MARK, money, Perforation, printed, SOFT, Ticket, type ReceiptRef } from '@/components/receipt';
import { Text } from '@/components/text';
import { categoryOf, type Category } from '@/data/spending';
import { shownAs, shownPlain as cedi } from '@/domain/money';
import { byCategory, total, type Expense } from '@/domain/spending';

const Row = ({ color, label, amount }: { color: string; label: string; amount: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: color, borderWidth: 1, borderColor: '#1E171233' }} />
    <Text variant="detail" color={INK} style={{ fontSize: 13, flexShrink: 1 }} numberOfLines={1}>
      {label}
    </Text>
    {/* Dotted leader, like a till roll. */}
    <View style={{ flex: 1, borderBottomWidth: 1.5, borderStyle: 'dotted', borderColor: '#1E171240', marginTop: 6 }} />
    <Text variant="label" color={INK} style={{ fontSize: 13, fontVariant: ['tabular-nums'] }}>
      {amount}
    </Text>
  </View>
);

/** A month's spending as a till receipt: each category, biggest first, with the total spent. */
export function SpendReceipt({ list, categories, month, bg, ref }: { list: Expense[]; categories: Category[]; month: string; bg: string; ref?: Ref<ReceiptRef> }) {
  const split = byCategory(list);
  const sum = total(list);
  return (
    <Ticket ref={ref} bg={bg}>
      <View style={{ alignItems: 'center', gap: 4, paddingTop: 22, paddingBottom: 14, paddingHorizontal: 22 }}>
        <Image source={MARK} style={{ width: 48, height: 48, borderRadius: 12 }} accessibilityLabel="subtrack" />
        <Text variant="heading" color={INK} style={{ fontSize: 20 }}>
          subtrack
        </Text>
        <Text variant="detail" color={SOFT} style={{ fontSize: 12 }}>
          My spending · {month}
        </Text>
        <Text variant="label" color={FAINT} style={{ fontSize: 10, letterSpacing: 0.4 }}>
          Printed {printed()}
        </Text>
      </View>
      <Perforation bg={bg} />
      <View style={{ gap: 7, paddingHorizontal: 22, paddingTop: 8, paddingBottom: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 2 }}>
          <Text variant="label" color={FAINT} style={{ fontSize: 10, letterSpacing: 0.8 }}>
            CATEGORY
          </Text>
          <Text variant="label" color={FAINT} style={{ fontSize: 10, letterSpacing: 0.8 }}>
            {shownAs().prefix.trim()}
          </Text>
        </View>
        {split.map((s) => {
          const cat = categoryOf(s.category, categories);
          return <Row key={s.category} color={cat.color} label={cat.label} amount={money(s.amount)} />;
        })}
      </View>
      <Perforation bg={bg} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 22, paddingTop: 6 }}>
        <Text variant="name" color={INK} style={{ fontSize: 13, letterSpacing: 1 }}>
          TOTAL SPENT
        </Text>
        <Text variant="heading" color={INK} style={{ fontSize: 24 }}>
          {cedi(sum)}
        </Text>
      </View>
      <Text variant="detail" color={SOFT} style={{ fontSize: 11, textAlign: 'center', paddingTop: 4 }}>
        {list.length === 1 ? '1 payment' : `${list.length} payments`} · {month}
      </Text>
      <Barcode code={`ST-SPEND-${month.slice(0, 3).toUpperCase()}-${Math.round(sum)}`} />
    </Ticket>
  );
}

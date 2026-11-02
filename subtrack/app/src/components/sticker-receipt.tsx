import type { ReactNode, Ref } from 'react';
import { Image, View } from 'react-native';

import { BrandIcon } from '@/components/brand-icon';
import { INK, MARK, money, PAPER, type ReceiptRef, SOFT } from '@/components/receipt';
import { Text } from '@/components/text';
import { categoryOf, type Category } from '@/data/spending';
import { monthlyEquivalent, shownAs, shownPlain as cedi } from '@/domain/money';
import { byCategory, total, type Expense } from '@/domain/spending';
import type { Subscription } from '@/domain/types';
import { accent, border, elevation, radius } from '@/theme/tokens';

// A sun-yellow sticker, the same in light and dark mode: the saved image has no page behind it.
const W = 330;
const LIFT = elevation.offset;
/** "1 Nov 2026": the day the sticker was made. */
const stamped = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

const Leader = () => <View style={{ flex: 1, borderBottomWidth: 1.5, borderStyle: 'dotted', borderColor: '#1E171240', marginTop: 6 }} />;
const Amount = ({ children }: { children: string }) => (
  <Text variant="label" color={INK} style={{ fontSize: 13 }}>
    {children}
  </Text>
);
const Name = ({ children }: { children: string }) => (
  <Text variant="detail" color={INK} style={{ fontSize: 13, flexShrink: 1 }} numberOfLines={1}>
    {children}
  </Text>
);

/**
 * The sticker itself: mark, month and count up top, the total loud, the rows on a cream panel,
 * the signature and date in the foot. Built to be shared as a picture.
 */
function Sticker({ month, count, total, note, columns, children, ref }: { month: string; count: string; total: number; note: string; columns: [string, string]; children: ReactNode; ref?: Ref<ReceiptRef> }) {
  return (
    // The wrapper is what gets captured; it stays transparent and leaves room for the shadow.
    <View ref={ref} collapsable={false} style={{ padding: 10, paddingBottom: 10 + LIFT, alignSelf: 'center' }}>
      {/* The hard shadow is its own slab so every capture draws it the same way. */}
      <View style={{ position: 'absolute', left: 10, right: 10, top: 10 + LIFT, bottom: 10, borderRadius: radius.lg, backgroundColor: INK }} />
      <View style={{ width: W, padding: 20, gap: 16, backgroundColor: accent.sun, borderWidth: border.width, borderColor: INK, borderRadius: radius.lg }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Image source={MARK} style={{ width: 44, height: 44, borderRadius: 12, borderWidth: border.width, borderColor: INK }} accessibilityLabel="subtrack" />
          <View style={{ alignItems: 'flex-end', gap: 3 }}>
            <Text variant="label" color={INK} style={{ fontSize: 11, letterSpacing: 1.2 }}>
              {month.toUpperCase()}
            </Text>
            <Text variant="detail" color={SOFT} style={{ fontSize: 12 }}>
              {count}
            </Text>
          </View>
        </View>

        <View style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6 }}>
            <Text variant="heading" color={INK} style={{ fontSize: 22, lineHeight: 26, paddingBottom: 9 }}>
              {shownAs().prefix.trim()}
            </Text>
            <Text variant="display" color={INK} style={{ fontSize: 56, lineHeight: 58 }}>
              {money(total)}
            </Text>
          </View>
          <Text variant="detail" color={SOFT} style={{ fontSize: 13 }}>
            {note}
          </Text>
        </View>

        <View style={{ gap: 6, paddingTop: 10, paddingBottom: 12, paddingHorizontal: 14, backgroundColor: PAPER, borderWidth: border.width, borderColor: INK, borderRadius: radius.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingBottom: 2 }}>
            {columns.map((c) => (
              <Text key={c} variant="label" color={SOFT} style={{ fontSize: 10, letterSpacing: 0.8 }}>
                {c}
              </Text>
            ))}
          </View>
          {children}
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Image source={MARK} style={{ width: 16, height: 16, borderRadius: 4 }} />
            <Text variant="name" color={INK} style={{ fontSize: 12 }}>
              subtrack
            </Text>
          </View>
          <Text variant="detail" color={SOFT} style={{ fontSize: 11 }}>
            Printed {stamped()}
          </Text>
        </View>
      </View>
    </View>
  );
}

/** Every subscription on one sticker, biggest first, with the month's total loud. */
export function StickerReceipt({ subs, month, ref }: { subs: Subscription[]; month: string; ref?: Ref<ReceiptRef> }) {
  const sorted = [...subs].sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a));
  const sum = subs.reduce((n, s) => n + monthlyEquivalent(s), 0);
  const prefix = shownAs().prefix.trim();
  return (
    <Sticker ref={ref} month={month} count={`${subs.length} ${subs.length === 1 ? 'subscription' : 'subscriptions'}`} total={sum} note={`a month · ${cedi(sum * 12)} a year`} columns={['PLAN', `${prefix} A MONTH`]}>
      {sorted.map((s) => (
        <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <BrandIcon slug={s.brand} label={s.name} size={16} />
          <Name>{s.name}</Name>
          {s.cycle === 'yearly' && (
            <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill, backgroundColor: '#1E171214' }}>
              <Text variant="label" color={SOFT} style={{ fontSize: 10 }}>
                yearly
              </Text>
            </View>
          )}
          <Leader />
          <Amount>{money(monthlyEquivalent(s))}</Amount>
        </View>
      ))}
    </Sticker>
  );
}

/** A month's spending on one sticker: each category, biggest first, with what went out loud. */
export function SpendSticker({ list, categories, month, ref }: { list: Expense[]; categories: Category[]; month: string; ref?: Ref<ReceiptRef> }) {
  const split = byCategory(list);
  const sum = total(list);
  return (
    <Sticker ref={ref} month={month} count={list.length === 1 ? '1 payment' : `${list.length} payments`} total={sum} note="spent this month" columns={['CATEGORY', shownAs().prefix.trim()]}>
      {split.map((s) => {
        const cat = categoryOf(s.category, categories);
        return (
          <View key={s.category} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: cat.color, borderWidth: 1, borderColor: '#1E171233' }} />
            <Name>{cat.label}</Name>
            <Leader />
            <Amount>{money(s.amount)}</Amount>
          </View>
        );
      })}
    </Sticker>
  );
}

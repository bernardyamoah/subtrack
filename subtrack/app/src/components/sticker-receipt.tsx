import type { Ref } from 'react';

import { SubsStatement, type OnCanvas, type PaperTone, type ReceiptRef, type ReceiptStyle } from '@/components/receipt';
import { CategoryStatement } from '@/components/spend-receipt';
import type { Category } from '@/data/spending';
import type { Expense } from '@/domain/spending';
import type { Subscription } from '@/domain/types';

// The yellow sticker is retired: the summary is now a receipt in the chosen style (design/receipts/SPEC.md ›
// Summary), saved with its page colour behind it. The names stay so the Export screen keeps working.

/** Every subscription on one receipt, biggest first, with the monthly total. */
export function StickerReceipt(props: { subs: Subscription[]; month: string; paper?: PaperTone; style?: ReceiptStyle; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> }) {
  return <SubsStatement {...props} />;
}

/** A month's spending on one receipt: each category, biggest first, with what went out. */
export function SpendSticker(props: { list: Expense[]; categories: Category[]; month: string; paper?: PaperTone; style?: ReceiptStyle; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> }) {
  return <CategoryStatement {...props} />;
}

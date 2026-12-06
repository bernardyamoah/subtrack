import type { Ref } from 'react';

import { SubsStatement, type OnCanvas, type ReceiptRef } from '@/components/receipt';
import type { Subscription } from '@/domain/types';

// The yellow sticker is retired: the summary is now a till roll receipt (design/receipts/SPEC.md ›
// Summary), saved with its page colour behind it. The names stay so the Export screen keeps working.

/** Every subscription on one receipt, biggest first, with the monthly total. */
export function StickerReceipt(props: { subs: Subscription[]; month: string; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> }) {
  return <SubsStatement {...props} />;
}

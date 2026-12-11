import type { Ref } from 'react';

import { code4, ColumnLine, DocReceipt, money, plural, RollEnd, RollHead, Rule, TillLine, time24, type OnCanvas, type Paging, type ReceiptDoc, type ReceiptRef } from '@/components/receipt';
import { categoryOf } from '@/data/spending';
import { shownAs } from '@/domain/money';
import { FEES, total, type Expense } from '@/domain/spending';

const isFee = (e: Expense) => e.category === FEES && e.origin === 'sms';
const round = (n: number) => Math.round(n * 100) / 100;

/** Till roll parts of the day: Morning (before 12), Afternoon (before 17), Night, and No time. */
const PARTS = ['Morning', 'Afternoon', 'Night', 'No time'] as const;
const partOf = (e: Expense) => {
  if (!e.at) return 'No time';
  const h = new Date(e.at).getHours();
  return h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Night';
};

/**
 * 33c One day: every payment with its time; fees and E-levy; the total; the safe-to-spend line for today.
 * Parts by time of day, then Fees and E-levy, "Total". `names` off prints each payment's category instead of the
 * shop (for sharing a day without saying where you were).
 */
export function DayReceipt({
  list,
  date,
  safe,
  onCanvas,
  ref,
  names = true,
  ...paging
}: { list: Expense[]; date: string; bg?: string; safe?: { perDay: number; left: number }; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef>; names?: boolean } & Paging) {
  const sum = total(list);
  const fees = list.filter(isFee);
  const rows = list.filter((e) => !isFee(e)).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''));
  const levy = round(fees.reduce((n, e) => n + (e.levy ?? 0), 0));
  const transfer = round(total(fees) - levy);
  const code = `ST-${date.slice(8)}${date.slice(5, 7)}-${code4(sum)}`;

  const title = new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(/,/g, '');
  const feeAt = fees.find((e) => e.at)?.at;
  const feeTime = feeAt ? time24(feeAt) : null;
  const note = safe ? (safe.left >= 0 ? `Safe today ${money(safe.perDay)}, ${money(safe.left)} left` : `Safe today ${money(safe.perDay)}, ${money(-safe.left)} over`) : undefined;
  const parts = PARTS.map((p) => ({ p, of: rows.filter((e) => partOf(e) === p) })).filter((x) => x.of.length);
  const feeLines = [transfer > 0 ? { key: 'transfer', name: 'Transfer fee', amount: transfer } : null, levy > 0 ? { key: 'levy', name: 'E-levy', amount: levy } : null].filter((x) => !!x);
  const doc: ReceiptDoc = {
    code,
    head: (
      <>
        <RollHead title={title} caption={plural(rows.length, 'payment', 'payments')} />
        <Rule above={16} below={12} />
      </>
    ),
    cols: () => <ColumnLine left="Item" right={shownAs().mark} />,
    sections: [
      ...parts.map(({ p, of }) => ({
        key: p,
        label: p,
        sum: money(total(of)),
        gap: 4,
        rows: of.map((e) => ({ key: e.id, node: <TillLine time={e.at ? time24(e.at) : null} name={names ? e.name : categoryOf(e.category).label} amount={money(e.amount)} /> })),
      })),
      ...(fees.length ? [{ key: 'fees', label: 'Fees and E-levy', sum: money(total(fees)), gap: 4, rows: feeLines.map((f) => ({ key: f.key, node: <TillLine time={feeTime} name={f.name} amount={money(f.amount)} /> })) }] : []),
    ],
    end: [<RollEnd key="total" label="Total" cedis={sum} note={note} code={code} />],
  };
  return <DocReceipt ref={ref} doc={doc} onCanvas={onCanvas} {...paging} />;
}

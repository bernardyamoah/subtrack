import type { Ref } from 'react';

import { paidFrom } from '@/components/expense-row';
import { code4, ColumnLine, DocReceipt, Extra, money, plural, RollEnd, RollHead, Rule, TillLine, time24, type OnCanvas, type Paging, type ReceiptDoc, type ReceiptRef } from '@/components/receipt';
import { getToday } from '@/data/today';
import { categoryOf, type Category } from '@/data/spending';
import { shownAs } from '@/domain/money';
import { byCategory, FEES, total, type Expense } from '@/domain/spending';

const isFee = (e: Expense) => e.category === FEES && e.origin === 'sms';
const dayHead = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/,/g, '');

type Line = { key: string; time: string | null; name: string; category: string | null; account: string | null; fees: string[]; amount: number };

/** A day's lines, newest first: every payment with its time, category and account; the day's fees as one line. */
function linesOf(list: Expense[], categories: Category[]): Line[] {
  const fees = list.filter(isFee);
  const rows: Line[] = list
    .filter((e) => !isFee(e))
    .sort((a, b) => (b.at ?? '').localeCompare(a.at ?? ''))
    .map((e) => ({ key: e.id, time: e.at ? time24(e.at) : null, name: e.name, category: categoryOf(e.category, categories).label, account: paidFrom(e.source), fees: [], amount: e.amount }));
  if (fees.length) {
    const levy = Math.round(fees.reduce((n, e) => n + (e.levy ?? 0), 0) * 100) / 100;
    const transfer = Math.round((total(fees) - levy) * 100) / 100;
    const parts = [transfer > 0 ? `Transfer fee ${money(transfer)}` : null, levy > 0 ? `E-levy ${money(levy)}` : null].filter((x): x is string => !!x);
    rows.push({ key: `${fees[0].date}-fees`, time: null, name: 'Fees and E-levy', category: null, account: null, fees: parts, amount: total(fees) });
  }
  return rows;
}

/**
 * R4 A month's spending: days newest first with the day total; each payment with its time, category and account;
 * By category; Paid from with a total per account; the total spent. Days are parts, "Total spent".
 */
export function ItemsReceipt({
  list,
  categories,
  month,
  onCanvas,
  ref,
  ...paging
}: { list: Expense[]; categories: Category[]; month: string; bg?: string; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> } & Paging) {
  const sum = total(list);
  const days = [...new Set(list.map((e) => e.date))].sort().reverse();
  const count = list.filter((e) => !isFee(e)).length;
  const split = byCategory(list);
  const accounts = [...list.reduce((m, e) => m.set(paidFrom(e.source), (m.get(paidFrom(e.source)) ?? 0) + e.amount), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

  // The month's days: from the payments' month, else this month.
  const today = getToday();
  const key = (days[0] ?? today).slice(0, 7);
  const [y, m] = key.split('-').map(Number);
  const shortMonth = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  const range = days.length ? (days.length === 1 ? `${Number(days[0].slice(8))} ${shortMonth}` : `${Number(days[days.length - 1].slice(8))} to ${Number(days[0].slice(8))} ${shortMonth}`) : '';
  const caption = range ? `${plural(count, 'payment', 'payments')}, ${range}` : plural(count, 'payment', 'payments');
  const code = `ST-SP-${month.slice(0, 3).toUpperCase()}-${code4(sum)}`;
  const byDay = days.map((d) => {
    const ofDay = list.filter((e) => e.date === d);
    return { d, sum: money(total(ofDay)), lines: linesOf(ofDay, categories) };
  });

  const doc: ReceiptDoc = {
    code,
    head: (
      <>
        <RollHead title={month} caption={caption} />
        <Rule above={16} below={12} />
      </>
    ),
    cols: () => <ColumnLine left="Item" right={shownAs().mark} />,
    sections: byDay.map(({ d, sum: daySum, lines }) => ({
      key: d,
      label: dayHead(d),
      sum: daySum,
      gap: 6,
      rows: lines.map((l) => ({
        key: l.key,
        node: <TillLine name={l.name} amount={money(l.amount)} meta={l.fees.length ? l.fees.join(' · ') : [l.time, l.category, l.account].filter(Boolean).join(' · ')} />,
      })),
    })),
    end: [
      <Extra key="category" label="By category">
        {split.map((s) => (
          <TillLine key={s.category} name={categoryOf(s.category, categories).label} amount={money(s.amount)} />
        ))}
      </Extra>,
      <Extra key="from" label="Paid from">
        {accounts.map(([name, amount]) => (
          <TillLine key={name} name={name} amount={money(amount)} />
        ))}
      </Extra>,
      <RollEnd key="total" label="Total spent" cedis={sum} note={`${plural(count, 'payment', 'payments')} from ${plural(accounts.length, 'account', 'accounts')}`} code={code} />,
    ],
  };
  return <DocReceipt ref={ref} doc={doc} onCanvas={onCanvas} {...paging} />;
}

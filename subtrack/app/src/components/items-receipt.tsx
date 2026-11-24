import type { Ref } from 'react';

import { paidFrom } from '@/components/expense-row';
import {
  code4,
  ColumnHead,
  ColumnLine,
  Extra,
  FUTURE_TICK,
  Group,
  DocReceipt,
  Header,
  money,
  plural,
  RollEnd,
  RollHead,
  Row,
  Rule,
  Strip,
  Stub,
  SumLine,
  TillLine,
  time24,
  Title,
  useReceiptStyle,
  type OnCanvas,
  type PaperTone,
  type Paging,
  type ReceiptDoc,
  type ReceiptRef,
  type ReceiptStyle,
} from '@/components/receipt';
import { getToday } from '@/data/today';
import { categoryOf, type Category } from '@/data/spending';
import { shownAs, shownPlain } from '@/domain/money';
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
 * By category; Paid from with a total per account; the total spent. Till roll: days are parts, "Total spent".
 * Statement: stub "Spent in {month}" with the day strip (future days fainter, the largest day yellow).
 */
export function ItemsReceipt({
  list,
  categories,
  month,
  paper,
  style,
  onCanvas,
  ref,
  ...paging
}: { list: Expense[]; categories: Category[]; month: string; bg?: string; paper?: PaperTone; style?: ReceiptStyle; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> } & Paging) {
  const kind = useReceiptStyle(style);
  const sum = total(list);
  const days = [...new Set(list.map((e) => e.date))].sort().reverse();
  const count = list.filter((e) => !isFee(e)).length;
  const fees = total(list.filter(isFee));
  const split = byCategory(list);
  const accounts = [...list.reduce((m, e) => m.set(paidFrom(e.source), (m.get(paidFrom(e.source)) ?? 0) + e.amount), new Map<string, number>())].sort((a, b) => b[1] - a[1]);

  // The month's days: from the payments' month, else this month.
  const today = getToday();
  const key = (days[0] ?? today).slice(0, 7);
  const [y, m] = key.split('-').map(Number);
  const length = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const shortMonth = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' });
  const range = days.length ? (days.length === 1 ? `${Number(days[0].slice(8))} ${shortMonth}` : `${Number(days[days.length - 1].slice(8))} to ${Number(days[0].slice(8))} ${shortMonth}`) : '';
  const caption = range ? `${plural(count, 'payment', 'payments')}, ${range}` : plural(count, 'payment', 'payments');
  const code = `ST-SP-${month.slice(0, 3).toUpperCase()}-${code4(sum)}`;
  const byDay = days.map((d) => {
    const ofDay = list.filter((e) => e.date === d);
    return { d, sum: money(total(ofDay)), lines: linesOf(ofDay, categories) };
  });

  if (kind === 'tillroll') {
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
      end: () => [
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
    return <DocReceipt ref={ref} kind={kind} doc={doc} paper={paper} onCanvas={onCanvas} {...paging} />;
  }

  const perDay = Array.from({ length }, () => 0);
  for (const e of list) if (e.date.startsWith(key)) perDay[Number(e.date.slice(8)) - 1] += e.amount;
  const top = perDay.indexOf(Math.max(...perDay));
  const bars = perDay.map((v, i) => ({ value: v, tick: `${key}-${String(i + 1).padStart(2, '0')}` > today ? FUTURE_TICK : undefined }));
  const monthWord = month.split(' ')[0];

  const doc: ReceiptDoc = {
    code,
    head: (
      <>
        <Header type="Spending" />
        <Title title={month} caption={caption} />
      </>
    ),
    cols: (first) => <ColumnHead top={first ? undefined : 0} cols={[{ label: 'Time', width: 44 }, { label: 'Paid to', flex: true }, { label: shownAs().mark }]} />,
    sections: byDay.map(({ d, sum: daySum, lines }) => ({
      key: d,
      label: dayHead(d),
      sum: daySum,
      gap: 12,
      rows: lines.map((l) => ({ key: l.key, node: <Row time={l.time} name={l.name} meta={l.fees.length ? l.fees.join(', ') : `${l.category} · ${l.account}`} amount={money(l.amount)} /> })),
    })),
    end: (alone) => [
      <Group key="category" head="By category" gap={6}>
        {split.map((s) => (
          <SumLine key={s.category} label={categoryOf(s.category, categories).label} amount={money(s.amount)} softLabel={false} />
        ))}
      </Group>,
      <Group key="from" head="Paid from" last={alone} gap={6}>
        {accounts.map(([name, amount]) => (
          <SumLine key={name} label={name} amount={money(amount)} softLabel={false} />
        ))}
      </Group>,
    ],
    stub: (
      <Stub
        label={`Spent in ${monthWord}`}
        cedis={sum}
        caption={fees > 0 ? `${plural(count, 'payment', 'payments')}, ${shownPlain(fees)} in fees and E-levy` : plural(count, 'payment', 'payments')}
        strip={<Strip bars={bars} sun={top} label={sum > 0 ? `Spending by day, most on ${top + 1} ${shortMonth}` : 'No spending by day'} />}
        axis={['1', '8', '15', '22', String(length)]}
        code={code}
      />
    ),
  };
  return <DocReceipt ref={ref} kind={kind} doc={doc} paper={paper} onCanvas={onCanvas} {...paging} />;
}

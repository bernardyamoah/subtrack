import type { Ref } from 'react';

import { paidFrom } from '@/components/expense-row';
import {
  code4,
  ColumnHead,
  ColumnLine,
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
import { categoryOf } from '@/data/spending';
import { shownAs, shownPlain } from '@/domain/money';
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
 * Till roll: parts by time of day, then Fees and E-levy, "Total". Statement: the time column, Payments, Transfer fee
 * and E-levy, then the stub with the hour strip.
 */
export function DayReceipt({
  list,
  date,
  safe,
  paper,
  style,
  onCanvas,
  ref,
  ...paging
}: { list: Expense[]; date: string; bg?: string; safe?: { perDay: number; left: number }; paper?: PaperTone; style?: ReceiptStyle; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> } & Paging) {
  const kind = useReceiptStyle(style);
  const sum = total(list);
  const fees = list.filter(isFee);
  const rows = list.filter((e) => !isFee(e)).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''));
  const levy = round(fees.reduce((n, e) => n + (e.levy ?? 0), 0));
  const transfer = round(total(fees) - levy);
  const accounts = new Set(list.map((e) => paidFrom(e.source))).size;
  const code = `ST-${date.slice(8)}${date.slice(5, 7)}-${code4(sum)}`;

  if (kind === 'tillroll') {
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
          rows: of.map((e) => ({ key: e.id, node: <TillLine time={e.at ? time24(e.at) : null} name={e.name} amount={money(e.amount)} /> })),
        })),
        ...(fees.length ? [{ key: 'fees', label: 'Fees and E-levy', sum: money(total(fees)), gap: 4, rows: feeLines.map((f) => ({ key: f.key, node: <TillLine time={feeTime} name={f.name} amount={money(f.amount)} /> })) }] : []),
      ],
      end: () => [<RollEnd key="total" label="Total" cedis={sum} note={note} code={code} />],
    };
    return <DocReceipt ref={ref} kind={kind} doc={doc} paper={paper} onCanvas={onCanvas} {...paging} />;
  }

  // The hour strip: what went out in each hour; the largest hour is the yellow bar.
  const hours = Array.from({ length: 24 }, () => 0);
  for (const e of list) if (e.at) hours[new Date(e.at).getHours()] += e.amount;
  const top = hours.indexOf(Math.max(...hours));
  const topLabel = top === 0 ? '12 am' : top < 12 ? `${top} am` : top === 12 ? '12 pm' : `${top - 12} pm`;

  const title = new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).replace(/,/g, '');
  const caption = safe ? (safe.left >= 0 ? `${shownPlain(safe.left)} left of ${shownPlain(safe.perDay)} safe today` : `${shownPlain(-safe.left)} over ${shownPlain(safe.perDay)} safe today`) : undefined;

  const doc: ReceiptDoc = {
    code,
    head: (
      <>
        <Header type="Day slip" />
        <Title title={title} caption={`${plural(rows.length, 'payment', 'payments')} from ${plural(accounts, 'account', 'accounts')}`} />
      </>
    ),
    cols: (first) => <ColumnHead top={first ? undefined : 0} cols={[{ label: 'Time', width: 44 }, { label: 'Paid to', flex: true }, { label: shownAs().mark }]} />,
    sections: [
      {
        key: 'payments',
        gap: 12,
        rows: rows.map((e) => ({ key: e.id, node: <Row time={e.at ? time24(e.at) : null} name={e.name} meta={`${categoryOf(e.category).label} · ${paidFrom(e.source)}`} amount={money(e.amount)} /> })),
      },
    ],
    end: (alone) => [
      <Group key="sums" last={alone} gap={6}>
        <SumLine label="Payments" amount={money(total(rows))} />
        {transfer > 0 ? <SumLine label="Transfer fee" amount={money(transfer)} /> : null}
        {levy > 0 ? <SumLine label="E-levy" amount={money(levy)} /> : null}
      </Group>,
    ],
    stub: (
      <Stub
        label={safe ? 'Spent today' : 'Spent that day'}
        cedis={sum}
        caption={caption}
        strip={<Strip bars={hours.map((v) => ({ value: v }))} sun={top} label={sum > 0 ? `Spending by hour, most at ${topLabel}` : 'No spending by hour'} />}
        axis={['00', '06', '12', '18', '24']}
        code={code}
      />
    ),
  };
  return <DocReceipt ref={ref} kind={kind} doc={doc} paper={paper} onCanvas={onCanvas} {...paging} />;
}

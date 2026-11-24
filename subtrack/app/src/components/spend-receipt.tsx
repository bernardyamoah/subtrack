import type { Ref } from 'react';

import {
  ColumnHead,
  ColumnLine,
  Group,
  Header,
  money,
  Part,
  plural,
  Roll,
  RollEnd,
  RollHead,
  Row,
  Rule,
  Strip,
  Stub,
  Ticket,
  TillLine,
  Title,
  useReceiptStyle,
  type OnCanvas,
  type PaperTone,
  type ReceiptRef,
  type ReceiptStyle,
} from '@/components/receipt';
import { categoryOf, type Category } from '@/data/spending';
import { shownAs } from '@/domain/money';
import { byCategory, total, type Expense } from '@/domain/spending';

const MAX_BARS = 35;

type Props = { list: Expense[]; categories: Category[]; month: string; paper?: PaperTone; style?: ReceiptStyle; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> };

/**
 * A month's spending by category: each category, biggest first, with what went out. Till roll: one part of dotted
 * lines, "Total spent". Statement: stub "Spent in {month}" with one bar per category (the biggest yellow).
 */
export function CategoryStatement({ list, categories, month, paper, style, onCanvas, ref }: Props) {
  const kind = useReceiptStyle(style);
  const split = byCategory(list);
  const sum = total(list);
  const label = (id: string) => categoryOf(id, categories).label;
  const code = `ST-SPEND-${month.slice(0, 3).toUpperCase()}-${Math.round(sum)}`;
  const caption = plural(list.length, 'payment', 'payments');

  if (kind === 'tillroll')
    return (
      <Roll ref={ref} paper={paper} onCanvas={onCanvas}>
        <RollHead title={month} caption={caption} />
        <Rule above={16} below={12} />
        <ColumnLine left="Category" right={shownAs().mark} />
        <Part>
          {split.map((s) => (
            <TillLine key={s.category} name={label(s.category)} amount={money(s.amount)} />
          ))}
        </Part>
        <RollEnd label="Total spent" cedis={sum} code={code} />
      </Roll>
    );

  const shown = split.slice(0, MAX_BARS);
  return (
    <Ticket
      ref={ref}
      paper={paper}
      onCanvas={onCanvas}
      stub={
        <Stub
          label={`Spent in ${month.split(' ')[0]}`}
          cedis={sum}
          caption={caption}
          strip={<Strip bars={shown.map((s) => ({ value: s.amount }))} sun={0} label={shown.length ? `Each category by amount, ${label(shown[0].category)} is the biggest` : 'No spending'} />}
          axis={shown.length > 1 ? [label(shown[0].category), label(shown[shown.length - 1].category)] : shown.length ? [label(shown[0].category)] : []}
          code={code}
        />
      }>
      <Header type="Spending" />
      <Title title={month} caption={caption} />
      <ColumnHead cols={[{ label: 'Category', flex: true }, { label: shownAs().mark }]} />
      <Group last gap={10}>
        {split.map((s) => (
          <Row key={s.category} name={label(s.category)} amount={money(s.amount)} />
        ))}
      </Group>
    </Ticket>
  );
}

/** A month's spending, each category biggest first, with the total spent. */
export function SpendReceipt(props: Props & { bg?: string }) {
  return <CategoryStatement {...props} />;
}

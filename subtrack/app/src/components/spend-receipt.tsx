import type { Ref } from 'react';

import { ColumnLine, money, Part, plural, Roll, RollEnd, RollHead, Rule, TillLine, type OnCanvas, type ReceiptRef } from '@/components/receipt';
import { categoryOf, type Category } from '@/data/spending';
import { shownAs } from '@/domain/money';
import { byCategory, total, type Expense } from '@/domain/spending';

type Props = { list: Expense[]; categories: Category[]; month: string; onCanvas?: OnCanvas; ref?: Ref<ReceiptRef> };

/** A month's spending by category: each category, biggest first, with what went out; one part, "Total spent". */
export function CategoryStatement({ list, categories, month, onCanvas, ref }: Props) {
  const split = byCategory(list);
  const sum = total(list);
  const label = (id: string) => categoryOf(id, categories).label;
  const code = `ST-SPEND-${month.slice(0, 3).toUpperCase()}-${Math.round(sum)}`;

  return (
    <Roll ref={ref} onCanvas={onCanvas}>
      <RollHead title={month} caption={plural(list.length, 'payment', 'payments')} />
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
}

/** A month's spending, each category biggest first, with the total spent. */
export function SpendReceipt(props: Props & { bg?: string }) {
  return <CategoryStatement {...props} />;
}

// How a month's payment list is ordered (Home, Calendar, Spending). Pure (tested in node).

export type ListSort = 'newest' | 'oldest' | 'biggest';

/** The sheet's choices; `short` is what the button shows. */
export const LIST_SORTS = [
  { id: 'newest', label: 'Newest first', short: 'Newest' },
  { id: 'oldest', label: 'Oldest first', short: 'Oldest' },
  { id: 'biggest', label: 'Biggest first', short: 'Biggest' },
] as const;

type Row = { date: string; at?: string; amount: number };

/**
 * Newest or Oldest: day groups in date order, rows within a day by time of day (rows with no time keep their order,
 * before timed ones when oldest first). Biggest: one flat group (`date` null), largest amount first.
 */
export function sortRows<T>(rows: readonly T[], sort: ListSort, of: (r: T) => Row): { date: string | null; items: T[] }[] {
  if (!rows.length) return [];
  if (sort === 'biggest') return [{ date: null, items: [...rows].sort((a, b) => of(b).amount - of(a).amount) }];
  const dir = sort === 'newest' ? -1 : 1;
  const sorted = [...rows].sort((a, b) => dir * (of(a).date.localeCompare(of(b).date) || (of(a).at ?? '').localeCompare(of(b).at ?? '')));
  const out: { date: string; items: T[] }[] = [];
  for (const r of sorted) {
    const d = of(r).date;
    if (out.at(-1)?.date === d) out.at(-1)!.items.push(r);
    else out.push({ date: d, items: [r] });
  }
  return out;
}

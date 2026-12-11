/**
 * Year of rings: what your plans cost in each month of a year. Months gone by count the charges made
 * (chargeHistory: real amounts first, then the cycle); from today on, each plan's cycle walks forward
 * from its next charge, the same split Home's month ring uses (today's charge counted once, as monthRing does).
 */
import { chargeHistory, iso } from './history.ts';
import type { Subscription } from './types.ts';

const DAY = 86_400_000;

/** Twelve totals, January first, for `year` as seen on `todayIso`. */
export function yearMonths(subs: Subscription[], year: number, todayIso: string): number[] {
  const months = Array<number>(12).fill(0);
  const first = `${year}-01-01`;
  const last = `${year}-12-31`;
  // Today's charge is paid once it's logged or nextCharge has rolled past today; otherwise the forward walk counts it.
  const paidToday = new Set(subs.filter((s) => s.nextCharge > todayIso || s.charges?.some((c) => c.date === todayIso)).map((s) => s.id));
  const pastEnd = todayIso < last ? todayIso : last;
  if (pastEnd >= first)
    for (const c of chargeHistory(subs, first, pastEnd)) if (c.date < todayIso || paidToday.has(c.sub.id)) months[Number(c.date.slice(5, 7)) - 1] += c.amount;
  const from = todayIso > first ? todayIso : first;
  for (const sub of subs) {
    const next = new Date(sub.nextCharge + 'T00:00:00Z');
    const step = sub.cycle === 'yearly' ? 12 : 1;
    // Counted from the next charge each time (not step by step), so the 31st stays the 31st after a short month.
    for (let k = 0; ; k++) {
      const d = sub.cycle === 'weekly' ? new Date(next.getTime() + k * 7 * DAY).toISOString().slice(0, 10) : iso(next.getUTCFullYear(), next.getUTCMonth() + k * step, next.getUTCDate());
      if (d > last) break;
      if (d >= from && (d > todayIso || !paidToday.has(sub.id))) months[Number(d.slice(5, 7)) - 1] += sub.amount;
    }
  }
  return months.map((n) => Math.round(n * 100) / 100);
}

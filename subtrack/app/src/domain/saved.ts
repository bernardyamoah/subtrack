import { rollForward } from './today.ts';
import type { Subscription } from './types.ts';

/** A plan marked cancelled, as it was then, and the day it was marked (YYYY-MM-DD). */
export type Cancelled = Subscription & { cancelledAt: string };

const dayAfter = (iso: string) => new Date(Date.parse(iso) + 86_400_000).toISOString().slice(0, 10);

/**
 * Saved this calendar year by plans cancelled this year: the charges each would have made from the day it was
 * cancelled up to today (not projected to 31 Dec), walking its cycle from the next charge it had then.
 */
export function savedThisYear(cancelled: Cancelled[], today: string): number {
  let total = 0;
  for (const s of cancelled) {
    if (s.cancelledAt.slice(0, 4) !== today.slice(0, 4) || s.cancelledAt > today) continue;
    for (let d = rollForward(s.nextCharge, s.cycle, s.cancelledAt); d <= today; d = rollForward(s.nextCharge, s.cycle, dayAfter(d))) total += s.amount;
  }
  return total;
}

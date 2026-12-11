import { cedi, monthRing } from './money.ts';
import type { Safe } from './safe.ts';
import type { Subscription } from './types.ts';

/**
 * What the "Left this month" widgets show, as strings (amounts go through cedi(), so hidden amounts stay hidden).
 * `progress` is the share of this month's charges already paid. `tomorrow` is the first plan charging the day
 * after today (by nextCharge, so it still works on the month's last day); `safe` is Home's pill text, left out
 * without a payday or a balance. The widget's logo is added by the caller.
 */
export function monthLeftSnapshot(subs: Subscription[], today: string, safe: Safe | null, logged: { subId?: string; date: string }[] = []) {
  const ring = monthRing(subs, today, logged);
  const tomorrowIso = new Date(Date.parse(today + 'T00:00:00Z') + 86_400_000).toISOString().slice(0, 10);
  const next = subs.filter((s) => s.nextCharge === tomorrowIso).sort((a, b) => a.name.localeCompare(b.name))[0];
  return {
    left: cedi(ring.left),
    month: new Date(today + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }),
    progress: ring.total ? 1 - ring.left / ring.total : 0,
    ...(next ? { tomorrow: { name: next.name, amount: cedi(next.amount), brand: next.brand } } : {}),
    ...(safe ? { safe: safe.left < 0 ? 'Over today' : `Safe today ${cedi(safe.left)}` } : {}),
  };
}

import type { Subscription } from './types';

export type Charge = { sub: Subscription; date: string; amount: number; rise?: number };
/** A plan's latest price went up: `from` → `to`, first charged on `sinceDate`. */
export type PriceRise = { id: string; from: number; to: number; sinceDate: string };

const iso = (y: number, m: number, d: number) => {
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // clamp the 31st to short months
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10);
};

/** The renewal dates a plan's cycle puts between `start` and `today` (inclusive), any order. */
function renewals(sub: Subscription, start: string, today: string) {
  const next = new Date(sub.nextCharge + 'T00:00:00Z');
  const dates: string[] = [];
  if (sub.cycle === 'weekly') {
    for (let t = next.getTime() - 7 * 86_400_000; ; t -= 7 * 86_400_000) {
      const d = new Date(t).toISOString().slice(0, 10);
      if (d < start) break;
      if (d <= today) dates.push(d);
    }
  } else {
    const step = sub.cycle === 'yearly' ? 12 : 1;
    for (let k = 0; ; k += step) {
      const d = iso(next.getUTCFullYear(), next.getUTCMonth() - k, next.getUTCDate());
      if (d < start) break;
      if (d <= today) dates.push(d);
    }
  }
  return dates;
}

/**
 * Every charge each plan made from `from` up to `today` (inclusive), newest first.
 * Charges read from your SMS come first and keep their real amounts; after the last one
 * we read, the plan's cycle fills in the dates since at its current price. Plans added by
 * hand only have the cycle. Nothing before a plan's `since` (when we first saw it charge,
 * or when it was added): charges from before we knew about it would be made up.
 * A charge above the one before it is flagged with how much it rose.
 */
export function chargeHistory(subs: Subscription[], from: string, today: string): Charge[] {
  const out: Charge[] = [];
  for (const sub of subs) {
    const start = sub.since && sub.since > from ? sub.since : from;
    const real = (sub.charges ?? []).filter((c) => c.date <= today);
    const lastReal = real[real.length - 1]?.date ?? '';
    const projected = renewals(sub, start, today)
      .filter((d) => d > lastReal)
      .map((date) => ({ date, amount: sub.amount }));
    const all = [...real, ...projected].sort((a, b) => a.date.localeCompare(b.date));
    all.forEach((c, i) => {
      if (c.date < start) return;
      const before = all[i - 1];
      out.push({ sub, date: c.date, amount: c.amount, rise: before && c.amount > before.amount ? c.amount - before.amount : undefined });
    });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount);
}

/** A price rise behind the plan's current price, from its real charges (more than 2% up). */
export function priceRise(sub: Subscription): PriceRise | undefined {
  const charges = sub.charges ?? [];
  for (let i = charges.length - 1; i > 0; i--) {
    const now = charges[i];
    const before = charges[i - 1];
    if (now.amount !== charges[charges.length - 1].amount) return undefined; // the rise isn't today's price any more
    if (now.amount > before.amount * 1.02) return { id: sub.id, from: before.amount, to: now.amount, sinceDate: now.date };
  }
  return undefined;
}

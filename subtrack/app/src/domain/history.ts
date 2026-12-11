import type { Subscription } from './types';

export type Charge = { sub: Subscription; date: string; amount: number; rise?: number };
/** A plan's latest price went up: `from` → `to`, first charged on `sinceDate`. */
export type PriceRise = { id: string; from: number; to: number; sinceDate: string };

export const iso = (y: number, m: number, d: number) => {
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // clamp the 31st to short months
  return new Date(Date.UTC(y, m, Math.min(d, last))).toISOString().slice(0, 10);
};

/** Half a cycle in days: an estimate closer than this after a real charge is that same renewal. */
export const HALF_CYCLE = { weekly: 4, monthly: 15, yearly: 183 } as const;

/** A logged payment of `sub` within half a cycle of `date`: that charge is paid, by this payment. */
export const loggedNear = (logged: { subId?: string; date: string }[], sub: Pick<Subscription, 'id' | 'cycle'>, date: string) =>
  logged.some((e) => e.subId === sub.id && Math.abs(Date.parse(e.date) - Date.parse(date)) / 86_400_000 < HALF_CYCLE[sub.cycle]);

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
 * Charges read from your SMS come first and keep their real amounts; half a cycle after the last one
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
    // An estimate within half a cycle after a real charge is that charge landing a day or two off; counting it would double it.
    // Nothing is estimated during a free trial (the first charge is the day it ends) or on the day the plan was added:
    // a plan added today with its next charge a cycle away hasn't charged yet. Real charges on those days still count.
    const projected = renewals(sub, start, today)
      .filter((d) => !lastReal || (Date.parse(d) - Date.parse(lastReal)) / 86_400_000 >= HALF_CYCLE[sub.cycle])
      .filter((d) => d !== sub.since && !(sub.trialEnds && d < sub.trialEnds))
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

/** How much a plan's price went up, when the rise came within the last `within` days (60: about two charges). */
export function recentRise(sub: Subscription, today: string, within = 60): number | null {
  const r = priceRise(sub);
  if (!r) return null;
  const ago = (Date.parse(today) - Date.parse(r.sinceDate)) / 86_400_000;
  return ago >= 0 && ago <= within ? r.to - r.from : null;
}

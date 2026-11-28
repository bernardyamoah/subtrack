import { sameShop } from './spending.ts';
import type { Detection, Trial } from './types';

/**
 * The trials still running on `today`, one per service: the latest email about each (a start and
 * an "ends soon" reminder are one trial), minus any you cancelled after it and any already over.
 * The price after it comes from whichever of its emails named one. Pure; tested in node.
 */
export function activeTrials(trials: Trial[], today: string): Trial[] {
  const sorted = [...trials].sort((a, b) => a.at.localeCompare(b.at));
  const out: Trial[] = [];
  for (const t of sorted) {
    if (t.cancelled) {
      // A cancellation ends every trial with that service that came before it.
      for (let i = out.length - 1; i >= 0; i--) if (sameShop(out[i].merchant, t.merchant)) out.splice(i, 1);
      continue;
    }
    const i = out.findIndex((x) => sameShop(x.merchant, t.merchant));
    if (i < 0) out.push(t);
    else out[i] = { ...t, ...(t.amount === undefined && out[i].amount !== undefined && out[i].ends === t.ends ? { amount: out[i].amount, currency: out[i].currency, yearly: out[i].yearly } : {}) };
  }
  return out.filter((t) => !!t.ends && t.ends >= today);
}

/** A trial as the scan's shape: a plan that first charges when the trial ends, at the price after it (0 when unknown). */
export function trialDetection(t: Trial): Detection {
  return {
    merchant: t.merchant,
    amount: t.amount ?? 0,
    cycle: t.yearly ? 'yearly' : 'monthly',
    lastCharge: t.at.slice(0, 10),
    nextCharge: t.ends!,
    occurrences: 0,
    confidence: 'very-likely',
    source: 'gmail',
    charges: [],
    ...(t.currency ? { currency: t.currency } : {}),
  };
}

/** Whether a plan is still on its free trial today (the end day included: its first charge comes that day). */
export const onTrial = (s: { trialEnds?: string }, today: string) => !!s.trialEnds && s.trialEnds >= today;

const DAY_MS = 86_400_000;

/**
 * "Free until Fri 4 Dec", with how soon (`when`) when it's a week away or less: "· tomorrow",
 * "· in 7 days". `free` false: "Until Fri 4 Dec", for a trial whose price we don't know yet.
 */
export function freeUntil(ends: string, today: string, when = false, free = true): string {
  const day = new Date(ends + 'T00:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');
  const n = Math.round((Date.parse(ends) - Date.parse(today)) / DAY_MS);
  const soon = n === 0 ? 'today' : n === 1 ? 'tomorrow' : n > 1 && n <= 7 ? `in ${n} days` : '';
  return `${free ? 'Free until' : 'Until'} ${day}${when && soon ? ` · ${soon}` : ''}`;
}

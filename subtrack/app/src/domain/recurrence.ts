import type { Cycle, Detection, Transaction } from './types';

const DAY = 86_400_000;

const CYCLES: { cycle: Cycle; days: number; tolerance: number }[] = [
  { cycle: 'weekly', days: 7, tolerance: 2 },
  { cycle: 'monthly', days: 30.4, tolerance: 4 },
  { cycle: 'yearly', days: 365, tolerance: 10 },
];

const AMOUNT_TOLERANCE = 0.1; // charges within ±10% of the median count as "the same"

const days = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};
const addDays = (iso: string, n: number) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);

/**
 * Groups debits by merchant and flags the ones that repeat on a steady cycle
 * with a steady amount. A single charge is never a subscription.
 */
/**
 * One billing descriptor can hide several plans (APPLE.COM/BILL covers iCloud+ and
 * Apple TV+). Split a merchant's charges into price clusters: a price rise stays in
 * its cluster, a different plan at a different price does not.
 */
const CLUSTER_RATIO = 1.35;
function priceClusters(list: Transaction[]) {
  const byAmount = [...list].sort((a, b) => a.amount - b.amount);
  const clusters: Transaction[][] = [];
  for (const t of byAmount) {
    const last = clusters[clusters.length - 1];
    if (last && t.amount / last[last.length - 1].amount <= CLUSTER_RATIO) last.push(t);
    else clusters.push([t]);
  }
  return clusters;
}

export function detectSubscriptions(transactions: Transaction[]): Detection[] {
  const byMerchant = new Map<string, Transaction[]>();
  for (const t of transactions) {
    const list = byMerchant.get(t.merchant) ?? [];
    list.push(t);
    byMerchant.set(t.merchant, list);
  }
  const groups = [...byMerchant].flatMap(([merchant, list]) => priceClusters(list).map((c) => [merchant, c] as const));

  const found: Detection[] = [];
  for (const [merchant, list] of groups) {
    if (list.length < 2) continue;
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));

    const gaps = sorted.slice(1).map((t, i) => days(sorted[i].date, t.date));
    const gap = median(gaps);
    const match = CYCLES.find((c) => Math.abs(gap - c.days) <= c.tolerance);
    if (!match) continue;

    // Use the recent amount: prices change, and the latest one is what renews.
    const amounts = sorted.map((t) => t.amount);
    const typical = median(amounts);
    const steadyAmounts = amounts.filter((a) => Math.abs(a - typical) / typical <= AMOUNT_TOLERANCE).length;
    const steadyGaps = gaps.filter((g) => Math.abs(g - match.days) <= match.tolerance).length;

    const last = sorted[sorted.length - 1];
    const consistent = steadyGaps === gaps.length && steadyAmounts >= amounts.length - 1;
    const confidence: Detection['confidence'] = consistent && sorted.length >= 3 ? 'very-likely' : consistent ? 'likely' : 'check';

    found.push({
      merchant,
      amount: last.amount,
      cycle: match.cycle,
      lastCharge: last.date,
      nextCharge: addDays(last.date, match.cycle === 'monthly' ? 0 : Math.round(match.days)),
      occurrences: sorted.length,
      confidence,
      source: last.source,
      charges: sorted.map((t) => ({ date: t.date, amount: t.amount })),
      currency: last.currency,
    });
  }

  // Monthly renewals land on the same day-of-month, not "+30 days".
  return found.map((d) => (d.cycle === 'monthly' ? { ...d, nextCharge: nextMonthly(d.lastCharge) } : d)).sort((a, b) => a.nextCharge.localeCompare(b.nextCharge));
}

const ACTIVE_DAYS = 45;

/**
 * Plans that are running now but don't show a clean repeat yet: a service we recognise
 * (Netflix, Claude, Spotify…) charged in the last 45 days, with only one charge read (a new
 * sign-up, a yearly plan) or an irregular history (a skipped month). Offered for Review as
 * "likely", monthly unless its last two charges sit about a year apart. Merchants already
 * found by `detectSubscriptions` are left alone.
 */
export function activeKnown(transactions: Transaction[], found: Detection[], known: (merchant: string) => boolean, today: string): Detection[] {
  const have = new Set(found.map((d) => d.merchant));
  const byMerchant = new Map<string, Transaction[]>();
  for (const t of transactions) if (!have.has(t.merchant) && known(t.merchant)) byMerchant.set(t.merchant, [...(byMerchant.get(t.merchant) ?? []), t]);
  const out: Detection[] = [];
  for (const [merchant, list] of byMerchant) {
    const sorted = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const last = sorted[sorted.length - 1];
    if (days(last.date, today) > ACTIVE_DAYS || days(last.date, today) < 0) continue;
    // The current plan: charges at about the latest price.
    const plan = sorted.filter((t) => Math.abs(t.amount - last.amount) / last.amount <= AMOUNT_TOLERANCE);
    const prev = plan[plan.length - 2];
    const yearly = (!!prev && Math.abs(days(prev.date, last.date) - 365) <= 20) || !!last.yearly;
    out.push({
      merchant,
      amount: last.amount,
      cycle: yearly ? 'yearly' : 'monthly',
      lastCharge: last.date,
      nextCharge: yearly ? addDays(last.date, 365) : nextMonthly(last.date),
      occurrences: plan.length,
      confidence: 'likely',
      source: last.source,
      charges: plan.map((t) => ({ date: t.date, amount: t.amount })),
      currency: last.currency,
    });
  }
  return out;
}

function nextMonthly(lastIso: string) {
  const d = new Date(lastIso + 'T00:00:00Z');
  const day = d.getUTCDate();
  const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  const lastDayOfNext = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDayOfNext));
  return next.toISOString().slice(0, 10);
}

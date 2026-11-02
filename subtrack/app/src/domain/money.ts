import type { Subscription } from './types';

const DAY = 86_400_000;

/** "GH₵ 1,863" — no decimals in display, per the design system. Always the real figure. */
export const cediRaw = (n: number) => `GH₵ ${Math.round(n).toLocaleString('en-GH')}`;

// "Hide amounts" (the eye on Home): every on-screen figure goes through cedi(), so one switch masks them all.
let masked = false;
export const setMasked = (v: boolean) => {
  masked = v;
};
export const isMasked = () => masked;

// "Show amounts in: US dollar" (Settings → Currency): amounts are stored in cedis and shown in
// dollars at this rate (cedis per dollar). Null shows cedis.
let perDollar: number | null = null;
export const setShowDollars = (rate: number | null) => {
  perDollar = rate && rate > 0 ? rate : null;
};
/** The symbols in use ("GH₵ " / "₵", or "US$ " / "$") and the cedis-to-shown factor, for figures built elsewhere (the counting totals). */
export const shownAs = () => (perDollar ? { prefix: 'US$ ', short: '$', factor: 1 / perDollar } : { prefix: 'GH₵ ', short: '₵', factor: 1 });

/** Dollars: cents under $100 (₵24 is $2.06, not $2), whole dollars above. */
export const dollars = (usd: number) => (Math.abs(usd) < 100 ? usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(usd).toLocaleString('en-US'));
const figure = (n: number) => (perDollar ? dollars(n / perDollar) : Math.round(n).toLocaleString('en-GH'));

/** The real figure in the shown currency, even while amounts are hidden (saved receipts). */
export const shownPlain = (n: number) => `${shownAs().prefix}${figure(n)}`;
/** On-screen money: "GH₵ 1,863" (or "US$ 159.70"), or "GH₵ ••••" while amounts are hidden. */
export const cedi = (n: number) => `${shownAs().prefix}${masked ? '••••' : figure(n)}`;
/** Short form for tight spots ("₵834" / "$71.50" / "₵••••"). */
export const cediShort = (n: number) => `${shownAs().short}${masked ? '••••' : figure(n)}`;

export const monthlyEquivalent = (s: Subscription) => (s.cycle === 'monthly' ? s.amount : s.cycle === 'yearly' ? s.amount / 12 : (s.amount * 52) / 12);

/** Charges that actually land in the given calendar month (yearly plans only in their month). */
export function chargesInMonth(subs: Subscription[], year: number, month: number) {
  return subs.filter((s) => {
    const d = new Date(s.nextCharge + 'T00:00:00Z');
    if (s.cycle === 'yearly') return d.getUTCFullYear() === year && d.getUTCMonth() === month;
    return true; // monthly plans charge every month
  });
}

/** Day-of-month a monthly plan renews on. */
export const renewalDay = (s: Subscription) => new Date(s.nextCharge + 'T00:00:00Z').getUTCDate();

export const daysUntil = (iso: string, today: string) => Math.round((Date.parse(iso) - Date.parse(today)) / DAY);

export function dueLabel(iso: string, today: string) {
  const n = daysUntil(iso, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  const d = new Date(iso + 'T00:00:00Z');
  const wd = d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' });
  if (n > 1 && n < 7) return `${wd} · in ${n} days`;
  return `${wd} ${d.getUTCDate()} ${d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })}`;
}

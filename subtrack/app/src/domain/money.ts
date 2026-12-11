import { currency, figure as figureIn, type CurrencyCode } from './currency.ts';
import { chargeHistory, loggedNear } from './history.ts';
import type { Subscription } from './types.ts';

const DAY = 86_400_000;


// Every on-screen amount goes through here. Amounts are stored in the user's home currency
// (cedis for Ghana, pounds for the UK…) and can be shown in another one at today's rate.

let home: CurrencyCode = 'GHS';
/** The home currency (what stored amounts are in). */
export const homeCurrency = () => home;
export const setHomeCurrency = (code: CurrencyCode) => {
  home = code;
};

/** "GH₵ 1,863" in the home currency, no decimals except on small amounts that have them. Always the real figure. */
export const cediRaw = (n: number) => written(n, home, false);

// "Hide amounts" (the eye on Home): every on-screen figure goes through cedi(), so one switch masks them all.
let masked = false;
export const setMasked = (v: boolean) => {
  masked = v;
};
export const isMasked = () => masked;

/**
 * A typed amount as a number, whichever marks it uses: a last "." or "," followed by one or two digits is the
 * decimal ("12,5", "1.250,50", "12.50"); every other mark groups digits ("1,250"). NaN when it isn't a number.
 */
export function parseTyped(text: string): number {
  const t = text.replace(/[\s\u00a0\u202f']/g, '');
  const m = /^(.*)[.,](\d{1,2})$/.exec(t);
  const whole = (m ? m[1] : t).replace(/[.,]/g, '');
  return Number(m ? `${whole || '0'}.${m[2]}` : whole || 'x');
}

// Settings → Currency: show amounts in another currency at this rate (home units per one of it).
let shownIn: { code: CurrencyCode; perUnit: number } | null = null;
export const setShowIn = (code: CurrencyCode | null, perUnit: number | null) => {
  shownIn = code && code !== home && perUnit && perUnit > 0 ? { code, perUnit } : null;
};
/** Ghana's original switch: show in US dollars at this many cedis per dollar (null: in cedis). */
export const setShowDollars = (rate: number | null) => setShowIn(rate ? 'USD' : null, rate);

const showCode = () => shownIn?.code ?? home;
/** Everything a written figure depends on besides its value: the mask, the home currency, the shown one and its rate. */
export const amountsKey = () => `${masked ? 1 : 0}|${home}|${shownIn ? `${shownIn.code}@${shownIn.perUnit}` : ''}`;
/**
 * The currency in use for figures built elsewhere (the counting totals, the receipts): its marks,
 * how its digits are grouped, and the home-to-shown factor.
 */
export const shownAs = () => {
  const c = currency(showCode());
  const sample = (1234.5).toLocaleString(c.locale, { minimumFractionDigits: 1 });
  return {
    code: c.code,
    prefix: c.after ? '' : c.symbol,
    suffix: c.after ? c.symbol : '',
    short: c.short,
    mark: c.symbol.trim(),
    group: /1(\D)234/.exec(sample)?.[1]?.replace(/\u202f|\u00a0/, ' ') ?? ',',
    decimal: /4(\D)5/.exec(sample)?.[1] ?? '.',
    whole: !!c.whole,
    factor: shownIn ? 1 / shownIn.perUnit : 1,
  };
};

/** Dollars: cents under $100 (₵24 is $2.06, not $2), whole dollars above. */
export const dollars = (usd: number) => (Math.abs(usd) < 100 ? usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(usd).toLocaleString('en-US'));
/** Cedis: whole cedis, except pesewas on a small amount that has them (₵0.50 is not ₵1; ₵45 stays ₵45). */
export const cedis = (n: number) => figureIn(n, 'GHS');

/** A figure converted into another currency keeps its cents under 100 (₵24 is $2.06, not $2). */
const convertedFigure = (n: number, code: CurrencyCode) => {
  const c = currency(code);
  return !c.whole && Math.abs(n) < 100 ? n.toLocaleString(c.locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\u202f|\u00a0/g, ' ') : figureIn(n, code);
};
function written(n: number, code: CurrencyCode, hide: boolean, short = false) {
  const c = currency(code);
  const converted = code !== home;
  const f = hide ? '••••' : converted ? convertedFigure(n, code) : figureIn(n, code);
  if (short) return c.after ? `${f} ${c.short}` : `${c.short}${f}`;
  return c.after ? `${f}${c.symbol}` : `${c.symbol}${f}`;
}
const inShown = (n: number) => (shownIn ? n / shownIn.perUnit : n);

/** On-screen money: "GH₵ 1,863" (or "US$ 159.70", "£12.99", "12,99 €"), or "GH₵ ••••" while amounts are hidden. */
export const cedi = (n: number) => written(inShown(n), showCode(), masked);
/** Short form for tight spots ("₵834" / "$71.50" / "£13" / "₵••••"). */
export const cediShort = (n: number) => written(inShown(n), showCode(), masked, true);
/** A charge in its own currency, as it was billed ("$7.99", "£4.99"), for the line under a converted amount. */
export const original = (amount: number, code: CurrencyCode) => written(amount, code === home ? `${code}` : code, false, true);

export const monthlyEquivalent = (s: Subscription) => (s.cycle === 'monthly' ? s.amount : s.cycle === 'yearly' ? s.amount / 12 : (s.amount * 52) / 12);

/**
 * Home's month ring: every charge this month, one entry per occurrence. Paid ones are the plan's charges from the 1st
 * to yesterday (chargeHistory: real SMS amounts first, then the cycle, nothing before `since`); unpaid ones walk
 * forward from nextCharge to the month's end, so a charge due today is unpaid and `next`. `elapsedFrac` puts today in
 * the middle of its day, so the arc ends on today's dot. `logged`: payments linked to plans (useExpenses), which mark a
 * charge they paid as paid even before its date. Assumes the store has already rolled nextCharge forward to today or later.
 */
export function monthRing(subs: Subscription[], todayIso: string, logged: { subId?: string; date: string }[] = []) {
  const today = new Date(todayIso + 'T00:00:00Z');
  const days = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 0)).getUTCDate();
  const month = todayIso.slice(0, 7);
  const dayOf = (iso: string) => Math.min(Number(iso.slice(8, 10)), days);
  // Today's charge is paid once it's logged, or once the store has rolled nextCharge past today (which it does on a
  // logged charge); otherwise it's still due today and comes from the forward walk below, so it's never counted twice.
  const paidToday = new Set(subs.filter((s) => s.nextCharge > todayIso || s.charges?.some((c) => c.date === todayIso)).map((s) => s.id));
  const paid = chargeHistory(subs, `${month}-01`, todayIso)
    .filter((c) => c.date < todayIso || paidToday.has(c.sub.id))
    .map((c) => ({ sub: c.sub, day: dayOf(c.date), amount: c.amount, paid: true }));
  const unpaid: typeof paid = [];
  for (const sub of subs) {
    // Monthly and yearly plans land at most once a month; weekly ones every 7 days.
    for (let d = sub.nextCharge; d.slice(0, 7) === month; d = new Date(Date.parse(d) + 7 * DAY).toISOString().slice(0, 10)) {
      // A charge already paid by a logged payment of the plan (early, or a day or two off) is paid, not left to pay.
      if (d > todayIso || (d === todayIso && !paidToday.has(sub.id))) (loggedNear(logged, sub, d) ? paid : unpaid).push({ sub, day: dayOf(d), amount: sub.amount, paid: loggedNear(logged, sub, d) });
      if (sub.cycle !== 'weekly') break;
    }
  }
  unpaid.sort((a, b) => a.day - b.day);
  const items = [...paid, ...unpaid].sort((a, b) => a.day - b.day);
  const sum = (list: typeof paid) => list.reduce((n, i) => n + i.amount, 0);
  return { items, next: unpaid[0] ?? null, left: sum(unpaid), total: sum(items), count: new Set(items.map((i) => i.sub.id)).size, month, days, elapsedFrac: (today.getUTCDate() - 0.5) / days };
}

/**
 * The days of a month (`month` 0-based) a plan charges on, by its cycle: monthly once on its day (the 31st on a short
 * month's last day), yearly only in its month, weekly every 7 days from nextCharge, both ways, the same steps monthRing walks.
 */
export function chargeDays(sub: Pick<Subscription, 'nextCharge' | 'cycle'>, year: number, month: number): number[] {
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const next = new Date(sub.nextCharge + 'T00:00:00Z');
  if (sub.cycle !== 'weekly') return sub.cycle === 'yearly' && next.getUTCMonth() !== month ? [] : [Math.min(next.getUTCDate(), days)];
  const start = Date.UTC(year, month, 1);
  const out: number[] = [];
  for (let t = next.getTime() + Math.ceil((start - next.getTime()) / (7 * DAY)) * 7 * DAY; t < start + days * DAY; t += 7 * DAY) out.push(new Date(t).getUTCDate());
  return out;
}

type Ring = ReturnType<typeof monthRing>;

/** "Fri 18" for a day of the ring's month. */
export const ringDayLabel = (ring: Ring, day: number) => {
  const d = new Date(`${ring.month}-${String(day).padStart(2, '0')}T00:00:00Z`);
  return `${d.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' })} ${day}`;
};

/** Scrubbing the ring to `day`: what's still due from today to that day, and what's left to pay after it. */
export function leftAfter(ring: Ring, day: number) {
  const due = ring.items.filter((i) => !i.paid && i.day <= day);
  const sum = due.reduce((n, i) => n + i.amount, 0);
  return { left: ring.left - sum, n: due.length, sum };
}

/** Left to pay this month if one plan were cancelled now: its unpaid charges come off. */
export const withoutPlan = (ring: Ring, subId: string) => ring.left - ring.items.filter((i) => !i.paid && i.sub.id === subId).reduce((n, i) => n + i.amount, 0);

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

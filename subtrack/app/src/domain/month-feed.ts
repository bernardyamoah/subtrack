import { chargeHistory, loggedNear, type Charge } from './history.ts';
import { isPerson, SUBSCRIPTIONS, total, type Expense } from './spending.ts';
import type { Subscription } from './types.ts';

// Home's "This month": plans and spending as one list. Pure (tested in node).

/** One row: a plan charge from the ring (no logged payment for it), or a logged payment (`e`). */
export type FeedItem = { key: string; kind: 'plan' | 'spend'; date: string; name: string; amount: number; category: string; sub?: Subscription; e?: Expense };

type RingItem = { sub: Subscription; day: number; amount: number; paid: boolean };

/**
 * The month's ring charges (paid and still due) and its logged payments (`expenses`, already in the month), merged.
 * A ring charge with a logged payment for the same plan within half a cycle is that payment: only the payment shows.
 * Logged payments of a plan (`subId`) count as plans.
 */
export function monthFeed(month: string, ring: RingItem[], expenses: Expense[]): FeedItem[] {
  const out: FeedItem[] = expenses.map((e) => ({ key: `e-${e.id}`, kind: e.subId ? 'plan' : 'spend', date: e.date, name: e.name, amount: e.amount, category: e.category, e }));
  for (const i of ring) {
    const date = `${month}-${String(i.day).padStart(2, '0')}`;
    const logged = loggedNear(expenses, i.sub, date);
    if (!logged) out.push({ key: `p-${i.sub.id}-${date}`, kind: 'plan', date, name: i.sub.name, amount: i.amount, category: SUBSCRIPTIONS, sub: i.sub });
  }
  return out;
}

/** By day: today, then the days to come (soonest first), then the days gone (latest first). Rows keep their order within a day. */
export function feedDays(list: FeedItem[], today: string): { date: string; items: FeedItem[] }[] {
  const days = [...new Set(list.map((i) => i.date))];
  const rank = (d: string) => (d === today ? 0 : d > today ? 1 : 2);
  days.sort((a, b) => rank(a) - rank(b) || (rank(a) === 1 ? a.localeCompare(b) : b.localeCompare(a)));
  return days.map((date) => ({ date, items: list.filter((i) => i.date === date) }));
}

/** What was spent on each day of `month` (index 0 is the 1st), from payments already in the month. */
export function spendByDay(expenses: Pick<Expense, 'date' | 'amount'>[], month: string, days: number): number[] {
  const out = Array.from({ length: days }, () => 0);
  for (const e of expenses) if (e.date.startsWith(month)) out[Math.min(days, Number(e.date.slice(8, 10))) - 1] += e.amount;
  return out.map((n) => Math.round(n * 100) / 100);
}

/** A spending day's tick length on the dial: 16 to 32, by the square root of its share of the month's biggest day. */
export const spendTick = (spent: number, max: number) => (spent > 0 && max > 0 ? 16 + 16 * Math.sqrt(Math.min(1, spent / max)) : 0);

/**
 * Everything spent: plan charges (from chargeHistory) and logged payments as one log. A charge with a logged payment
 * of the same plan within half a cycle is that payment, so it counts once. Plan charges join as Subscriptions.
 */
export function mergedSpend(charges: Charge[], expenses: Expense[]): Expense[] {
  const plans = charges
    .filter((ch) => !loggedNear(expenses, ch.sub, ch.date))
    .map((ch): Expense => ({ id: `p-${ch.sub.id}-${ch.date}`, date: ch.date, amount: ch.amount, category: SUBSCRIPTIONS, name: ch.sub.name, source: ch.sub.source, origin: 'manual', subId: ch.sub.id, brand: ch.sub.brand }));
  return [...expenses, ...plans];
}

const DAY = 86_400_000;
/** A plan's provider as it shows in a shop name: the first word of its name ("google" for Google One), 3 letters at least. */
const provider = (s: Subscription) => {
  const w = s.name.toLowerCase().split(/\s+/)[0] ?? '';
  return w.length >= 3 ? w : '';
};
// Words that name where money is paid from (wallets, banks, cards), not what it pays for: "MTN" on a MoMo transfer says
// nothing about MTN Data. A plan whose provider is one of these only links by brand.
const SOURCE_WORDS = new Set([
  'mtn',
  'momo',
  'telecel',
  'vodafone',
  'airteltigo',
  'airtel',
  'tigo',
  'stanbic',
  'gcb',
  'ecobank',
  'absa',
  'fidelity',
  'calbank',
  'zenith',
  'uba',
  'gtbank',
  'access',
  'fnb',
  'stanchart',
  'standard',
  'republic',
  'prudential',
  'cbg',
  'adb',
  'umb',
  'nib',
  'mpesa',
  'opay',
  'kuda',
  'wave',
  'orange',
  'visa',
  'mastercard',
  'card',
  'bank',
  'ghana',
]);

/** Does this payment name the plan? By its brand, or by the provider word in the merchant or name (never the source it was paid from). */
function names(e: Expense, sub: Subscription) {
  if (e.brand && e.brand === sub.brand) return true;
  const p = provider(sub);
  if (!p || SOURCE_WORDS.has(p)) return false;
  const merchant = e.merchant ?? '';
  const words = `${merchant} ${e.name}`.toLowerCase().split(/[^a-z0-9]+/);
  if (!words.includes(p)) return false;
  // A person ("AMA GOOGLE") is not the provider; a person-shaped name that leads with it ("GOOGLE GOOGLE") is.
  return !(merchant && isPerson(merchant) && merchant.toLowerCase().split(/\s+/)[0] !== p);
}

/**
 * Logged payments that are a tracked plan's charge but came in without the link (another source, a shop name like
 * "Google Google"): the payment names the plan (see `names`), the amount is the plan's (±1%) and the date within 3 days
 * of a scheduled charge. Each becomes that plan's payment (its `subId`; filed under Subscriptions unless you filed it
 * yourself), so the charge and the payment count once. One payment per charge; linked payments stay as they are.
 * Derived only: nothing here is written back to the log.
 */
export function linkPlanPayments(expenses: Expense[], subs: Subscription[], today: string): Expense[] {
  const loose = expenses.filter((e) => !e.subId);
  if (!loose.length || !subs.length) return expenses;
  const from = new Date(Date.parse(loose.reduce((m, e) => (e.date < m ? e.date : m), today)) - 3 * DAY).toISOString().slice(0, 10);
  const charges = [...chargeHistory(subs, from, today), ...subs.map((sub) => ({ sub, date: sub.nextCharge, amount: sub.amount }))];
  // A charge already paid by a linked payment is taken, keyed by the charge's date (the payment may be a day or two off).
  const dist = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b));
  const taken = new Set(
    expenses.flatMap((e) => {
      const near = charges.filter((c) => c.sub.id === e.subId && loggedNear([e], c.sub, c.date)).sort((a, b) => dist(a.date, e.date) - dist(b.date, e.date))[0];
      return near ? [`${near.sub.id}@${near.date}`] : [];
    }),
  );
  return expenses.map((e) => {
    if (e.subId) return e;
    const ch = charges.find((c) => names(e, c.sub) && Math.abs(e.amount - c.amount) <= c.amount * 0.01 && Math.abs(Date.parse(e.date) - Date.parse(c.date)) <= 3 * DAY && !taken.has(`${c.sub.id}@${c.date}`));
    if (!ch) return e;
    taken.add(`${ch.sub.id}@${ch.date}`);
    return { ...e, subId: ch.sub.id, category: e.edited ? e.category : SUBSCRIPTIONS };
  });
}

/**
 * What a month cost, the one figure every screen shows as "spent": the logged payments (`expenses`, already linked)
 * plus each plan charge already due (up to `today`) that has no logged payment.
 */
export function spentIn(month: string, today: string, subs: Subscription[], expenses: Expense[]): number {
  return total(spentList(month, today, subs, expenses));
}

/** What `spentIn` adds up, row by row: the month's logged payments and its due plan charges with none (ids `p-…`). */
export function spentList(month: string, today: string, subs: Subscription[], expenses: Expense[]): Expense[] {
  const due = chargeHistory(subs, `${month}-01`, today).filter((c) => c.date.startsWith(month));
  return mergedSpend(due, expenses).filter((e) => e.date.startsWith(month));
}

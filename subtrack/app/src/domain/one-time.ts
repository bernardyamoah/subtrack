import { loggedNear } from './history.ts';
import { brandBySlug } from '../data/brands.ts';
import { brandCategory, spendingCategory, type Expense } from './spending.ts';
import type { Payment, PaymentSource, Subscription } from './types.ts';

// "It was one-time": a payment Review (or a plan) took for a repeat. It becomes a plain payment, and the
// detector holds back the same thing until it truly repeats. Pure (tested in node).

/** A one-off you marked: the service (brand, or the name for an unbranded one), its amount, and the day it was paid. */
export type OneTime = { key: string; amount: number; date: string };

type Offer = { brand: string; name: string; amount: number; charges?: Payment[] };

/** What a mark matches on: the brand, or the name when there's no brand to go by. */
export const oneTimeKey = (o: Pick<Offer, 'brand' | 'name'>) => (o.brand && o.brand !== 'custom' && o.brand !== 'apple' ? o.brand : `name:${o.name.trim().toLowerCase()}`);

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(a, b) * 0.01;

/**
 * The mark for an offer you call one-time, dated by its latest charge (or `today`). Its amount is what was charged
 * (what the detector will see again), not an amount you edited on the card.
 */
export const markFor = (o: Offer, today: string): OneTime => {
  const last = o.charges?.at(-1);
  return { key: oneTimeKey(o), amount: last?.amount ?? o.amount, date: last?.date ?? today };
};

/** An undo that runs once: the second call (a stale toast after the header's Undo) does nothing and says so. */
export function oneShot(fn: () => void): () => boolean {
  let done = false;
  return () => {
    if (done) return false;
    done = true;
    fn();
    return true;
  };
}

/**
 * Held back as a one-off: a mark for the same service and amount exists, and the offer shows fewer than two charges
 * after the marked one. Two more on a cycle is a real pattern, and it may be offered again.
 */
export function heldAsOneTime(marks: OneTime[], o: Offer): boolean {
  const key = oneTimeKey(o);
  return marks.some((m) => m.key === key && near(m.amount, o.amount) && (o.charges ?? []).filter((c) => c.date > m.date).length < 2);
}

/** What a one-off files under: its brand's spending category, else what its name says, else Other. */
const categoryOf = (brand: string, name: string) => {
  const b = brandBySlug(brand);
  return b ? spendingCategory(b.category) : (brandCategory(name.toUpperCase()) ?? 'other');
};

const DAY = 86_400_000;

/**
 * A Review card called one-time, as payments: each of its charges (or its amount today, with none) that the log
 * doesn't already hold (the same amount within a day from the same brand or account, as a text or a receipt usually
 * already put it there).
 */
export function oneOffPayments(o: Offer & { id: string; source: PaymentSource }, expenses: Pick<Expense, 'date' | 'amount' | 'brand' | 'source'>[], today: string): Expense[] {
  const paid = o.charges?.length ? o.charges : [{ date: today, amount: o.amount }];
  const logged = (p: { date: string; amount: number }) => expenses.some((e) => (e.brand === o.brand || e.source === o.source) && near(e.amount, p.amount) && Math.abs(Date.parse(e.date) - Date.parse(p.date)) <= DAY);
  // The index keeps ids apart when two charges share a day.
  return paid
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !logged(p))
    .map(({ p, i }) => ({
      id: `once-${o.id}-${p.date}-${i}`,
      date: p.date,
      amount: p.amount,
      category: categoryOf(o.brand, o.name),
      name: o.name,
      ...(o.brand !== 'custom' ? { brand: o.brand } : {}),
      source: o.source,
      origin: 'manual',
      edited: true,
    }));
}

/**
 * A plan that was one-time: its real charges up to today (or one on the day it started, with none on record) that have
 * no payment in the (linked) log become payments. Renewals only projected never happened, so they don't; totals drop
 * by those. The payments linked to it let go (`unlink`, by id) and stay in the log as they are.
 */
export function planToPayments(sub: Subscription, linked: Expense[], today: string): { add: Expense[]; unlink: string[] } {
  const real = (sub.charges ?? []).filter((c) => c.date <= today);
  const paid = real.length ? real : sub.since && sub.since <= today ? [{ date: sub.since, amount: sub.amount }] : [];
  const add = paid
    .map((c, i) => ({ c, i }))
    // Paid already: a payment linked to it within half a cycle, or (for the start day, which the linker doesn't read as a
    // charge) a loose payment of the same amount within three days.
    .filter(({ c }) => !loggedNear(linked, sub, c.date) && !linked.some((e) => !e.subId && near(e.amount, c.amount) && Math.abs(Date.parse(e.date) - Date.parse(c.date)) <= 3 * DAY))
    .map(({ c, i }): Expense => ({ id: `once-${sub.id}-${c.date}-${i}`, date: c.date, amount: c.amount, category: categoryOf(sub.brand, sub.name), name: sub.name, brand: sub.brand, source: sub.source, origin: 'manual', edited: true }));
  return { add, unlink: linked.filter((e) => e.subId === sub.id).map((e) => e.id) };
}

import type { Balance } from './sms-parser.ts';
import type { Expense } from './spending.ts';
import { rollForward } from './today.ts';
import type { PaymentSource, Subscription } from './types';

// Safe to spend today: what's in your accounts, less the plans that renew before payday,
// shared out over the days until payday. Pure functions only (tested in node).

/** When money comes in: a day of the month, the month's last working day, or a day of the week (0 = Sunday). */
export type Payday = { every: 'monthly'; day: number } | { every: 'last-working' } | { every: 'weekly'; weekday: number };

const DAY = 86_400_000;
const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`;
/** "28th", "Last working day", "Fridays". */
export const paydayLabel = (p: Payday) => (p.every === 'monthly' ? ordinal(p.day) : p.every === 'last-working' ? 'Last working day' : WEEKDAYS[p.weekday]);
const at = (iso: string) => new Date(iso + 'T00:00:00Z');
const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (day: string, n: number) => iso(new Date(at(day).getTime() + n * DAY));
export const daysBetween = (from: string, to: string) => Math.round((at(to).getTime() - at(from).getTime()) / DAY);

/** The payday of the month that `day` is in. */
function paydayIn(p: Exclude<Payday, { every: 'weekly' }>, y: number, m: number) {
  const last = new Date(Date.UTC(y, m + 1, 0));
  if (p.every === 'monthly') return iso(new Date(Date.UTC(y, m, Math.min(p.day, last.getUTCDate()))));
  // Last working day: step back from the month's last day over a weekend.
  const back = last.getUTCDay() === 0 ? 2 : last.getUTCDay() === 6 ? 1 : 0;
  return iso(new Date(Date.UTC(y, m, last.getUTCDate() - back)));
}

/** The next payday after today (payday itself counts as paid: the next one is the one to plan for). */
export function nextPayday(p: Payday, today: string): string {
  if (p.every === 'weekly') {
    const ahead = (p.weekday - at(today).getUTCDay() + 7) % 7 || 7;
    return addDays(today, ahead);
  }
  const d = at(today);
  const here = paydayIn(p, d.getUTCFullYear(), d.getUTCMonth());
  return here > today ? here : paydayIn(p, d.getUTCFullYear(), d.getUTCMonth() + 1);
}

export type Due = { id: string; name: string; date: string; amount: number; source: PaymentSource };

/**
 * Tracked plans that charge from today until the day before payday (a weekly plan can charge
 * more than once). A charge already logged today isn't counted again.
 */
export function dueBefore(subs: Subscription[], today: string, payday: string, paidToday: Set<string>): Due[] {
  const out: Due[] = [];
  for (const s of subs) {
    let d = rollForward(s.nextCharge, s.cycle, today);
    for (let i = 0; d < payday && i < 60; i++) {
      if (!(d === today && paidToday.has(s.id))) out.push({ id: s.id, name: s.name, date: d, amount: s.amount, source: s.source });
      d = rollForward(s.nextCharge, s.cycle, addDays(d, 1));
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
}

export type Safe = {
  balances: Balance[];
  /** In your accounts now. */
  balance: number;
  due: Due[];
  payday: string;
  /** Days from today until payday (today counts; payday doesn't). */
  days: number;
  /** What the days until payday share: the balance this morning, less what's due. */
  pool: number;
  /** Today's share, in whole units. */
  perDay: number;
  spentToday: number;
  /** Today's share less what you've spent today (below zero: over). */
  left: number;
};

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Safe to spend today. The balance in each account is the newest one its texts report, so
 * today's payments made before that text are already off it: they're added back to find this
 * morning's money, which is shared over the days to payday after the plans due. Null without
 * a balance to start from.
 */
export function safeToSpend({ balances, subs, payday, today, expenses, raw = expenses }: { balances: Balance[]; subs: Subscription[]; payday: Payday; today: string; expenses: Expense[]; raw?: Expense[] }): Safe | null {
  if (!balances.length) return null;
  const balance = round(balances.reduce((n, b) => n + b.amount, 0));
  const todays = expenses.filter((e) => e.date === today);
  const spentToday = round(todays.reduce((n, e) => n + e.amount, 0));
  // Spent today from an account before its balance was read: already off that balance. Read from the log as stored
  // (`raw`), at the full amount that left the account: a split's whole charge, a withdrawal before cash came off it.
  const before = raw.filter((e) => {
    if (e.date !== today || e.refunded) return false;
    const b = balances.find((x) => x.source === e.source);
    return b && b.at.slice(0, 10) === today && (!e.at || e.at <= b.at);
  });
  // What left the account (a split payment's full amount, not your share).
  const morning = balance + before.reduce((n, e) => n + e.amount, 0);
  const pay = nextPayday(payday, today);
  const due = dueBefore(subs, today, pay, new Set(todays.map((e) => e.subId).filter((id): id is string => !!id)));
  const days = Math.max(1, daysBetween(today, pay));
  const pool = round(morning - due.reduce((n, d) => n + d.amount, 0));
  const perDay = Math.max(0, Math.floor(pool / days));
  return { balances, balance, due, payday: pay, days, pool, perDay, spentToday, left: round(perDay - spentToday) };
}

// --- One day as a slip ------------------------------------------------------------------------

export type DayPart = 'morning' | 'afternoon' | 'night' | 'untimed';

/** Morning until noon, afternoon until 5 pm, night after; `hourOf` gives the local hour of an ISO time. */
export function partOf(e: Expense, hourOf: (iso: string) => number): DayPart {
  if (!e.at) return 'untimed';
  const h = hourOf(e.at);
  return h < 12 ? 'morning' : h < 17 ? 'afternoon' : 'night';
}

/** A day's payments in its parts, earliest first, with each part's total. Empty parts are left out. */
export function dayParts(list: Expense[], hourOf: (iso: string) => number): { part: DayPart; items: Expense[]; total: number }[] {
  const order: DayPart[] = ['morning', 'afternoon', 'night', 'untimed'];
  const sorted = [...list].sort((a, b) => (a.at ?? '~').localeCompare(b.at ?? '~') || a.id.localeCompare(b.id));
  return order
    .map((part) => {
      const items = sorted.filter((e) => partOf(e, hourOf) === part);
      return { part, items, total: round(items.reduce((n, e) => n + e.amount, 0)) };
    })
    .filter((p) => p.items.length);
}

// --- Fees -----------------------------------------------------------------------------------

export type FeeKind = 'levy' | 'transfer' | 'bank' | 'other';
export const FEE_LABEL: Record<FeeKind, string> = { levy: 'E-levy', transfer: 'Transfer fees', bank: 'Bank charges', other: 'Other fees' };

/**
 * A list of fee entries by kind: a payment's fee entry splits into its E-levy and the rest
 * (the transfer fee); bank charges are their own texts; anything logged by hand is other.
 */
export function feeKinds(fees: Expense[]): { kind: FeeKind; amount: number; count: number }[] {
  const acc: Record<FeeKind, { amount: number; count: number }> = { levy: { amount: 0, count: 0 }, transfer: { amount: 0, count: 0 }, bank: { amount: 0, count: 0 }, other: { amount: 0, count: 0 } };
  const add = (k: FeeKind, n: number) => {
    if (n <= 0) return;
    acc[k].amount += n;
    acc[k].count += 1;
  };
  for (const e of fees) {
    if (e.id.endsWith('-fee')) {
      add('levy', e.levy ?? 0);
      add('transfer', e.amount - (e.levy ?? 0));
    } else if (e.merchant === 'BANK FEE') add('bank', e.amount);
    else add('other', e.amount);
  }
  return (Object.keys(acc) as FeeKind[]).map((kind) => ({ kind, amount: round(acc[kind].amount), count: acc[kind].count })).filter((k) => k.amount > 0).sort((a, b) => b.amount - a.amount);
}

import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { brandForMerchant } from '@/data/brands';
import { useGmailStore } from '@/data/gmail';
import { identify } from '@/data/review-items';
import type { Sms } from '@/data/sample-sms';
import { inbox, useInboxRead } from '@/data/sms-inbox';
import { getSubscription, markOneTime, removeSubscription, resolvePending, restorePending, restoreSubscription, unmarkOneTime, useData, type Pending } from '@/data/store';
import { getToday, useToday } from '@/data/today';
import {
  applyRefunds,
  applyRule,
  chargeGroups,
  categorise,
  counted,
  titleCase,
  dedupe,
  dropUnread,
  expensesFrom,
  idFor,
  isGateway,
  isOwnService,
  notAlreadyLogged,
  ownTransfers,
  mergeExpenses,
  nameFromReceipts,
  knownService,
  refilable,
  spendingCategory,
  SUBSCRIPTIONS,
  TO_SORT,
  type Expense,
} from '@/domain/spending';
import { parseEmail, parseRefund, type Email } from '@/domain/email-parser';
import { latestBalances, parseBalance, parseCashOut, parseCredit, parseRefundSms, parseSms, shopReceipt, type Balance } from '@/domain/sms-parser';
import { refreshRate } from '@/data/fx';
import { sourcesFor } from '@/domain/sources';
import { cedi, cediRaw, original } from '@/domain/money';
import { weekdayDate } from '@/domain/today';
import { getSettings } from '@/data/settings';
import { linkPlanPayments } from '@/domain/month-feed';
import { markFor, oneOffPayments, oneShot, planToPayments } from '@/domain/one-time';
import type { PaymentSource, Subscription, Transaction } from '@/domain/types';

// The spending log, saved on the device in its own store (so a year of payments isn't
// rewritten every time a subscription changes). Filled from your payment SMS by the scan,
// Rescan and live sync; cash and one-offs are logged by hand. Parsed fields only.

export type { Expense };

/** A category: its name, chart colour, and icon (SF Symbol / Material Symbol). */
export type Category = { id: string; label: string; color: string; ios: string; android: string; custom?: boolean };

export const defaultCategories: Category[] = [
  { id: SUBSCRIPTIONS, label: 'Subscriptions', color: '#1E1712', ios: 'arrow.triangle.2.circlepath', android: 'autorenew' },
  { id: 'groceries', label: 'Groceries', color: '#3DDC97', ios: 'basket', android: 'shopping_basket' },
  { id: 'eating-out', label: 'Eating out', color: '#FF5A36', ios: 'fork.knife', android: 'restaurant' },
  { id: 'transport', label: 'Transport', color: '#5BC0EB', ios: 'car', android: 'local_taxi' },
  { id: 'data', label: 'Data & airtime', color: '#FFD23F', ios: 'iphone', android: 'smartphone' },
  { id: 'bills', label: 'Bills & utilities', color: '#FFB547', ios: 'bolt', android: 'bolt' },
  { id: 'rent', label: 'Rent & home', color: '#C9A7FF', ios: 'house', android: 'home' },
  { id: 'health', label: 'Health', color: '#FF9EC7', ios: 'heart', android: 'favorite' },
  { id: 'personal', label: 'Personal', color: '#C9A7FF', ios: 'sparkles', android: 'auto_awesome' },
  { id: 'clothing', label: 'Clothing', color: '#7FD1C7', ios: 'tshirt', android: 'checkroom' },
  // Game purchases and in-game top-ups (diamonds, UC, V-Bucks): spending, never a plan.
  { id: 'games', label: 'Games', color: '#9DB4FF', ios: 'gamecontroller', android: 'sports_esports' },
  { id: 'family', label: 'Family & gifts', color: '#FF9EC7', ios: 'gift', android: 'redeem' },
  { id: 'giving', label: 'Giving', color: '#FFB27A', ios: 'hand.raised', android: 'volunteer_activism' },
  { id: 'cash', label: 'Cash', color: '#A8E6CF', ios: 'banknote', android: 'payments' },
  { id: 'savings', label: 'Savings & investing', color: '#9EE6C1', ios: 'chart.line.uptrend.xyaxis', android: 'savings' },
  { id: 'transfers', label: 'Transfers', color: '#D9D2C7', ios: 'arrow.up.right', android: 'north_east' },
  { id: 'fees', label: 'Fees', color: '#D9D2C7', ios: 'doc.text', android: 'receipt_long' },
  { id: 'other', label: 'Other', color: '#D9D2C7', ios: 'ellipsis', android: 'more_horiz' },
];
/** Not a category you pick: where unknown payments wait to be filed. */
export const toSortCategory: Category = { id: TO_SORT, label: 'To sort', color: '#FFD23F', ios: 'questionmark', android: 'help' };

/** Icons and colours a new category can use (35b). */
export const categoryIcons: { ios: string; android: string }[] = [
  { ios: 'graduationcap', android: 'school' },
  { ios: 'figure.and.child.holdinghands', android: 'child_care' },
  { ios: 'pawprint', android: 'pets' },
  { ios: 'dumbbell', android: 'fitness_center' },
  { ios: 'airplane', android: 'flight' },
  { ios: 'fuelpump', android: 'local_gas_station' },
  { ios: 'wrench', android: 'build' },
  { ios: 'book', android: 'menu_book' },
  { ios: 'cup.and.saucer', android: 'local_cafe' },
  { ios: 'wineglass', android: 'sports_bar' },
  { ios: 'scissors', android: 'content_cut' },
  { ios: 'building.columns', android: 'church' },
];
export const categoryColors = ['#3DDC97', '#FF5A36', '#5BC0EB', '#FFD23F', '#FFB547', '#C9A7FF', '#FF9EC7', '#7FD1C7'];

type Spending = {
  expenses: Expense[];
  categories: Category[];
  /** "Always file X here": merchant → category. */
  rules: Record<string, string>;
  /** Entries you removed ("not spending"): a later read doesn't bring them back. */
  removed: string[];
  /** When the inbox was last read into the log (null: never, so the next sync backfills). */
  capturedAt: string | null;
  /** The newest balance each account's texts reported, or one you typed in (safe to spend starts from these). */
  balances: Balance[];
  /** Accounts you left out of Safe to spend (M30a); their balances are kept and shown, not counted. */
  leftOut?: PaymentSource[];
  /** Names you gave places ("HUBTEL POS 3341" → "Mama Esi's chop bar"): merchant → name. */
  names: Record<string, string>;
};

const empty = (): Spending => ({ expenses: [], categories: defaultCategories, rules: {}, removed: [], capturedAt: null, balances: [], names: {} });

export const useSpending = create<Spending>()(
  persist(empty, {
    name: 'subtrack.spending',
    version: 5,
    // v2 reads many more wordings and keys entries by the real transaction id, so entries read by
    // v1 are dropped and read again (hand-logged ones, rules and categories stay).
    // v3 keeps two same charges on one day apart when the text has no transaction number (they
    // were saved as one), so the year of texts is read once more to bring back the ones that
    // were folded away. Everything saved stays; the read adds only what was missing, and
    // posts no notifications.
    // v4 stops reading card and wallet ads with a spend target as payments ("spend GHS 6,000 … for a chance to
    // win"); the year is read once more so the ones already saved drop out (entries you edited stay).
    // v5 names MoMo's "OVA" payments by what they were ("TekPay", "Payswitch in-store", not "OVA" or
    // "TEKPAY OVA CURRENT"); the year is read once more so saved entries take the new names.
    migrate: (saved, from) => {
      const s = saved as Spending;
      if (from < 2) return { ...s, expenses: s.expenses.filter((e) => e.origin === 'manual'), capturedAt: null };
      return from < 5 ? { ...s, capturedAt: null } : s;
    },
    storage: createJSONStorage(() => globalThis.localStorage),
    // Categories added in an update show up for people who already have a saved list.
    merge: (saved, current) => {
      const s = { ...current, ...(saved as Partial<Spending>) };
      const have = new Set(s.categories.map((k) => k.id));
      return { ...s, categories: [...s.categories, ...defaultCategories.filter((k) => !have.has(k.id))] };
    },
  }),
);
const get = useSpending.getState;
const set = useSpending.setState;

// --- Reading --------------------------------------------------------------------------------

/**
 * The log as it counts: charges given back (refunded) are left out, a split payment counts as your share, and cash
 * you've logged comes off the withdrawals it came from (see counted).
 */
export function useExpenses() {
  const expenses = useSpending((s) => s.expenses);
  const subs = useData((d) => d.subscriptions);
  const today = useToday();
  // A plan's charge that came in unlinked (another source, "Google Google") is read as that plan's payment, so it counts once.
  return useMemo(() => linkPlanPayments(counted(expenses), subs, today), [expenses, subs, today]);
}
/** Charges given back, newest first: the log shows them crossed out, and they count for nothing. */
export function useRefunded() {
  const expenses = useSpending((s) => s.expenses);
  return useMemo(() => expenses.filter((e) => !!e.refunded), [expenses]);
}
/** Payments charged twice (the same amount, place and account minutes apart), gathered: each id maps to every charge in its group, oldest first (three or more stay one group). */
export function useChargeGroups() {
  const expenses = useSpending((s) => s.expenses);
  return useMemo(() => chargeGroups(expenses), [expenses]);
}
/** Charged twice (or more) in the week up to `today`: each group once, on its latest charge (K27t). */
export function useRecentTwice(today: string) {
  const groups = useChargeGroups();
  const expenses = useSpending((s) => s.expenses);
  return useMemo(() => {
    const weekAgo = new Date(Date.parse(today) - 7 * 86_400_000).toISOString().slice(0, 10);
    return expenses.flatMap((e) => {
      const group = groups.get(e.id);
      return group && e.date >= weekAgo && group.at(-1)!.id === e.id ? [{ e, group }] : [];
    });
  }, [expenses, groups, today]);
}
/** The same, for code outside components (the payment notifications). */
export const chargeGroupsNow = () => chargeGroups(get().expenses);
/** "2:20 and 2:24 pm", "2:20, 2:24 and 2:28 pm": the times of some payments, the am/pm said once when they share it. */
export function timesOf(list: Expense[]): string {
  const t = list.flatMap((e) => (e.at ? [timeOf(e.at)] : []));
  const tail = t.at(-1)?.slice(-2);
  const short = t.map((x, i) => (i < t.length - 1 && tail && x.endsWith(tail) ? x.slice(0, -3) : x));
  return short.length > 1 ? `${short.slice(0, -1).join(', ')} and ${short.at(-1)}` : (short[0] ?? '');
}
export const useCategories = () => useSpending((s) => s.categories);
/** The text or receipt email a payment was read from, while it's still on the phone (the last inbox read and the receipts Gmail kept). */
export function useSource(e: Expense | undefined) {
  const one = useMemo(() => (e ? [e] : []), [e]);
  return useSources(one).get(e?.id ?? '');
}
/** The same for several payments at once, by id (each message is parsed once). Found again when the inbox read lands. */
export function useSources(list: Expense[]) {
  const mail = useGmailStore((s) => s.mail);
  const read = useInboxRead();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `read` stands for the inbox cache, which isn't state
  return useMemo(() => sourcesFor(list, inbox(), Object.values(mail).flatMap((b) => b.kept), getSettings().home), [list, mail, read]);
}
/** What a payment cost as charged: dollars or the other currency when it was one, else the home amount. */
export const chargedAs = (e: Expense) => (e.usd !== undefined ? original(e.usd, 'USD') : e.fx ? original(e.fx.amount, e.fx.currency as never) : cedi(e.amount));
/**
 * "Ask for a refund" on a charge made more than once: a message for the place or the bank with the real figure (even
 * while amounts are hidden on screen), the times, the account and the references. `group` is oldest first.
 */
export function refundMessage(group: Expense[], account: string) {
  const e = group.at(-1)!;
  const n = group.length;
  const amount = e.usd !== undefined || e.fx ? chargedAs(e) : cediRaw(e.amount);
  const refs = group.map((x) => x.ref).filter(Boolean);
  return [
    `I was charged ${amount} ${n === 2 ? 'twice' : `${n} times`} at ${e.name} on ${weekdayDate(e.date)}, at ${timesOf(group)}, from my ${account} account.`,
    refs.length ? `References: ${refs.join(', ')}.` : null,
    `I made one payment. Please refund the extra ${n === 2 ? 'charge' : 'charges'}.`,
  ]
    .filter(Boolean)
    .join('\n');
}
/** "4:12 pm" from an ISO datetime, in the phone's time zone. */
export const timeOf = (iso: string) =>
  new Date(iso)
    .toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })
    .replace(/\s?([ap])\.?m\.?/i, ' $1m')
    .toLowerCase();
/** The categories, for code outside components. */
export const categoryList = () => useSpending.getState().categories;
export const getExpense = (id: string) => get().expenses.find((e) => e.id === id);
export const captured = () => get().capturedAt !== null;

/** A category by id (To sort and categories you deleted still resolve, so old rows never break). */
export function categoryOf(id: string, list: Category[] = get().categories): Category {
  if (id === TO_SORT) return toSortCategory;
  return list.find((c) => c.id === id) ?? defaultCategories.find((c) => c.id === id) ?? defaultCategories[defaultCategories.length - 1];
}

/**
 * Entries waiting to be filed, newest first. Charges from a repeat that's waiting in Review
 * aren't asked about twice: keeping it files them under Subscriptions, turning it down
 * brings them here.
 */
export function useToSort() {
  const expenses = useExpenses();
  const pending = useData((d) => d.pending);
  return useMemo(() => {
    const waiting = new Set(pending.map((p) => p.name));
    return expenses.filter((e) => e.category === TO_SORT && !(e.merchant && waiting.has(identify({ merchant: e.merchant } as never).name)));
  }, [expenses, pending]);
}

// --- Filling it from the inbox --------------------------------------------------------------

/** The tracked plan a debit pays for, if any (named brands by brand and source; others by name). */
function planFor(t: Transaction, subs: Subscription[]) {
  const brand = brandForMerchant(t.merchant)?.slug;
  if (brand) return subs.find((s) => s.brand === brand && s.source === t.source);
  const name = identify({ merchant: t.merchant } as never).name;
  return subs.find((s) => (s.brand === 'custom' || s.brand === 'apple') && s.name === name && s.source === t.source);
}

/** A charge from a service we know (Netflix, Boomplay…) is a subscription even when you don't track it. */
function known(e: Expense): Expense {
  const b = e.merchant && !e.subId && !(e.merchant in get().rules) ? knownService(e.merchant) : undefined;
  if (b) return { ...e, category: spendingCategory(b.category), name: b.name, brand: b.slug };
  // A place you named shows under that name (fee entries keep theirs).
  const named = e.merchant && !e.subId && !e.brand ? get().names[e.merchant] : undefined;
  return named ? { ...e, name: named } : e;
}

/**
 * Reads payment messages into the log: every debit becomes an entry (or two, with its fees),
 * charges for plans you track are filed under Subscriptions with the plan's name, and the
 * rest are filed by your rules and the known-places table. Safe to run on the same messages
 * again: entries are keyed by their transaction, so nothing is counted twice.
 */
export async function captureFromInbox(messages: Sms[]) {
  // Today's dollar rate first, so card charges in USD can be converted (they wait without one).
  const rate = await refreshRate();
  const subs = useData.getState().subscriptions;
  const receipts = messages.map((m) => shopReceipt(m.sender, m.body)).filter((r) => r !== null);
  const { home } = getSettings();
  const read = messages.map((m) => ({ t: parseSms(m.sender, m.body, m.receivedAt, home), at: m.receivedAt })).filter((x): x is { t: Transaction; at: string } => x.t !== null);
  const txs = nameFromReceipts(
    read.map((x) => x.t),
    receipts,
  );
  // Money moved between your own accounts isn't spending (its fees still are): bank push
  // services, and payments that land in another of your accounts within half an hour.
  const credits = messages.map((m) => parseCredit(m.sender, m.body, m.receivedAt)).filter((c) => c !== null);
  const own = ownTransfers(
    read.map((x, i) => ({ id: idFor(txs[i]), amount: txs[i].amount, source: txs[i].source, at: x.at })),
    credits,
  );
  for (const t of txs) if (isOwnService(t.merchant)) own.add(idFor(t));
  // Cash taken out counts under Cash (and comes off as you log what you spent it on).
  const cash = messages.map((m) => parseCashOut(m.sender, m.body, m.receivedAt, home)).filter((t): t is Transaction => t !== null);
  const plans = new Map(txs.map((t) => [idFor(t), planFor(t, subs)]));
  const incoming = expensesFrom([...txs, ...cash], get().rules, rate, getSettings().home)
    .filter((e) => !own.has(e.id))
    .map((e) => {
      const plan = plans.get(e.id); // fee entries have their own id, so they stay under Fees
      return plan ? { ...e, category: SUBSCRIPTIONS, subId: plan.id, name: plan.name } : known(e);
    });
  const from = messages.reduce((min, m) => (m.receivedAt < min ? m.receivedAt : min), '9999').slice(0, 10);
  const seen = messages.map((m) => parseBalance(m.sender, m.body, m.receivedAt)).filter((b) => b !== null);
  // Entries logged before payments kept their time, or before the E-levy was kept apart, get them
  // now from the same text; so does a shop name the parser now reads better ("OVA" became "Payswitch
  // in-store"), unless you changed the entry or it belongs to a plan. Nothing else about the entry changes.
  const fresh = new Map(incoming.map((e) => [e.id, e]));
  const fill = (e: Expense) => {
    const f = fresh.get(e.id);
    // Never back to a gateway's name: a shop's receipt may have named that payment since.
    const renamed = !!f?.merchant && !!e.merchant && f.merchant !== e.merchant && !e.edited && !e.subId && (!isGateway(f.merchant) || isGateway(e.merchant));
    if (!f || (!renamed && (e.at || !f.at) && (e.levy !== undefined || !f.levy))) return e;
    return {
      ...e,
      ...(!e.at && f.at ? { at: f.at } : {}),
      ...(e.levy === undefined && f.levy ? { levy: f.levy } : {}),
      ...(renamed ? { merchant: f.merchant, name: e.name === titleCase(e.merchant!) ? f.name : e.name } : {}),
    };
  };
  set((s) => ({ balances: latestBalances([...s.balances, ...seen]), expenses: fresh.size ? s.expenses.map(fill) : s.expenses }));
  // Refund and reversal texts cancel the charge they give back.
  const refunds = messages.map((m) => parseRefundSms(m.sender, m.body, m.receivedAt, home)).filter((r) => r !== null);
  set((s) => ({
    expenses: applyRefunds(
      mergeExpenses(messages.length ? dropUnread(s.expenses, incoming, from) : s.expenses, incoming, s.removed).map((e) =>
        refilable(e) ? known({ ...e, category: categorise(e.merchant ?? '', get().rules) }) : e.category === TO_SORT && !e.edited ? known(e) : e,
      ),
      refunds,
    ),
    capturedAt: new Date().toISOString(),
  }));
}

/**
 * Reads Gmail receipts into the log too: a receipt is a payment whether or not it repeats. A
 * charge the texts already logged (same amount, within a day) isn't logged again; a plan you
 * track files under Subscriptions, a known shop under its brand, the rest waits in To sort.
 * `complete`: these are all the mail every account has kept, so an entry from mail the reader no
 * longer counts as a payment (a shipping notice, a policy email, a receipt now named by its shop)
 * goes, unless you changed it by hand.
 */
export async function captureFromMail(emails: Email[], complete = false) {
  const rate = await refreshRate();
  const subs = useData.getState().subscriptions;
  const parsed = emails.map(parseEmail).filter((t): t is Transaction => t !== null);
  const txs = notAlreadyLogged(parsed, get().expenses);
  const plans = new Map(txs.map((t) => [idFor(t), planFor(t, subs)]));
  const incoming = expensesFrom(txs, get().rules, rate, getSettings().home).map((e) => {
    const plan = plans.get(e.id);
    return plan ? { ...e, category: SUBSCRIPTIONS, subId: plan.id, name: plan.name } : known(e);
  });
  const prune = complete && emails.length > 0;
  // An entry from an email the texts also logged goes too (older versions kept both copies of a dollar charge).
  const read = txs.flatMap((t) => [{ id: idFor(t) }, { id: `${idFor(t)}-fee` }]);
  const from = emails.reduce((min, e) => (e.receivedAt < min ? e.receivedAt : min), '9999').slice(0, 10);
  // A shop's refund email cancels the charge it gives back.
  const refunds = emails.map(parseRefund).filter((r) => r !== null);
  if (incoming.length || prune || refunds.length) set((s) => ({ expenses: applyRefunds(mergeExpenses(prune ? dropUnread(s.expenses, read, from, true) : s.expenses, incoming, s.removed), refunds) }));
}

/**
 * Files what's waiting in To sort by today's rules and known places (people, top-ups, banks,
 * brands…), without reading the inbox. Entries you filed or edited yourself aren't touched.
 */
export function refileToSort() {
  // One payment, one entry: copies left by older versions are folded together first.
  set((s) => {
    const once = dedupe(s.expenses);
    return once === s.expenses ? s : { expenses: once };
  });
  set((s) => {
    let moved = false;
    const expenses = s.expenses.map((e) => {
      if (!refilable(e)) return e;
      const next = known({ ...e, category: categorise(e.merchant ?? '', s.rules) });
      if (next.category === e.category) return e;
      moved = true;
      return next;
    });
    return moved ? { expenses } : s;
  });
}

/** A plan was added or kept: its earlier charges already in the log move to Subscriptions under its name. */
export function linkPlan(sub: Subscription) {
  set((s) => ({
    expenses: s.expenses.map((e) => {
      if (e.subId || !e.merchant || e.origin !== 'sms' || e.source !== sub.source) return e;
      const t = { merchant: e.merchant, source: e.source as PaymentSource } as Transaction;
      return planFor(t, [sub]) ? { ...e, category: SUBSCRIPTIONS, subId: sub.id, name: sub.name } : e;
    }),
  }));
}

// Plans added after their charges were read (saved from results, kept in Review, typed in):
// their charges move under Subscriptions.
useData.subscribe((d, prev) => {
  if (d.subscriptions === prev.subscriptions) return;
  const before = new Set(prev.subscriptions.map((s) => s.id));
  d.subscriptions.filter((s) => !before.has(s.id)).forEach(linkPlan);
});

// --- Editing --------------------------------------------------------------------------------

/** 31 Log a payment: cash and one-offs typed in by hand. */
export function addExpense(e: Omit<Expense, 'id' | 'origin'>) {
  const id = `manual-${Date.now().toString(36)}`;
  // Logged today: it happened about now. An earlier day has no time.
  const at = e.date === new Date().toISOString().slice(0, 10) ? new Date().toISOString() : undefined;
  set((s) => ({ expenses: mergeExpenses(s.expenses, [{ ...e, ...(at ? { at } : {}), id, origin: 'manual', edited: true }], []) }));
  return id;
}

export function updateExpense(id: string, patch: Partial<Omit<Expense, 'id' | 'origin'>>) {
  set((s) => ({ expenses: s.expenses.map((e) => (e.id === id ? { ...e, ...patch, edited: true } : e)) }));
}

/** File an entry; with `always`, every payment to that merchant goes there from now on. */
export function fileExpense(id: string, category: string, always: boolean) {
  const e = getExpense(id);
  if (!e) return;
  set((s) => {
    const list = s.expenses.map((x) => (x.id === id ? { ...x, category, edited: true } : x));
    if (!always || !e.merchant) return { expenses: list };
    return { expenses: applyRule(list, e.merchant, category), rules: { ...s.rules, [e.merchant]: category } };
  });
}

/** Files several payments at once (a gateway's, or "the rest under Other"), with no rule. */
export function fileMany(ids: string[], category: string) {
  const pick = new Set(ids);
  set((s) => ({ expenses: s.expenses.map((x) => (pick.has(x.id) ? { ...x, category, edited: true } : x)) }));
}

/**
 * Name a place once: every payment there shows the name, now and from later texts. An empty
 * name goes back to the one in the texts.
 */
export function namePlace(merchant: string, name: string) {
  const n = name.trim();
  set((s) => {
    const names = { ...s.names };
    if (n) names[merchant] = n;
    else delete names[merchant];
    return { names, expenses: s.expenses.map((e) => (e.merchant === merchant && !e.subId && !e.brand && !e.id.endsWith('-fee') ? { ...e, name: n || titleCase(merchant) } : e)) };
  });
}
export const useBalances = () => useSpending((s) => s.balances);
const none: PaymentSource[] = [];
export const useLeftOut = () => useSpending((s) => s.leftOut ?? none);

/** Account sheet (M30a): the balance you typed. It stands until a text newer than now reports one. */
export function setBalance(source: PaymentSource, amount: number) {
  set((s) => ({ balances: latestBalances([...s.balances.filter((b) => b.source !== source), { source, amount: Math.round(amount * 100) / 100, at: new Date().toISOString(), manual: true }]) }));
}

/** Account sheet (M30a): count an account in Safe to spend, or leave it out. */
export function setLeftOut(source: PaymentSource, out: boolean) {
  set((s) => {
    const now = (s.leftOut ?? []).filter((x) => x !== source);
    return { leftOut: out ? [...now, source] : now };
  });
}

/** Turn an "always file here" off (the entries already filed stay where they are). */
export function forgetRule(merchant: string) {
  set((s) => {
    const rules = { ...s.rules };
    delete rules[merchant];
    return { rules };
  });
}

/** Undo for filing and removing: put the entry (and the rules) back as they were. */
export function restoreSpending(snapshot: Pick<Spending, 'expenses' | 'rules' | 'removed'>) {
  set(snapshot);
}
export const snapshot = () => {
  const { expenses, rules, removed } = get();
  return { expenses, rules, removed };
};

/** "Not refunded": the refund matched to this charge wasn't for it. It counts again, and that refund is used up. */
export function markNotRefunded(id: string) {
  set((s) => ({ expenses: s.expenses.map((e) => (e.id === id && e.refunded ? { ...e, refunded: undefined, refundedAt: undefined, notRefunded: e.refunded } : e)) }));
}

/** "Both mine": every charge in the group was meant, so none is flagged again. */
export function markTwiceOk(id: string) {
  const group = new Set((chargeGroups(get().expenses).get(id) ?? []).map((e) => e.id));
  set((s) => ({ expenses: s.expenses.map((e) => (e.id === id || group.has(e.id) ? { ...e, twiceOk: true } : e)) }));
}

/** "Not spending? Remove it": gone from the log, and a later read won't bring it back. */
/** Payments logged by "It was one-time" (already shaped, see domain/one-time); ids already in the log are skipped. */
export function logPayments(list: Expense[]) {
  set((s) => {
    const have = new Set(s.expenses.map((e) => e.id));
    return { expenses: [...s.expenses, ...list.filter((e) => !have.has(e.id))] };
  });
}

/** Undo of logPayments: those entries go, and aren't remembered as removed. */
export function dropPayments(ids: string[]) {
  const gone = new Set(ids);
  set((s) => ({ expenses: s.expenses.filter((e) => !gone.has(e.id)) }));
}

/** Payments let go of a plan (it was one-time), or given back to it on Undo. Their category stays. */
export function setPlanOf(ids: string[], subId: string | undefined) {
  const pick = new Set(ids);
  set((s) => ({ expenses: s.expenses.map((e) => (pick.has(e.id) ? { ...e, subId } : e)) }));
}

/**
 * Review's "One-time": the card's payments the log lacks are logged, it's remembered as a one-off, and the card leaves
 * the queue (not turned down: a real repeat later may be offered). Returns the undo.
 */
export function pendingWasOneTime(p: Pending) {
  const today = getToday();
  const add = oneOffPayments(p, get().expenses, today);
  const mark = markFor(p, today);
  logPayments(add);
  markOneTime(mark);
  resolvePending(p.id, true);
  return oneShot(() => {
    dropPayments(add.map((e) => e.id));
    unmarkOneTime(mark);
    restorePending(p);
  });
}

/**
 * The plan page's "It was one-time": the plan goes, its paid charges with no payment become payments (totals stay as
 * they were), its payments let go of it, and it's remembered as a one-off. Returns the undo.
 */
export function planWasOneTime(id: string) {
  const sub = getSubscription(id);
  if (!sub) return undefined;
  const today = getToday();
  const { add } = planToPayments(sub, linkPlanPayments(counted(get().expenses), useData.getState().subscriptions, today), today);
  // Only links saved in the log need undoing; the derived ones go with the plan.
  const unlink = get().expenses.filter((e) => e.subId === id).map((e) => e.id);
  const mark = markFor(sub, today);
  removeSubscription(id);
  setPlanOf(unlink, undefined);
  logPayments(add);
  markOneTime(mark);
  return oneShot(() => {
    restoreSubscription(sub);
    setPlanOf(unlink, id);
    dropPayments(add.map((e) => e.id));
    unmarkOneTime(mark);
  });
}

export function removeExpense(id: string) {
  set((s) => ({ expenses: s.expenses.filter((e) => e.id !== id), removed: [...s.removed, id] }));
}

// --- Categories -----------------------------------------------------------------------------

export function addCategory(c: Omit<Category, 'id' | 'custom'>) {
  const id = `c-${Date.now().toString(36)}`;
  set((s) => ({ categories: [...s.categories, { ...c, id, custom: true }] }));
  return id;
}

export function updateCategory(id: string, patch: Partial<Omit<Category, 'id'>>) {
  set((s) => ({ categories: s.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
}

/** Drag to reorder. Subscriptions stays first (it fills itself). */
export function moveCategory(from: number, to: number) {
  set((s) => {
    const list = [...s.categories];
    const lo = list[0]?.id === SUBSCRIPTIONS ? 1 : 0;
    const target = Math.max(lo, Math.min(list.length - 1, to));
    if (from < lo || from === target) return s;
    const [c] = list.splice(from, 1);
    list.splice(target, 0, c);
    return { categories: list };
  });
}

/** Settings → Wipe data: the log, your rules and what you removed; categories stay. */
export function wipeExpenses() {
  set({ expenses: [], rules: {}, removed: [], capturedAt: null, balances: [], names: {}, leftOut: [] });
}

/** Settings → Wipe data: categories you made; payments filed under them go to Other. */
export function wipeCustomCategories() {
  set((s) => {
    const gone = new Set(s.categories.filter((k) => k.custom).map((k) => k.id));
    return { categories: s.categories.filter((k) => !k.custom), expenses: s.expenses.map((e) => (gone.has(e.category) ? { ...e, category: 'other' } : e)) };
  });
}

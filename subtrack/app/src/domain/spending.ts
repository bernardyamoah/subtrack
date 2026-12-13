import type { PaymentSource, Refund, Transaction } from './types';
import { brandBySlug, brandForMerchant, logoForMerchant } from '../data/brands.ts';
import { vendorFor } from './vendors.ts';

// The spending log: every debit we read, plus what you log by hand. Subscriptions stay the
// headline; this is the wider picture around them. Pure functions only (tested in node).

/** One payment in the log. Parsed fields only: the message text itself is never stored. */
export type Expense = {
  id: string;
  date: string; // ISO day
  /** When it happened (ISO datetime), when the message or the log says: shown as the time of day, and the order within a day. */
  at?: string;
  amount: number; // cedis
  /** Category id; 'to-sort' until it's filed. */
  category: string;
  /** Normalised merchant from the SMS ("SHOPRITE ACCRA MALL"). */
  merchant?: string;
  /** What the row shows: the plan's name, a title-cased merchant, or the category. */
  name: string;
  note?: string;
  source: PaymentSource | 'cash';
  origin: 'sms' | 'manual';
  /** Set when it's a tracked subscription's charge. */
  subId?: string;
  /** A known service's brand (its logo), tracked or not. */
  brand?: string;
  /** A dollar charge: what it cost in dollars (the amount is converted, so it's approximate). */
  usd?: number;
  /** A charge in another currency (not dollars): what it cost there. The amount is converted. */
  fx?: { amount: number; currency: string };
  /** The SMS transaction reference, so one debit is never counted twice. */
  ref?: string;
  /** True once you've filed or edited it yourself: a later rule doesn't move it. */
  edited?: boolean;
  /** On a payment's fee entry: the E-levy part of it. */
  levy?: number;
  /** Given back: the key of the refund that cancelled it. A refunded charge isn't counted. */
  refunded?: string;
  /** When that refund came (ISO datetime). */
  refundedAt?: string;
  /** You said a refund the app matched to this charge wasn't for it: that refund is used up, and it counts again. */
  notRefunded?: string;
  /** You said a second charge of the same amount at the same place minutes apart was meant (see chargedTwice). */
  twiceOk?: boolean;
  /** Split with others: your part of the amount (home currency). Every total counts this instead of the amount. */
  share?: number;
  /**
   * Only on counted() output, on a split payment: the full amount charged (its `amount` there is your share).
   * What the export shows as the amount.
   */
  charged?: number;
};

export const TO_SORT = 'to-sort';
export const SUBSCRIPTIONS = 'subscriptions';
export const CASH = 'cash';
export const FEES = 'fees';

// Statement names we can file without asking, matched on the normalised merchant.
// Anything not here (people, small shops) goes to To sort; your own rules come first.
const known: [RegExp, string][] = [
  [/\b(SHOPRITE|MELCOM|MAX ?MART|PALACE|CHINA MALL|GAME STORES?|KOALA|SUPERMARKET|MARKET|MART)\b/, 'groceries'],
  [/\b(KFC|PAPAYE|CHICKEN REPUBLIC|PIZZA|BURGER|STARBITES|CAFE|COFFEE|RESTAURANT|CHOP ?BAR|CHOPSHOP|SHAWARMA|EATERY|KITCHEN|GLOVO|JUMIA FOOD)\b/, 'eating-out'],
  [/\b(BOLT|UBER|YANGO|SHELL|TOTALENERGIES|TOTAL|GOIL|STAR OIL|STC|VIP|METRO MASS|FUEL)\b/, 'transport'],
  // MoMo sends airtime and data bought for yourself as a payment "to MTN".
  [/^(MTN|TELECEL|AT)$/, 'data'],
  // Wallet-to-bank and wallet-to-wallet pushes move money; they aren't a purchase.
  [/PUSH\b/, 'transfers'],
  [/\b(AIRTIME|BUNDLE|DATA|TOPUP\w*)\b/, 'data'],
  // Money sent to a bank from the wallet (usually your own account there).
  [/\bBANK$/, 'transfers'],
  [/\b(ECG|GWCL|GHANA WATER|ELECTRICITY|PREPAID|NEDCO|ZOOMLION)\b/, 'bills'],
  [/\b(PHARMACY|CHEMIST|HOSPITAL|CLINIC|NHIS|LAB|DIAGNOSTIC)\b/, 'health'],
  [/\b(CHURCH|TITHE|OFFERING|MOSQUE|MINISTR(Y|IES)|FOUNDATION|CHARITY)\b/, 'giving'],
  [/\b(SALON|BARBER|SPA)\b/, 'personal'],
  // In-game top-ups and game stores with no logo yet (the ones with one are in vendors.ts).
  [/\b(FREE ?FIRE|BLOOD ?STRIKE|MIDAS ?BUY|CODA ?SHOP|GARENA|SEAGM|UNIPIN|NETEASE GAMES|PLAYSTATION STORE|XBOX STORE)\b/, 'games'],
  [/\bBANK FEE\b/, 'fees'],
  [/^CASH WITHDRAWAL$/, 'cash'],
  [/\b(PETRA|DATABANK|ACHIEVE|INVESTMENTS?|SECURITIES|PENSIONS?|SUSU)\b/, 'savings'],
];

// Payment gateways stand between you and many different shops: their name says nothing about
// what was bought, so "always file it here" would be wrong for them.
const GATEWAYS = /\b(PAYSTACK|BLUPAY|CELLULANT|ZEEPAY\w*|EPAYMENT|PAWAPAY|EXPRESSPAY|ONEWALLET|PALMPAY|HUBTEL|GHQR|OVA|TEKPAY|PAYSWITCH|QUICKPAY|DIRECTPAY|MERCHANT \d+|MOMO POS|\w+ INV)\b/;
export const isGateway = (merchant?: string) => !!merchant && GATEWAYS.test(merchant);

// Words a business name has and a person's name doesn't.
const BUSINESS =
  /\b(ENTERPRISES?|TRADING|VENTURES?|MINI|MART|SHOPS?|STORES?|LTD|LIMITED|COMPANY|SERVICES?|TECH\w*|BANK|MOMO|POS|INV|MERCHANT|\w*PAY|CHURCH|MINISTR\w*|SECURITIES|FUND|CAPITAL|INSURANCE|HOSPITAL|PHARMACY|CHEMIST|SCHOOL|ACADEMY|RESTAURANT|KITCHEN|CAFE|GHANA|NETWORKS?|EMPIRE|LOG|CASH|GLOBAL|INTERNATIONAL|CONSULT\w*|AGENCY|GROUP|HOLDINGS|SOLUTIONS|SYSTEMS|MOTORS?|ELECTRONICS|FASHION|BOUTIQUE|SALON|HOTEL|LODGE|FARMS?|FOODS?|COLLECTIONS?|CENTRE|CENTER|ASSOCIATES|PLUS|PRO|PRIME|PREMIUM|ONE|GYM|BROADBAND|BUNDLE|DATA|AIRTIME|TOPUP\w*|WITHDRAWAL|FEE)\b/;

/**
 * A payment to a person ("JENNIFER SAMUEL"): two to five plain words, none of them a business
 * word. Money sent to people is a transfer, never a subscription.
 */
export const isPerson = (merchant: string) => {
  const words = merchant.trim().split(/\s+/);
  return words.length >= 2 && words.length <= 5 && words.every((w) => /^[A-Z][A-Z'-]+$/.test(w)) && !BUSINESS.test(merchant) && !GATEWAYS.test(merchant);
};

/**
 * A service we have a brand for, by its shop name ("GOOGLE GEARUP"): health and internet brands file there, the rest
 * under Subscriptions. Google's catch-all logo for "GOOGLE <anything>" names no service, so it doesn't count.
 */
const personNotService = (merchant: string) => isPerson(merchant) && brandForMerchant(merchant)?.name.toUpperCase() !== merchant.replace(/\s+/g, ' ').trim() && !/^GOOGLE\b/.test(merchant);

/** The service a statement name is, as brandForMerchant, except a person who shares a brand's first word ("CLAUDE ADJEI"). */
export const knownService = (merchant: string) => (personNotService(merchant) ? undefined : brandForMerchant(merchant));

export function brandCategory(merchant: string): string | undefined {
  // A person who shares a brand's first word ("CLAUDE ADJEI") stays a person: only the brand's exact name, or Google's
  // Play billing ("GOOGLE GEARUP"), makes a name-shaped merchant a service.
  if (personNotService(merchant)) return undefined;
  const slug = logoForMerchant(merchant);
  const brand = slug && slug !== 'googleone' ? brandBySlug(slug) : undefined;
  return brand ? spendingCategory(brand.category) : undefined;
}

/** A brand's plan category as a spending one: health and internet have their own, the rest are Subscriptions. */
export const spendingCategory = (planCategory: string) => (planCategory === 'health' ? 'health' : planCategory === 'internet' ? 'data' : SUBSCRIPTIONS);

/**
 * The category a merchant files under: your rule first, then the vendor glossary, then what we
 * know by word, then a known service's brand, then people under Transfers, else To sort.
 * (A brand comes before people: "GOOGLE GEARUP" reads like a name.)
 */
export function categorise(merchant: string, rules: Record<string, string>): string {
  if (rules[merchant]) return rules[merchant];
  return vendorFor(merchant)?.category ?? known.find(([re]) => re.test(merchant))?.[1] ?? brandCategory(merchant) ?? (isPerson(merchant) || merchant === 'OTHER NETWORKS' ? 'transfers' : TO_SORT);
}

/** Filed by our guess, not by you, and worth another look: To sort, or a known service guessed to be a person (Transfers). */
export const refilable = (e: { category: string; edited?: boolean; merchant?: string }) => !e.edited && !!e.merchant && (e.category === TO_SORT || (e.category === 'transfers' && !!brandCategory(e.merchant)));

/**
 * Could repeat payments to this merchant be a subscription? Not when it's a person, a payment
 * gateway, your own transfer, a bank fee or cash, or a place already filed as everyday
 * spending (food, fuel, savings, giving…). Known services are let through before this.
 */
const NOT_PLANS = new Set(['groceries', 'eating-out', 'transport', 'transfers', 'giving', 'fees', 'cash', 'savings', 'health', 'personal', 'bills', 'games']);
export const couldBePlan = (merchant: string) => !isGateway(merchant) && !/\bBANK\b/.test(merchant) && !NOT_PLANS.has(categorise(merchant, {}));

// Initialisms stay in capitals: "KFC Accra Mall", "ECG Prepaid", not "Kfc", "Ecg".
const ACRONYMS = new Set(['OVA', 'POS', 'MTN', 'ECG', 'GCB', 'NHIS', 'GWCL', 'STC', 'VIP', 'ATM', 'UBA', 'GTB', 'SG', 'DSTV', 'AT']);
const SMALL = new Set(['OF', 'AND', 'THE', 'FOR', 'AT', 'IN']);
/**
 * Gateway payments ("OVA", "TekPay") get the shop's name from a processor's receipt for the
 * same amount on the same day. Each receipt names one payment.
 */
export function nameFromReceipts<T extends { merchant: string; amount: number; date: string }>(txs: T[], receipts: { amount: number; date: string; shop: string }[]): T[] {
  const left = [...receipts];
  return txs.map((t) => {
    if (!isGateway(t.merchant)) return t;
    const i = left.findIndex((r) => r.amount === t.amount && r.date === t.date);
    if (i < 0) return t;
    const [r] = left.splice(i, 1);
    return { ...t, merchant: r.shop };
  });
}

/** "SHOPRITE ACCRA MALL" → "Shoprite Accra Mall"; "KFC ACCRA MALL" → "KFC Accra Mall". */
export const titleCase = (merchant: string) =>
  merchant
    .split(' ')
    .map((w, i) => (ACRONYMS.has(w) || (w.length > 1 && !/[AEIOUY]/.test(w)) ? w : i && SMALL.has(w) ? w.toLowerCase() : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(' ');

/** A stable id for a debit: its reference when the message had one, else what it was. */
/**
 * An entry's id: the wallet and transaction number; without one, the day, place and amount, plus
 * the message's time for texts (two same charges minutes apart are two payments, not one).
 * Receipts from mail keep no time: a shop can send two emails about one order.
 */
export const idFor = (t: Transaction) => {
  if (t.reference) return `sms-${t.source}-${t.reference}`;
  const base = `sms-${t.source}-${t.date}-${t.merchant}-${t.amount}`.replace(/\s+/g, '_');
  return t.source !== 'gmail' && t.at ? `${base}@${t.at.slice(11, 19).replace(/:/g, '')}` : base;
};
/** The id older versions gave the same entry (without the message time): what saved entries and `removed` may hold. */
export const legacyId = (id: string) => id.replace(/@\d{6}(?=(-fee)?$)/, '');

/**
 * One payment, one entry. The same text can end up as two entries when the way entries are
 * keyed changes (older versions keyed some texts by day, place and amount; now by the
 * transaction number), so this folds them together:
 * - entries from the same wallet with the same transaction number are one payment;
 * - on the same day, place and amount, an entry without a transaction number is the same
 *   payment as one with it from the same message time (two different numbers, or two texts at
 *   different times, are two real payments, and both stay).
 * What you changed on a dropped copy (category, note, name) moves to the one that stays, and
 * a dropped payment's fee entry goes with it. Manual entries are never touched.
 */
export function dedupe(list: Expense[]): Expense[] {
  const groups = new Map<string, Expense[]>();
  for (const e of list) {
    if (e.origin !== 'sms' || e.id.endsWith('-fee') || !e.merchant) continue;
    const k = `${e.source}|${e.date}|${e.merchant}|${e.usd ?? e.amount}`;
    groups.set(k, [...(groups.get(k) ?? []), e]);
  }
  const drop = new Set<string>();
  const carry = new Map<string, Expense>();
  // Same wallet, same transaction number: one payment, even if its name changed in between.
  const seen = new Map<string, Expense>();
  for (const e of list) {
    if (e.origin !== 'sms' || e.id.endsWith('-fee') || !e.ref || !txn(e.ref)) continue;
    const k = `${e.source}|${e.ref}`;
    const kept = seen.get(k);
    if (!kept) {
      seen.set(k, e);
      continue;
    }
    drop.add(e.id);
    carry.set(kept.id, pick(carry.get(kept.id) ?? kept, e));
  }
  for (const g of groups.values()) {
    g.splice(0, g.length, ...g.filter((e) => !drop.has(e.id)));
    if (g.length < 2) continue;
    const byRef = new Map<string, Expense>();
    for (const e of g) {
      if (!e.ref || !txn(e.ref)) continue;
      const kept = byRef.get(e.ref);
      if (!kept) {
        byRef.set(e.ref, e);
        continue;
      }
      drop.add(e.id);
      carry.set(kept.id, pick(carry.get(kept.id) ?? kept, e));
    }
    // Without a transaction number: the same payment when the message time matches. Two texts at
    // different times are two payments (charged twice). An entry with no time (saved before times
    // were kept) or from mail folds into the first one, as before.
    const keepers = [...byRef.values()];
    const fold = (e: Expense, keep: Expense) => {
      drop.add(e.id);
      carry.set(keep.id, pick(carry.get(keep.id) ?? keep, e));
    };
    const timed = (e: Expense) => (e.source === 'gmail' || !e.at ? '' : e.at.slice(0, 19));
    for (const e of g) {
      if (txn(e.ref) || !timed(e)) continue;
      const twin = keepers.find((k) => timed(k) === timed(e));
      if (twin) fold(e, twin);
      else keepers.push(e);
    }
    for (const e of g) {
      if (txn(e.ref) || timed(e)) continue;
      if (keepers.length) fold(e, keepers[0]);
      else keepers.push(e);
    }
  }
  if (!drop.size) return list;
  return list.filter((e) => !drop.has(e.id) && !(e.id.endsWith('-fee') && drop.has(e.id.slice(0, -4)))).map((e) => carry.get(e.id) ?? e);
}

/** A real transaction number (older versions also kept short references like "1" or "ben"). */
const txn = (ref?: string) => !!ref && ref.length >= 5 && /\d/.test(ref);

/** The entry that stays, with your changes from its copy when it has none of its own. */
const pick = (keep: Expense, copy: Expense): Expense => {
  const kept = !keep.edited && copy.edited ? { ...keep, category: copy.category, note: copy.note ?? keep.note, name: copy.name, subId: copy.subId ?? keep.subId, edited: true } : keep;
  // A split made on the dropped copy stays.
  return kept.share === undefined && copy.share !== undefined ? { ...kept, share: copy.share } : kept;
};

/**
 * Debits → log entries. A payment's fee and E-levy become their own entry under Fees, so
 * the payment keeps its real price and the fees add up in one place.
 */
export function expensesFrom(txs: Transaction[], rules: Record<string, string>, rate?: number | ((code: string) => number | undefined), home = 'GHS'): Expense[] {
  // Home units per one unit of a currency: a number is Ghana's dollar rate; a function knows them all.
  const per = (code: string) => (code === home ? 1 : typeof rate === 'function' ? rate(code) : code === 'USD' ? rate : undefined);
  const out: Expense[] = [];
  for (const t of txs) {
    // Charges in another currency are converted at today's rate (approximate); without a rate they wait.
    const r = per(t.currency);
    if (!r) continue;
    const foreign = t.currency !== home;
    const usd = foreign && t.currency === 'USD' ? t.amount : undefined;
    const fx = foreign && t.currency !== 'USD' ? { amount: t.amount, currency: t.currency } : undefined;
    const amount = foreign ? Math.round(t.amount * r * 100) / 100 : t.amount;
    const id = idFor(t);
    out.push({
      id,
      date: t.date,
      ...(t.at ? { at: t.at } : {}),
      amount,
      ...(usd ? { usd } : {}),
      ...(fx ? { fx } : {}),
      category: categorise(t.merchant, rules),
      merchant: t.merchant,
      name: titleCase(t.merchant),
      source: t.source,
      origin: 'sms',
      ref: t.reference,
    });
    if (t.fee) out.push({ id: `${id}-fee`, date: t.date, ...(t.at ? { at: t.at } : {}), amount: t.fee, ...(t.levy ? { levy: t.levy } : {}), category: FEES, name: 'Fees & E-levy', source: t.source, origin: 'sms' });
  }
  return out;
}

/**
 * Receipts for charges the texts already logged: the same amount, within a day of an entry
 * from another source (a Netflix card debit arrives as a bank text and as an email). Those
 * aren't logged twice; what's left is new spending the texts never saw.
 */
export function notAlreadyLogged(txs: Transaction[], expenses: Expense[]): Transaction[] {
  const day = (iso: string) => Date.parse(iso.slice(0, 10) + 'T00:00:00Z');
  return txs.filter((t) => !expenses.some((e) => e.source !== t.source && costs(e, t.amount, t.currency) && Math.abs(day(e.date) - day(t.date)) <= 86_400_000));
}

/**
 * Whether an entry cost this much: in dollars or another currency, the amount it was charged in
 * (the entry's own amount is converted); otherwise the amount itself. A Stanbic card charge of
 * USD 8.46 is logged as about GHS 131, and its email says USD 8.46: the same charge.
 */
function costs(e: Expense, amount: number, currency?: string): boolean {
  const near = (x?: number) => x !== undefined && Math.abs(x - amount) < 0.01;
  if (currency === 'USD' && e.usd !== undefined) return near(e.usd);
  if (currency && e.fx) return e.fx.currency === currency && near(e.fx.amount);
  return near(e.amount) || (!currency && (near(e.usd) || near(e.fx?.amount)));
}

const DAY_MS = 86_400_000;
const squash = (name: string) => name.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Two names for one place: the same known vendor ("LP TOPUPLIVE C", "TOPUP LIVE"), or one name inside the other. */
export function sameShop(a: string, b: string): boolean {
  const va = vendorFor(a)?.slug;
  const vb = vendorFor(b)?.slug;
  if (va && vb) return va === vb;
  const x = squash(a);
  const y = squash(b);
  return x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x));
}

/**
 * Charges given back don't count. Each refund cancels one charge read from a text or email:
 * - the one whose transaction a bank's reversal names, when it names one;
 * - else the latest charge before it from the same place (a shop's refund email), of the same
 *   amount when it says how much;
 * - a bank's refund text, which may not name the place: the latest charge of that amount on that
 *   account, from the place it names when one fits.
 * Within two weeks of the charge (two months when the amount or transaction says which). Entries
 * you logged and fees stay. Safe to run again: each refund is used once.
 */
export function applyRefunds(list: Expense[], refunds: Refund[]): Expense[] {
  const used = new Set(list.flatMap((e) => [e.refunded, e.notRefunded]).filter(Boolean));
  let out = list;
  for (const r of [...refunds].sort((a, b) => a.at.localeCompare(b.at))) {
    if (used.has(r.key)) continue;
    const t = Date.parse(r.at);
    const window = (r.amount !== undefined || r.ref ? 60 : 14) * DAY_MS;
    const when = (e: Expense) => Date.parse(e.at ?? `${e.date}T00:00:00Z`);
    const open = out.filter((e) => !e.refunded && e.origin === 'sms' && !e.id.endsWith('-fee') && e.category !== CASH && when(e) <= t && t - when(e) <= window && (!r.source || e.source === r.source));
    const shop = (e: Expense) => !!r.merchant && !!e.merchant && sameShop(e.merchant, r.merchant);
    const fits = open.filter((e) => (r.amount === undefined || costs(e, r.amount, r.currency)) && (r.source ? true : shop(e)));
    const byRef = r.ref ? open.find((e) => e.ref === r.ref) : undefined;
    const latest = (l: Expense[]) => l.reduce<Expense | undefined>((best, e) => (!best || when(e) > when(best) ? e : best), undefined);
    const hit = byRef ?? latest(fits.filter(shop)) ?? (r.source ? latest(fits) : undefined);
    if (!hit) continue;
    used.add(r.key);
    out = out.map((e) => (e.id === hit.id ? { ...e, refunded: r.key, refundedAt: r.at } : e));
  }
  return out;
}

const TWICE_MS = 10 * 60_000;

/** Two charges for the same money: the same dollars, the same other currency, or the same home amount. */
function sameCharge(a: Expense, b: Expense): boolean {
  const near = (x?: number, y?: number) => x !== undefined && y !== undefined && Math.abs(x - y) < 0.01;
  if (a.usd !== undefined || b.usd !== undefined) return near(a.usd, b.usd);
  if (a.fx || b.fx) return !!a.fx && !!b.fx && a.fx.currency === b.fx.currency && near(a.fx.amount, b.fx.amount);
  return near(a.amount, b.amount);
}

/**
 * Charged twice: two payments of the same amount at the same place from the same account,
 * within ten minutes of each other, read from bank or wallet texts (two receipt emails can be one
 * order). Each maps to the other. Refunded charges, fees, cash and ones you said were meant
 * (`twiceOk`) are left out; two entries with one transaction reference are one payment, not two.
 */
export function chargedTwice(list: Expense[]): Map<string, Expense> {
  const when = (e: Expense) => Date.parse(e.at!);
  const open = list.filter((e) => e.origin === 'sms' && e.at && e.source !== 'gmail' && e.source !== 'cash' && !e.refunded && !e.twiceOk && !e.id.endsWith('-fee') && e.category !== FEES && e.category !== CASH).sort((a, b) => when(a) - when(b));
  const out = new Map<string, Expense>();
  for (let i = 0; i < open.length; i++) {
    const a = open[i];
    for (let j = i + 1; j < open.length && when(open[j]) - when(a) <= TWICE_MS; j++) {
      const b = open[j];
      if (out.has(b.id) || a.source !== b.source || (a.ref && a.ref === b.ref) || !sameCharge(a, b)) continue;
      if (!sameShop(a.merchant ?? a.name, b.merchant ?? b.name)) continue;
      if (!out.has(a.id)) out.set(a.id, b);
      out.set(b.id, a);
    }
  }
  return out;
}

/**
 * Charges of one place, amount and account made minutes apart (see chargedTwice), gathered:
 * each id maps to its whole group, oldest first. Two charges make a pair; three or more stay one group.
 */
export function chargeGroups(list: Expense[]): Map<string, Expense[]> {
  const pairs = chargedTwice(list);
  const byId = new Map(list.map((e) => [e.id, e]));
  const out = new Map<string, Expense[]>();
  for (const id of pairs.keys()) {
    if (out.has(id)) continue;
    // Walk the pairs from this charge to every charge linked to it.
    const seen = new Set<string>([id]);
    const todo = [id];
    while (todo.length) {
      const at = todo.pop()!;
      for (const [a, b] of pairs) {
        const next = a === at ? b.id : b.id === at ? a : undefined;
        if (next && !seen.has(next)) {
          seen.add(next);
          todo.push(next);
        }
      }
    }
    const group = [...seen].map((x) => byId.get(x)!).sort((a, b) => (a.at ?? '').localeCompare(b.at ?? ''));
    for (const x of seen) out.set(x, group);
  }
  return out;
}

/** "Twice in 4 min", "3 times in 8 min": the group's size and how far apart its first and last charge are. */
export function twiceLabel(group: Expense[]): string {
  const min = Math.max(1, Math.round((Date.parse(group.at(-1)!.at!) - Date.parse(group[0].at!)) / 60_000));
  return `${group.length === 2 ? 'Twice' : `${group.length} times`} in ${min} min`;
}

/**
 * Whether a payment fits what you typed in the log's search: every word must match. A number
 * matches the amount (in cedis, dollars or the charge's own currency): "8.46" exactly, "120" any
 * amount from 120 to 120.99. Words match the name, the place, your note, and `labels` (its
 * category and account).
 */
export function matchesSearch(e: Expense, query: string, labels: string[] = []): boolean {
  const words = query
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}.,'&-]/gu, ''))
    .filter(Boolean);
  if (!words.length) return false;
  const text = [e.name, e.merchant, e.note, ...labels].filter(Boolean).join(' ').toLowerCase();
  const amounts = [e.amount, e.usd, e.fx?.amount].filter((x): x is number => x !== undefined);
  return words.every((w) => {
    if (/^\d+([.,]\d{1,2})?$/.test(w)) {
      const n = Number(w.replace(',', '.'));
      const whole = !/[.,]/.test(w);
      if (amounts.some((x) => Math.abs(x - n) < 0.005 || (whole && Math.trunc(x) === n))) return true;
    }
    return text.includes(w);
  });
}

/** Bank "push" services move money between your own bank account and wallet. */
export const isOwnService = (merchant: string) => /PUSH\b/.test(merchant);

const PAIR_MS = 30 * 60_000;

/**
 * Money moved between your own accounts isn't spending: a payment out of one of your accounts
 * is yours if the same amount lands in another of them within half an hour. Each arrival pairs
 * with one payment. Returns the paired payments' ids.
 */
export function ownTransfers(outs: { id: string; amount: number; source: string; at: string }[], ins: { amount: number; source: string; at: string }[]): Set<string> {
  const own = new Set<string>();
  for (const c of ins) {
    const t = Date.parse(c.at);
    const match = outs.find((o) => !own.has(o.id) && o.source !== c.source && Math.abs(o.amount - c.amount) < 0.01 && Math.abs(Date.parse(o.at) - t) <= PAIR_MS);
    if (match) own.add(match.id);
  }
  return own;
}

/**
 * New entries into the log. What's already there wins (your edits stay); entries you removed
 * stay removed. Newest first.
 */
export function mergeExpenses(current: Expense[], incoming: Expense[], removed: string[]): Expense[] {
  const have = new Set(current.map((e) => e.id));
  const gone = new Set(removed);
  // A payment you removed before ids carried the message time stays removed.
  const fresh = incoming.filter((e) => !have.has(e.id) && !gone.has(e.id) && !gone.has(legacyId(e.id)));
  // Newest first: by day, then by the time of day where it's known (a dated-only entry sorts after the timed ones that day).
  return dedupe([...current, ...fresh]).sort((a, b) => b.date.localeCompare(a.date) || (b.at ?? '').localeCompare(a.at ?? '') || a.id.localeCompare(b.id));
}

/**
 * Entries from texts the parser no longer counts (money coming in, once read as spending) go,
 * but only within the days `from` the read covers, and never ones you changed by hand. A read
 * of the texts only touches entries from texts; a read of the mail (`mail`) only Gmail's.
 */
export function dropUnread(current: Expense[], incoming: { id: string }[], from: string, mail = false): Expense[] {
  const read = new Set(incoming.flatMap((e) => [e.id, legacyId(e.id)]));
  return current.filter((e) => e.origin !== 'sms' || (e.source === 'gmail') !== mail || e.edited || e.date < from || read.has(e.id));
}

/**
 * "Always file X here": every entry from that merchant moves, except ones you set by hand
 * to something else.
 */
export function applyRule(list: Expense[], merchant: string, category: string): Expense[] {
  return list.map((e) => (e.merchant === merchant && (!e.edited || e.category === TO_SORT) ? { ...e, category } : e));
}

/**
 * Cash is counted when it leaves your account (a withdrawal, under Cash). When you log what you
 * spent it on, that amount comes off the month's withdrawals, so the money isn't counted twice:
 * it just moves from Cash to where it went. Withdrawals used up entirely drop out.
 */
export function settleCash(list: Expense[]): Expense[] {
  const logged = new Map<string, number>();
  for (const e of list) if (e.origin === 'manual' && e.source === 'cash') logged.set(monthOf(e.date), (logged.get(monthOf(e.date)) ?? 0) + e.amount);
  if (!logged.size) return list;
  // Oldest withdrawal first, so the cash spent comes out of the money taken out earliest.
  const left = new Map(logged);
  const reduced = new Map<string, number>();
  for (const e of [...list].reverse()) {
    if (e.category !== CASH || e.origin !== 'sms') continue;
    const m = monthOf(e.date);
    const take = Math.min(e.amount, left.get(m) ?? 0);
    if (!take) continue;
    left.set(m, (left.get(m) ?? 0) - take);
    reduced.set(e.id, Math.round((e.amount - take) * 100) / 100);
  }
  return list.flatMap((e) => (reduced.has(e.id) ? (reduced.get(e.id)! > 0 ? [{ ...e, amount: reduced.get(e.id)!, ...(e.share !== undefined ? { share: reduced.get(e.id)! } : {}) }] : []) : [e]));
}

export const monthOf = (iso: string) => iso.slice(0, 7);
export const inMonth = (list: Expense[], month: string) => list.filter((e) => monthOf(e.date) === month);
/** What a payment cost you: your share when it was split, else the amount. */
export const myAmount = (e: Expense) => e.share ?? e.amount;
export const total = (list: Expense[]) => Math.round(list.reduce((n, e) => n + myAmount(e), 0) * 100) / 100;

/**
 * The log as it counts: refunded charges left out, a split payment as your share (its `amount` becomes the share,
 * so every total, day, category and Safe to spend reads it), and logged cash taken off its withdrawals.
 */
export const counted = (list: Expense[]) => settleCash(list.filter((e) => !e.refunded).map((e) => (e.share === undefined ? e : { ...e, amount: e.share, charged: e.amount })));

/** A month's spend by category, biggest first. */
export function byCategory(list: Expense[]): { category: string; amount: number; count: number }[] {
  const acc = new Map<string, { amount: number; count: number }>();
  for (const e of list) {
    const a = acc.get(e.category) ?? { amount: 0, count: 0 };
    acc.set(e.category, { amount: a.amount + myAmount(e), count: a.count + 1 });
  }
  return [...acc].map(([category, v]) => ({ category, ...v })).sort((a, b) => b.amount - a.amount);
}

/** Where a category's money went, by merchant (or name for hand-logged entries), biggest first. */
export function byPlace(list: Expense[]): { name: string; amount: number; count: number; cash: boolean }[] {
  const acc = new Map<string, { amount: number; count: number; cash: boolean }>();
  for (const e of list) {
    const a = acc.get(e.name) ?? { amount: 0, count: 0, cash: true };
    acc.set(e.name, { amount: a.amount + myAmount(e), count: a.count + 1, cash: a.cash && e.source === 'cash' });
  }
  return [...acc].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.amount - a.amount);
}

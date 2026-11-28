import { codeFor, MARK_SOURCE, readNumber } from './currency.ts';
import type { Email } from './email-parser';
import { parseSms } from './sms-parser.ts';
import type { Transaction } from './types';

// Bank alert emails: the note a bank sends for every debit. On an iPhone, where texts can't be
// read, these are the payment feed. They come in two shapes, read by their wording, not by bank:
// - labelled: "Amount : GHS 101", "Transaction Type: Debit", "Description : POS PURCHASE @ SHOP",
//   as "Label : value" lines or as table cells (GTBank's GeNS, Zenith, Access, Chase);
// - prose: "Your Account XX1234 has been debited with GHS 8.58", "A reserved purchase of GHS 56.30
//   … via POS MELCOM", "R523.40 paid from Cheq a/c..1234 @ Checkers", "You spent £4.50 at Pret".
// Banks whose texts the SMS parser already knows are read by its rules first; the rest by the
// general prose rules below. Money coming in, balances, codes, statements and adverts stay out.

/** The subjects banks give these alerts. */
const ALERT_SUBJECT = /(transaction (notification|alert)|debit (alert|notification|transaction)|account (activity|alert)|e-?alert|gens)/i;
/** The alert is for money going out. */
const DEBIT = /(\bdebit transaction\b|a debit\b|debit alert|has been debited|was debited|\bdebited\b|\btype\s*:\s*(debit|dr)\b)/i;
// "a credit card" is not money in.
const CREDIT = /(\bcredit transaction\b|a credit\b(?! card)|credit alert|has been credited|was credited|\btype\s*:\s*(credit|cr)\b)/i;

/**
 * Banks by their mail domain, and the sender name their texts come from where the SMS parser
 * knows their wording (empty: read by the general rules). Any other sender that calls itself a
 * bank or an alerts service is read too, but only when the alert names your account or card.
 */
const BANKS: [RegExp, string][] = [
  // Ghana.
  [/(^|\.)stanbic(bank)?\.com(\.gh)?$/, 'Stanbic'],
  [/(^|\.)ecobank\.com$/, 'Ecobank'],
  [/(^|\.)gtbank\.com(\.gh)?$/, 'GTBank'],
  [/(^|\.)absa\.(africa|com\.gh)$/, 'Absa'],
  [/(^|\.)calbank\.(net|com\.gh)$/, 'CalBank'],
  [/(^|\.)fidelitybank\.com\.gh$/, 'Fidelity'],
  [/(^|\.)gcb(bank)?\.com\.gh$/, 'GCB'],
  [/(^|\.)sc\.com$/, 'StanChart'],
  [/(^|\.)(cbg|republicghana|prudentialbank|fnbghana|accessbank|zenithbank)\.com\.gh$/, ''],
  // Nigeria.
  [/(^|\.)zenithbank\.com$/, 'Zenith'],
  [/(^|\.)accessbankplc\.com$/, 'Access'],
  [/(^|\.)firstbanknigeria\.com$/, 'FirstBank'],
  [/(^|\.)ubagroup\.com$/, 'UBA'],
  [/(^|\.)unionbankng\.com$/, 'Union Bank'],
  [/(^|\.)(fidelitybank\.ng|sterling\.ng|wemabank\.com|fcmb\.com|kuda\.com|opayweb\.com|moniepoint\.com|palmpay\.com|stanbicibtc\.com)$/, ''],
  // Kenya, East Africa.
  [/(^|\.)(equitybank\.co\.ke|equitygroupholdings\.com|kcbgroup\.com|co-opbank\.co\.ke|ncbagroup\.com|absabank\.co\.ke|crdbbank\.co\.tz|nmbbank\.co\.tz|bk\.rw)$/, ''],
  // South Africa.
  [/(^|\.)(fnb\.co\.za|standardbank\.co\.za|absa\.co\.za|capitecbank\.co\.za|nedbank\.co\.za|discovery\.co\.za|tymebank\.co\.za|investec\.com)$/, ''],
  // India.
  [/(^|\.)hdfcbank\.(net|com)$/, 'HDFCBK'],
  [/(^|\.)icicibank\.com$/, 'ICICIB'],
  [/(^|\.)sbicard\.com$/, 'SBICRD'],
  [/(^|\.)(sbi\.co\.in|onlinesbi\.(com|sbi))$/, 'SBIINB'],
  [/(^|\.)axisbank\.com$/, 'AXISBK'],
  [/(^|\.)kotak\.com$/, 'KOTAKB'],
  [/(^|\.)bankofbaroda\.(com|co\.in)$/, 'BOBTXN'],
  [/(^|\.)pnb\.co\.in$/, 'PNBSMS'],
  [/(^|\.)canarabank\.(com|in)$/, 'CANBNK'],
  [/(^|\.)idfcfirstbank\.com$/, 'IDFCFB'],
  [/(^|\.)yesbank\.in$/, 'YESBNK'],
  [/(^|\.)indusind\.com$/, 'INDUSB'],
  // UK, US, Europe.
  [/(^|\.)(chase\.com|barclays\.(co\.uk|com)|barclaycard\.co\.uk|monzo\.com|revolut\.com|hsbc\.(co\.uk|com)|lloydsbank\.(co\.uk|com)|natwest\.com|santander\.(co\.uk|com)|halifax\.co\.uk|nationwide\.co\.uk|starlingbank\.com|wellsfargo\.com|bankofamerica\.com|bofa\.com|citi\.com|citibank\.com|capitalone\.com|americanexpress\.com|aexp\.com|discover\.com|usbank\.com|n26\.com|wise\.com|ing\.(com|de|nl)|bunq\.com)$/, ''],
];

/** "Bank", "alerts", "notification", "e-statement", "transaction" in the sender's name or address. */
const BANKISH = /(bank|\balerts?\b|ealerts?|e-alerts?|notifications?\b|\be-statements?\b|\bestatements?\b|transactions?\b)/i;

const domainOf = (from: string) => (from.match(/@([\w.-]+)/)?.[1] ?? '').toLowerCase();

/** A bank we know by its domain: its texts' sender name ('' when the general rules read it), or undefined. */
export const bankFor = (from: string) => BANKS.find(([re]) => re.test(domainOf(from)))?.[1];
/** A bank we know, or a sender that calls itself a bank or an alerts service. */
export const isBankSender = (from: string) => bankFor(from) !== undefined || BANKISH.test(from.replace(/@/g, ' '));

/** Not an alert for a payment: codes, sign-ins, statements, adverts, surveys. */
const NOT_ALERT = /(\botp\b|one[- ]time (pass|code|pin)|verification|password|\bpin\b|log ?in|sign[- ]?in|security|new device|statement|newsletter|\boffers?\b|promo|cashback|\bwin\b|\bloan\b|survey|\bkyc\b|update your|welcome)/i;
const CODE = /(\botp\b|verification code|one[- ]time (pass|code|pin)|\bcode is\b)/i;
const PROMO = /(cashback|\bwin\b|apply now|% off|\bpromo|\boffers?\b|stand a chance|enjoy|discount|reward)/i;

// A written figure in either style: "1,234.56", "1.234,56", Indian "1,50,000.00", "5 200".
const NUM = '\\d{1,3}(?:,\\d{2})+,\\d{3}(?:\\.\\d{1,2})?|\\d{1,3}(?:[,.\\u00a0\\u202f ]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?';
// Marks before the figure also include what banks write that messages elsewhere don't: "R523.40" (rand), "Rs.85", "N5,000" (naira).
const PRE = `${MARK_SOURCE}|Rs\\.?|R(?=\\s?\\d)|N(?=\\d)`;
const MONEY_SOURCE = `(?<![A-Za-z])(${PRE})\\s?(${NUM})(?!\\d)|(?<![\\d,.])(${NUM})\\s?(${MARK_SOURCE})(?![A-Za-z])(?!\\s?\\d)`;
const MONEY = new RegExp(MONEY_SOURCE, 'i');
const MONEY_ALL = new RegExp(MONEY_SOURCE, 'gi');
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** A currency mark as a code: "R" is rand, "Ksh." is shillings; the rest as currency.ts reads them. */
const markCode = (mark: string) => (/^R$/i.test(mark.trim()) ? 'ZAR' : codeFor(mark.replace(/(?<!Rs)\.$/i, '')));

export const looksLikeBankAlert = (subject: string) => ALERT_SUBJECT.test(subject);

const LABEL = /^[A-Za-z][A-Za-z .()/&#-]{0,40}:?$/;

/**
 * "Label : value" pairs, keyed by the label in lower case: from "Label : value" lines, and from
 * table rows ("Amount\tGHS 101", "Txn: Debit | Amt:NGN 500.00 | Des:Web Pur @ SHOP").
 */
function fields(body: string) {
  const out = new Map<string, string>();
  const put = (k: string, v: string) => {
    const key = k.toLowerCase().replace(/[\s:.]+$/, '').replace(/\s+/g, ' ').trim();
    const value = v.replace(/^[\s:]+/, '').trim();
    if (key && value && !out.has(key)) out.set(key, value);
  };
  for (const line of body.split(/\r?\n/)) {
    const cells = line.split(/\t|\s+\|\s*|\s*\|\s+/).map((c) => c.trim()).filter((c) => c && c !== ':' && !/^-+$/.test(c));
    for (let i = 0; i < cells.length; i++) {
      const m = cells[i].match(/^([A-Za-z][A-Za-z .()/&#-]{0,40}?)\s*:\s*(.+)$/);
      if (m) put(m[1], m[2]);
      else if (LABEL.test(cells[i]) && i + 1 < cells.length) {
        put(cells[i], cells[i + 1]);
        i++;
      }
    }
  }
  return out;
}

const first = (f: Map<string, string>, labels: string[]) => {
  for (const l of labels) {
    const v = f.get(l);
    if (v) return v;
  }
  return undefined;
};

function isoDate(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const iso = raw.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const text = raw.match(/\b(\d{1,2})[-\s]([A-Za-z]{3})[A-Za-z]*[-\s,]+(\d{2,4})\b/);
  const pad = (n: number) => String(n).padStart(2, '0');
  const year = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));
  if (text) {
    const mo = MONTHS.indexOf(text[2].toUpperCase());
    if (mo >= 0) return `${year(text[3])}-${pad(mo + 1)}-${pad(Number(text[1]))}`;
  }
  const num = raw.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/);
  if (num) return `${year(num[3])}-${pad(Number(num[2]))}-${pad(Number(num[1]))}`;
  return undefined;
}

/**
 * Who the money went to, from the alert's description. Banks pad it with channel words and
 * references ("POS PURCHASE @ SHOPRITE/REF:…", "Web Pur @ -BET9JA/1129…", "NIP TRF TO JOHN DOE",
 * "UPI-5680…-SHOP"): money sent to a mobile-money wallet is named as such, anything else keeps
 * the words that name the payee.
 */
export function payeeOf(description: string): string | undefined {
  const d = description.trim();
  if (!d) return undefined;
  if (/\b(credit wallet|wallet (top ?up|load)|momo|mobile money)\b/i.test(d)) return 'MOBILE MONEY TRANSFER';
  const name = d
    .replace(/^(?:UPI|IMPS|NEFT|ACH)[-/:]\d+[-/:]/i, '')
    .split(/\bREF\b|[/|]/i)
    .map((part) => part.trim())
    .filter((part) => !/^(pos|web|online|card|ecom|nip|nibss|mb|ussd)$/i.test(part))[0]
    ?.replace(/^(?:(?:pos|web|online|card|ecom|nip|nibss|mb|ussd)\s*[-:]?\s*)*(?:purchase|pur|pymt|payment|trf|transfer)?\s*(?:@|at|to|-)?\s*-?\s*/i, '')
    .replace(/[-:]?\s*\+?\d{6,}.*$/, '')
    .replace(/(\s+\d+)+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  return name && name.length >= 2 && /[A-Z]/.test(name) ? name : undefined;
}

/** The money in a field ("GHS 101", "5,000.00 DR" with the currency in its own field or in the label). */
function moneyIn(value: string, currencyHint: string | undefined) {
  const m = value.match(MONEY);
  if (m) {
    const currency = markCode(m[1] ?? m[4]);
    return currency ? { value: readNumber(m[2] ?? m[3]), currency } : undefined;
  }
  const bare = value.match(new RegExp(`^\\s*(${NUM})\\b`));
  const currency = currencyHint ? markCode(currencyHint) : null;
  return bare && currency ? { value: readNumber(bare[1]), currency } : undefined;
}

const AMOUNT_KEY = /^(transaction |txn |trans |debit |total )?(amount|amt)( debited| \([a-z]{3}\))?$/;
const PAYEE_KEYS = ['description', 'narration', 'merchant', 'merchant name', 'payee', 'beneficiary', 'details', 'transaction details', 'remarks', 'des', 'desc', 'info', 'particulars'];

/**
 * One labelled bank alert email as a debit, or null: not an alert, money coming in, or no amount.
 * `fromBank`: the sender is a bank, so the subject needn't say "alert".
 */
export function parseBankAlert(e: Email, fromBank = false): Transaction | null {
  if (!fromBank && !looksLikeBankAlert(e.subject)) return null;
  const f = fields(e.body);
  const text = `${e.subject}\n${e.body}`;
  const type = first(f, ['transaction type', 'txn type', 'txn', 'type', 'debit/credit', 'dr/cr', 'cr/dr']);
  if (type && /\b(credit|cr)\b/i.test(type) && !/\b(debit|dr)\b/i.test(type)) return null;
  const typedDebit = !!type && /\b(debit|dr|purchase|payment|withdrawal)\b/i.test(type);
  const payeeField = first(f, PAYEE_KEYS);
  const merchantField = first(f, ['merchant', 'merchant name', 'payee']);
  if (!typedDebit && CREDIT.test(text) && !/debit transaction occurred/i.test(text)) return null;
  if (!typedDebit && !DEBIT.test(text) && !merchantField) return null;
  // Only the labelled amount: the first figure in the email could be the balance.
  const key = [...f.keys()].find((k) => AMOUNT_KEY.test(k));
  if (!key) return null;
  const money = moneyIn(f.get(key)!, key.match(/\(([a-z]{3})\)/)?.[1] ?? first(f, ['currency', 'ccy', 'curr']));
  if (!money || !(money.value > 0) || !money.currency) return null;
  const date = isoDate(first(f, ['value date', 'transaction date', 'date', 'posting date', 'txn date', 'date & time', 'date and time'])) ?? e.receivedAt.slice(0, 10);
  const reference = first(f, ['document number', 'reference', 'reference number', 'reference no', 'transaction reference', 'ref', 'ref no'])?.replace(/\s/g, '');
  return {
    amount: money.value,
    currency: money.currency,
    merchant: (payeeField ? payeeOf(payeeField) : undefined) ?? 'BANK PAYMENT',
    date,
    at: e.receivedAt,
    source: 'gmail',
    ...(reference ? { reference } : {}),
  };
}

/** The alert's own words: from the first line with money, until the sign-off or footer. */
function alertText(body: string) {
  const lines = body.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const at = lines.findIndex((l) => MONEY.test(l));
  if (at < 0) return '';
  let text = lines[at];
  for (let i = at + 1; i < lines.length && text.length < 320 && !/^(please|regards|kind regards|for any|if you|thank|dear|disclaimer|this (e-?mail|message)|to (stop|unsubscribe|manage))\b/i.test(lines[i]); i++) text += ` ${lines[i]}`;
  return text;
}

// Money going out, and money coming in, in an alert's own sentence.
const OUT = /(debited|\bdebit\b|withdrawal|withdrawn|\bspent\b|\bpaid\b|purchase|payment of|transaction (of|with|at)|made a .{0,24}transaction|used (at|for)|charged|\bdr\b)/i;
const IN = /(credited|received|deposit|refund|revers|incoming|\bcr\b)/i;
// An account or card named the way alerts mask it: "Account XX1234", "a/c..1234", "card ending 1234", "(...1234)".
const ACCOUNT = /((a\/c|acct?|account|card)\b[^.\n]{0,30}?(x{2,}|\*{2,}|\.{2,}|ending( in| with)?|no\.?|number)\s*[:\-]?\s*\d{2,}|\b(x{2,}|\*{2,})\d{3,}\b|\.\.\d{3,}|\(\.\.\.\d{3,}\))/i;
const BALANCE_BEFORE = /(bal|balance|avail|available|avl|limit|ledger)\b[^0-9]{0,12}$/i;

// Who was paid, as alerts write it.
const PAYEES: RegExp[] = [
  /\bvia\s+POS\s+(.+?)\s+on\s+\d/i, // "via POS MELCOM MINI on 20/10/26"
  /\btransaction with\s+([A-Za-z0-9][^\n]{1,40}?)(?=\s+on\s|[.,;]\s|[.,;]?$)/i, // Chase: "a $25.00 transaction with AMAZON MKTPL on …"
  /(?:\bat|@)\s*\.*(?!\d{1,2}:\d{2})([A-Za-z0-9][^\n]{1,40}?)(?=\s+(?:on|from|using|with|for|ref|via|avail|available|avl|bal)\b|\s+\d{1,2}[/\-.]|[.,;|]\s|[.,;|]?$)/i, // "at NAIVAS WESTLANDS on …", "@ Checkers. Avail"
  /\b(?:payment|paid|transfer(?:red)?|sent|trf)\b[^\n]{0,40}?\bto\s+(?:VPA\s+)?([A-Za-z0-9][^\n]{1,40}?)(?=\s+(?:on|from|ref|via|using|with|avail|was|has|is)\b|\s*\(|\s+\d{1,2}[/\-.]|[.,;|]\s|[.,;|]?$)/i, // "payment of £45.00 to THAMES WATER was made"
];

/** An alert in prose, read by the general rules, or null. `strict`: the sender only looks like a bank, so the alert must name your account or card. */
function proseAlert(text: string, e: Email, strict: boolean): Transaction | null {
  const out = text.search(OUT);
  const inn = text.search(IN);
  if (out < 0 || (inn >= 0 && inn < out)) return null;
  if (strict && !ACCOUNT.test(text)) return null;
  let money: { value: number; currency: string; end: number } | undefined;
  for (const m of text.matchAll(MONEY_ALL)) {
    if (BALANCE_BEFORE.test(text.slice(0, m.index))) continue;
    const currency = markCode(m[1] ?? m[4]);
    if (currency) money = { value: readNumber(m[2] ?? m[3]), currency, end: (m.index ?? 0) + m[0].length };
    break;
  }
  if (!money || !(money.value > 0)) return null;
  // What follows a balance or a helpline isn't the payee.
  const stop = text.slice(money.end).search(/\b(not you|if you did not|call|contact|helpline|avail(able)?\b|avl)\b/i);
  const scope = stop >= 0 ? text.slice(0, money.end + stop) : text;
  let payee: string | undefined;
  for (const re of PAYEES) {
    payee = scope.match(re)?.[1]?.trim();
    if (payee) break;
  }
  if (!payee) {
    const f = fields(e.body);
    const narration = first(f, PAYEE_KEYS);
    payee = narration ? payeeOf(narration) : undefined;
  }
  const name = payee ? payeeOf(payee) ?? payee.toUpperCase() : /withdraw/i.test(scope) ? 'CASH WITHDRAWAL' : /\b(fee|charge|levy|commission)\b/i.test(scope) ? 'BANK FEE' : undefined;
  // A bare debit with no payee stays unguessed, as in the texts: it may be a move between your own accounts.
  if (!name) return null;
  return { amount: money.value, currency: money.currency, merchant: name, date: e.receivedAt.slice(0, 10), at: e.receivedAt, source: 'gmail' };
}

/**
 * A bank alert email as a debit, or null. Labelled alerts by their labels; prose alerts by the
 * SMS parser's rules for banks whose texts it knows (`sms`, the sender name), else by the general
 * rules (`strict` for senders that only look like a bank). Kept as Gmail's, so a payment the
 * bank's text already logged counts once (see notAlreadyLogged).
 */
export function readBankAlert(e: Email, sms?: string, strict = false): Transaction | null {
  if (NOT_ALERT.test(e.subject)) return null;
  const labelled = parseBankAlert(e, true);
  if (labelled) return labelled;
  const text = alertText(e.body);
  if (!text || CODE.test(text) || PROMO.test(text)) return null;
  if (sms) {
    const t = parseSms(sms, text, e.receivedAt);
    if (t) return { ...t, source: 'gmail' };
  }
  return proseAlert(text, e, strict);
}

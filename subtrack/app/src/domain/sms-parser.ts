import { codeFor } from './currency.ts';
import type { PaymentSource, Transaction } from './types';

// Sender IDs as they appear on Ghanaian phones. Anything else is ignored, so
// personal messages are never parsed.
const SENDERS: [RegExp, PaymentSource][] = [
  [/^(mobilemoney|mtn ?momo|momo)$/i, 'mtnmomo'],
  // MoMo's direct debits (savings plans, insurance) come from their own sender.
  [/^directdebit$/i, 'mtnmomo'],
  [/^(t[- ]?cash|telecel ?cash|telecel)$/i, 'telecelcash'],
  [/^(at ?money|airteltigo|at)$/i, 'atmoney'],
  [/^ecobank/i, 'ecobank'],
  [/^gcb/i, 'gcb'],
  [/^stanbic/i, 'stanbic'],
  [/^absa/i, 'absa'],
  [/^fidelity/i, 'fidelity'],
  [/^cal ?bank/i, 'calbank'],
  [/^stan ?chart/i, 'stanchart'],
];

// Only debits count. Credits, cash-ins and one-time codes are skipped. Cash-outs are skipped
// too: taking cash out moves money, it isn't spending (the cash is logged when it's spent).
const DEBIT = /(payment (made|of|for)|debited|you have paid|purchase|paid .* to|you have sent|sent to|transfer(red)? to)/i;
const SKIP = /(otp|verification code|one[- ]time|received|credited|cash ?in|deposit|refund)/i;
const CASH_OUT = /(cash ?out|withdrawal|withdrawn)/i;
/**
 * Money coming in, wherever the message says so: it's never spending, even when it also uses
 * an outgoing word ("GHS 200 has been transferred to your account", a credit alert whose
 * description reads "PAYMENT FOR …"). Money given back (a reversal) isn't spending either.
 */
const CREDIT = /(^\W*(credit|cr)\b|credit alert|\bcr alert|has been credited|credited (to|with|into)|(to|into) your (account|acct|a\/c|wallet|momo)|(transferred|sent) to you\b|you have received|received (from|a transfer|payment)|\b(cr|credit)\s*[:-]?\s*(ghs|gh₵|ghc|amt)|revers(al|ed))/i;
// Network promos talk about payments too ("make payment of GHs5 or more to any Merchant number").
const PROMO = /(dial \*|t&c|t's ?& ?c|\bfree\b|discount|stand a chance|reward|offer|visit any|only gh)/i;
// What the payment cost on top (MoMo shows its fee and the E-levy or tax in the same message).
const FEE = /\bfee (?:charged|was)?:?\s*(?:GHS|GH₵|GHC)\s?([\d,]+(?:\.\d{1,2})?)/i;
const ELEVY = /\b(?:e-?levy|tax)(?: charged| was)?:?\s*(?:GHS|GH₵|GHC)?\s?([\d,]+(?:\.\d{1,2})?)/i;

const AMOUNT = /(GHS|GH₵|GHC|USD|\$)\s?([\d,]+(?:\.\d{1,2})?)/i;
// Where the name ends differs by wording: "to X .Current Balance", "to X: GHS", "to X has been
// completed", "to X at 2026-…", "to X for Payswitch instore service", "to X Balance: …".
// Never a clock time: "on 2026-11-09 at 09:21:07" named the payee "09" when Telecel gave no "to …".
const MERCHANT = /\b(?:to|at)\s+(?!\d{1,2}:\d{2})([A-Z0-9][A-Z0-9 .*&'\/-]{1,40}?)(?=\s*(?:\.\s|,|:|\s+\.|\s+on\s|\s+ref|\s+current|\s+trans|\s+avail|\s+balance|\s+has been|\s+completed|\s+at\s+\d|\s+for\s|\.$|$))/i;
// Stanbic card: "A reserved purchase of GHS 56.30, AccNr: XX1234 has been completed via POS MELCOM MINI on 20/10/26".
const CARD_POS = /purchase of (GHS|GH₵|USD) ?([\d,]+(?:\.\d{1,2})?),.*?via\s+POS\s+(.+?)\s+on \d/i;
// Bank charges: "Your Acc XX1234 has been debited with GHS 1.00 on … Ref : FEE: INSTANT PA".
const BANK_FEE = /debited with (GHS|GH₵) ?([\d,]+(?:\.\d{1,2})?).*?ref\s*:\s*fee\b/is;
// MoMo direct debit: "Business Name: Petra Securities Achieve / Amount Debited: GHS 100.00".
const DIRECT = /business name:\s*(.+?)\s*amount debited:\s*(GHS|GH₵)\s?([\d,]+(?:\.\d{1,2})?)/is;
// GhIPSS QR: "your GHIPSS QR code payment of GHS 450.00 for HISENSE DANSOMAN 12 was successful".
const QR = /QR code payment of (GHS|GH₵) ?([\d,]+(?:\.\d{1,2})?) for (.+?)\s+was successful/i;
// With no payee, what it was for: Telecel's "You have paid GHS26.00 for airtime on …".
const FOR = /\bfor\s+(?!GHS|GH₵|GHC|USD)([A-Z][A-Z0-9 .&'\/-]{1,40}?)(?=\s+on\s|\s+at\s|\s*[.,]|$)/i;
const WALLET_NAME: Partial<Record<PaymentSource, string>> = { telecelcash: 'TELECEL CASH', mtnmomo: 'MTN MOMO', atmoney: 'AT MONEY' };
const DATE_ISO = /\b(20\d{2})-(\d{2})-(\d{2})\b/;
const DATE_DMY_TEXT = /\b(\d{1,2})[-\s]([A-Z]{3})[-\s](\d{2,4})\b/i;
const DATE_DMY_NUM = /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/;
// The transaction id first: MoMo's "Reference:" is whatever the sender typed ("ben"), not unique.
const TXN = /transaction id(?: is)?[:\s]*([A-Z0-9]+)/i;
const REF = /(?:trans(?:action)? ref|ref(?:erence)?)[:\s]*([A-Z0-9]+)/i;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// Billing descriptors → the brand people recognise.
const ALIASES: [RegExp, string][] = [
  [/netflix/i, 'NETFLIX'],
  [/spotify/i, 'SPOTIFY'],
  [/multichoice|dstv/i, 'DSTV'],
  [/apple\.com|itunes/i, 'APPLE'],
  [/youtube|google \*youtube/i, 'YOUTUBE'],
  [/openai|chatgpt/i, 'CHATGPT'],
  [/boomplay/i, 'BOOMPLAY'],
  [/canva/i, 'CANVA'],
  [/amazon|prime ?video/i, 'PRIMEVIDEO'],
  [/audiomack/i, 'AUDIOMACK'],
  [/google ?one|google storage/i, 'GOOGLEONE'],
];

// Receipts from payment processors: not a payment themselves (the MoMo debit is), but they
// name the shop MoMo only calls "OVA" or "TekPay".
const RECEIPT_SENDERS = [/^payswitch$/i];
const RECEIPT = /payment of (?:GHS|GH₵) ?([\d,]+(?:\.\d{1,2})?) to (.+?) \(\d+\) on (\d{4})-(\d{2})-(\d{2})/i;

/** The sender patterns as regex sources, so the native inbox reader filters with exactly the same list. */
export const senderPatterns = [...SENDERS.map(([re]) => re.source), ...RECEIPT_SENDERS.map((re) => re.source)];

export type ShopReceipt = { amount: number; date: string; shop: string };
/**
 * A processor's receipt: "Your payment of GHS85.00 to Melcom - Melcom Mini Dansoman (12345) on
 * 2026-10-20 …". The shop is the longest part of the name, without a leading till code.
 */
export function shopReceipt(sender: string, body: string): ShopReceipt | null {
  if (!RECEIPT_SENDERS.some((re) => re.test(sender.trim()))) return null;
  const m = body.match(RECEIPT);
  if (!m) return null;
  const shop = m[2]
    .split(' - ')
    .sort((a, b) => b.length - a.length)[0]
    .replace(/^[A-Z]\d+\s+/, '');
  return { amount: Number(m[1].replace(/,/g, '')), date: `${m[3]}-${m[4]}-${m[5]}`, shop: normaliseMerchant(shop) };
}

export function sourceForSender(sender: string): PaymentSource | null {
  const s = sender.trim();
  return SENDERS.find(([re]) => re.test(s))?.[1] ?? null;
}

export function normaliseMerchant(raw: string): string {
  // Telecel names a transfer "0241234567 - JOHN MENSAH": the person, not their number.
  raw = raw.replace(/^\+?\d{9,13}\s*-\s*(?=[A-Z])/i, '');
  const alias = ALIASES.find(([re]) => re.test(raw));
  if (alias) return alias[1];
  return raw
    .toUpperCase()
    .replace(/\.(COM|CO|NET|IO)\b.*$/, '')
    .replace(/\*.*$/, '')
    .replace(/\b(GHANA|GH|LTD|LIMITED|PLC)\b/g, '')
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toIso(y: number, m: number, d: number) {
  const year = y < 100 ? 2000 + y : y;
  return `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parseDate(body: string, receivedAt: string): string {
  const iso = body.match(DATE_ISO);
  if (iso) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const t = body.match(DATE_DMY_TEXT);
  if (t) {
    const m = MONTHS.indexOf(t[2].toUpperCase());
    if (m >= 0) return toIso(Number(t[3]), m + 1, Number(t[1]));
  }
  const n = body.match(DATE_DMY_NUM);
  if (n) return toIso(Number(n[3]), Number(n[2]), Number(n[1]));
  return receivedAt.slice(0, 10);
}

const num = (m: RegExpMatchArray | null) => (m ? Number(m[1].replace(/,/g, '')) : 0);
/** The fee and E-levy a payment carried, as one figure (absent when there were none), and the E-levy part of it. */
function feeOf(body: string) {
  const levy = num(body.match(ELEVY));
  const fee = Math.round((num(body.match(FEE)) + levy) * 100) / 100;
  return fee > 0 ? { fee, ...(levy > 0 ? { levy } : {}) } : {};
}

// What's left in the account after the message: "Current Balance: GHS 1,590.50", "Available Balance: GHS…",
// "Bal: GHS…", "Your new balance is GHS…". A masked balance ("GHS •••") isn't read.
const BALANCE = /\b(?:current|available|avail\.?|new|actual|closing)?\s*bal(?:ance)?\.?\s*(?:is|:|-)?\s*(?:GHS|GH₵|GHC)\s?([\d,]+(?:\.\d{1,2})?)/i;

/** An account balance one of your payment texts reported, and when. */
export type Balance = { source: PaymentSource; amount: number; at: string };

/** The balance a payment text reports (after a payment, a transfer in, a cash-out…), or null. */
export function parseBalance(sender: string, body: string, receivedAt: string): Balance | null {
  const source = sourceForSender(sender);
  if (!source || PROMO.test(body)) return null;
  const m = body.match(BALANCE);
  if (!m) return null;
  const amount = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(amount) ? { source, amount, at: receivedAt } : null;
}

/** The newest balance for each account. */
export function latestBalances(list: Balance[]): Balance[] {
  const by = new Map<PaymentSource, Balance>();
  for (const b of list) if (!by.has(b.source) || by.get(b.source)!.at < b.at) by.set(b.source, b);
  return [...by.values()];
}

// Cash taken out: "Cash Out made for GHS200.00 to AGENT …", "GHS 300.00 was withdrawn from Acc ending 1234".
const CASH = /(?:cash out made for (GHS|GH₵) ?([\d,]+(?:\.\d{1,2})?)|(GHS|GH₵) ?([\d,]+(?:\.\d{1,2})?) was withdrawn)/i;

/**
 * A cash withdrawal (MoMo cash-out or ATM), or null. Kept apart from `parseSms` so it never
 * looks like a subscription; the spending log counts it under Cash.
 */
/** Money that came into one of your accounts: how much, where, and when (for pairing own transfers). */
export type Credit = { amount: number; source: PaymentSource; at: string };

/** Reads a text as money in (a transfer or deposit, not a refund, reversal or code), or null. */
export function parseCredit(sender: string, body: string, receivedAt: string): Credit | null {
  const source = sourceForSender(sender);
  if (!source || PROMO.test(body) || /(otp|verification code|refund|revers)/i.test(body)) return null;
  if (!CREDIT.test(body) && !/(received|credited|cash ?in|deposit)/i.test(body.split(/[.!]\s/)[0])) return null;
  const m = body.match(AMOUNT);
  const amount = m ? Number(m[2].replace(/,/g, '')) : NaN;
  return Number.isFinite(amount) && amount > 0 ? { amount, source, at: receivedAt } : null;
}

export function parseCashOut(sender: string, body: string, receivedAt: string): Transaction | null {
  const source = sourceForSender(sender);
  if (!source || PROMO.test(body)) return null;
  const m = body.match(CASH);
  if (!m) return null;
  const value = Number((m[2] ?? m[4]).replace(/,/g, ''));
  if (!(value > 0)) return null;
  return { amount: value, currency: 'GHS', merchant: 'CASH WITHDRAWAL', date: parseDate(body, receivedAt), at: receivedAt, source, reference: body.match(TXN)?.[1] };
}

/**
 * Turns one SMS into a debit transaction, or null when it isn't one.
 * `receivedAt` is the phone's timestamp for the message (ISO string).
 */
export function parseSms(sender: string, body: string, receivedAt: string): Transaction | null {
  const source = sourceForSender(sender);
  if (!source) return null;
  if (CASH_OUT.test(body) || PROMO.test(body) || CREDIT.test(body)) return null;
  // A text that opens as money in (or a code) isn't a payment, whatever it mentions later
  // ("Payment received … Reference: Claim payment from …").
  if (SKIP.test(body.split(/[.!]\s/)[0])) return null;
  if (!DEBIT.test(body)) return null;

  // The wordings that carry their own shape first, then the general "GHS x … to Merchant".
  const pos = body.match(CARD_POS);
  const direct = body.match(DIRECT);
  const bankFee = body.match(BANK_FEE);
  const qr = body.match(QR);
  const amount = body.match(AMOUNT);
  // No payee and no "for …": on a wallet it's still a payment, named after the wallet so it isn't lost
  // (a bare bank debit stays unguessed: it may be a transfer between your own accounts).
  const payee = body.match(MERCHANT)?.[1] ?? body.match(FOR)?.[1] ?? (amount && WALLET_NAME[source] ? `${WALLET_NAME[source]} PAYMENT` : undefined);
  const [cur, raw, name] = pos ? [pos[1], pos[2], pos[3]] : qr ? [qr[1], qr[2], qr[3].replace(/\s+\d+$/, '')] : direct ? [direct[2], direct[3], direct[1]] : bankFee ? [bankFee[1], bankFee[2], 'BANK FEE'] : amount && payee ? [amount[1], amount[2], payee] : [];
  if (!raw || !name) return null;

  const value = Number(raw.replace(/,/g, ''));
  if (!Number.isFinite(value) || value <= 0) return null;

  const txn = body.match(TXN)?.[1];
  const ref = body.match(REF)?.[1];
  return {
    amount: value,
    currency: codeFor(cur!) ?? 'GHS',
    merchant: normaliseMerchant(name),
    date: parseDate(body, receivedAt),
    at: receivedAt,
    source,
    reference: txn ?? (ref && /\d/.test(ref) && ref.length >= 5 ? ref : undefined),
    ...feeOf(body),
  };
}

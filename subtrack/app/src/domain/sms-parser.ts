import { codeFor, readNumber } from './currency.ts';
import type { PaymentSource, Refund, Transaction } from './types';

// Indian senders arrive as "VM-HDFCBK", "AD-ICICIT-S" or "JDSBICRD": an operator prefix, the
// bank's six-letter header, and a type suffix. Match the header with or without them.
const IN = (header: string) => new RegExp(`^(?:[A-Z]{2}-?)?(?:${header})(?:-[STPG])?$`, 'i');

// Sender IDs as they appear on phones. Anything else is ignored, so personal messages are
// never parsed. One wallet can share a sender ID across countries ("MobileMoney", "AirtelMoney"):
// the currency comes from the text, not the sender.
const SENDERS: [RegExp, PaymentSource][] = [
  // Ghana.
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
  // MTN MoMo elsewhere: Uganda, Rwanda (Cameroon and Côte d'Ivoire use "MobileMoney" too).
  [/^(mtnmobmoney|m-?money|mtn ?mobile ?money)$/i, 'mtnmomo'],
  [/^m-?pesa$/i, 'mpesa'],
  [/^airtel ?money$/i, 'airtelmoney'],
  [/^orange ?money$/i, 'orangemoney'],
  [/^(moov ?money|flooz)$/i, 'moovmoney'],
  [/^(tigo ?pesa(\(\w+\))?|mixx ?by ?yas)$/i, 'tigopesa'],
  // Nigerian banks.
  [/^(gt ?bank|gtb|gtworld)$/i, 'gtbank'],
  [/^access( ?(bank|bnk))?$/i, 'accessbank'],
  [/^zenith/i, 'zenith'],
  [/^(first ?bank|firstbnk|fbn)/i, 'firstbank'],
  [/^uba$/i, 'uba'],
  [/^union ?bank/i, 'unionbank'],
  // India.
  [IN('HDFCB[KN]'), 'hdfc'],
  [IN('ICICI[TB]'), 'icici'],
  [IN('SBIUPI|SBIINB|CBSSBI|SBIPSG|ATMSBI|SBICRD|SBICAR|SBIBNK|SBIDCM'), 'sbi'],
  [IN('AXISBK|AXISB|AXISBN|AXISCC'), 'axis'],
  [IN('KOTAK[BDMC]|KMBANK|Kotak Mahindra Bank'), 'kotak'],
  [IN('BOBTXN|BOBSMS|BOBCRD'), 'bob'],
  [IN('PNBSMS|PNBCCD|PNBBNK|PUNBNK'), 'pnb'],
  [IN('CANBNK|CANBKS'), 'canara'],
  [IN('IDFCFB|IDFCBK'), 'idfc'],
  [IN('YESBNK|YESBK'), 'yesbank'],
  [IN('INDUSB|INDUSIND|INDBNK|INDUSN'), 'indusind'],
  [IN('PAYTMB|PYTMBK|PYTMPB|IPAYTM'), 'paytm'],
  [IN('PHONPE'), 'phonepe'],
];

const NIGERIA = new Set<PaymentSource>(['gtbank', 'accessbank', 'zenith', 'firstbank', 'uba', 'unionbank']);
const INDIA = new Set<PaymentSource>(['hdfc', 'icici', 'sbi', 'axis', 'kotak', 'bob', 'pnb', 'canara', 'idfc', 'yesbank', 'indusind', 'paytm', 'phonepe']);
// Where a sender only ever means one currency, a bare figure ("DR Amt:9,011.00") is in it.
const SOURCE_CURRENCY: Partial<Record<PaymentSource, string>> = {
  telecelcash: 'GHS', atmoney: 'GHS', gcb: 'GHS', calbank: 'GHS',
  ...Object.fromEntries([...NIGERIA].map((s) => [s, 'NGN'])),
  ...Object.fromEntries([...INDIA].map((s) => [s, 'INR'])),
};

// A written figure: "1,000.00", "5 200" (FCFA, with a plain or narrow no-break space), "10 100,00",
// "1,50,000.00" (Indian grouping), "41410".
const NUM = String.raw`\d{1,3}(?:,\d{2})+,\d{3}(?:\.\d{1,4})?|\d{1,3}(?:[,  ]\d{3})+(?:[.,]\d{1,4})?|\d+(?:[.,]\d{1,4})?`;
// Currency marks written before the figure ("Ksh1,000.00", "UGX 500", "Rs.85", "CFA 2500.00").
const PRE = String.raw`GHS|GH₵|GH¢|GHC|US\$|USD|\$|KES|KShs?|TZS|TShs?|UGX|USh|RWF|FRW|ZMW|NGN|₦|XAF|XOF|F ?CFA|CFA|GNF|EUR|€|GBP|£|INR|Rs\.?|₹`;
// …and after it ("600 RWF", "3000 FCFA", "500.00F", "100000.00GNF", "65 GHS").
const POST = String.raw`F ?CFA|CFA|XAF|XOF|RWF|UGX|GNF|TShs?|KShs?|ZMW|GHS|F`;
// "N11,226.88" (Nigeria) and "K100" (Zambia): one letter, so only right against the figure.
const AMOUNT_PRE = new RegExp(String.raw`(?<![A-Za-z])(${PRE}|[NK](?=-?\d))\s?(-?(?:${NUM}))(?!\d)`, 'i');
const AMOUNT_POST = new RegExp(String.raw`(?<![\d.,])(${NUM})\s?(${POST})(?![A-Za-z])`, 'i');

type Money = { mark: string; value: number; index: number };
/** The first figure in the text that carries a currency mark, either side of it. */
function findAmount(text: string): Money | null {
  const a = text.match(AMOUNT_PRE);
  const b = text.match(AMOUNT_POST);
  const pre = a ? { mark: a[1], value: Math.abs(readNumber(a[2])), index: a.index! } : null;
  const post = b ? { mark: b[2], value: readNumber(b[1]), index: b.index! } : null;
  return pre && post ? (pre.index <= post.index ? pre : post) : (pre ?? post);
}

/**
 * The currency a mark stands for. "F", "CFA" and "FCFA" don't say which CFA franc (both are worth
 * the same, pegged to the euro): XAF when the text or your home currency says so, otherwise XOF.
 */
function currencyFor(mark: string | undefined, source: PaymentSource, body: string, home?: string): string {
  const m = mark?.trim();
  if (m && /^(F|F ?CFA|CFA)$/i.test(m)) return /\bXAF\b/.test(body) ? 'XAF' : home === 'XAF' || home === 'XOF' ? home : 'XOF';
  return (m && codeFor(m)) || SOURCE_CURRENCY[source] || home || 'GHS';
}

// Only debits count. Credits, cash-ins and one-time codes are skipped. Cash-outs are skipped
// too: taking cash out moves money, it isn't spending (the cash is logged when it's spent).
const DEBIT = /(payment (made|of|for|to)|debited|you have paid|you'?ve paid|purchase|paid .* to|you have sent|\bsent\b|transfer(red)? to|you have transferred|you bought|\bDR\b|\bdebit\b|\bspent\b)/i;
const CODE = /(otp|verification code|one[- ]time)/i;
const INCOMING = /(received|credited|cash ?in|deposit|refund|\bre[cç]u\b|umepokea)/i;
// A first sentence that pays out before it mentions money in ("debited for Rs 180.00 …; SHOP credited")
// or a code ("spent via Debit Card … without PIN/OTP").
const OUTGOING_FIRST = /(debited|\bspent\b|\bsent\b|\bdr\b)/i;
// "CashOut fee" on a Mixx transfer is the recipient's cash-out, paid by you: still a transfer.
const CASH_OUT = /(cash ?out(?! fee)|withdrawal|withdrawn|\bretrait\b)/i;
/**
 * Money coming in, wherever the message says so: it's never spending, even when it also uses
 * an outgoing word ("GHS 200 has been transferred to your account", a credit alert whose
 * description reads "PAYMENT FOR …"). Money given back (a reversal) isn't spending either.
 */
const CREDIT = /(^\W*(credit|cr)\b|credit alert|\bcr alert|has been credited|credited (to|with|into)|(to|into) your (account|acct|a\/c|wallet|momo)|(transferred|sent) to you\b|you have received|received (from|a transfer|payment)|\b(cr|credit)\s*[:-]?\s*(ghs|gh₵|ghc|ngn|amt)|\d\s+CR\s*(\||\n|$)|revers(al|ed)|\bvous avez re[cç]u|\bre[cç]u (de|du)\b|reception de|d[ée]p[ôo]t effectu[ée]|umepokea)/i;
// Network promos talk about payments too ("make payment of GHs5 or more to any Merchant number").
// "Win", "a chance to win", "stand the chance": a card or wallet ad with a spend target (Stanbic's Visa World Cup
// texts named GHS 6,000 and were read as payments).
const PROMO = /(dial \*|t&c|t's ?& ?c|\bfree\b|discount|stand (?:a|the) chance|chance to win|\bwin\b|reward|offer|visit any|only gh)/i;
// …but a real payment can end with an advert ("To move money from bank to M-PESA, dial *334#").
// One that carries a transaction ID or an account line is a payment, whatever follows.
const RECEIPT_LIKE = /(transaction id|txn\.? ?id|trnx id|trans\.? ?id|\bTID\b|TxId|ID transaction|\bconfirmed\b|imethibitishwa|has been debited|\bDR\b|\bAcct?\s*:|\bref\s*:)/i;
const isPromo = (body: string) => PROMO.test(body) && !RECEIPT_LIKE.test(body);
// A debit announced ahead of time (UPI AutoPay, e-mandates) hasn't happened yet.
const NOTICE = /(will be (auto-)?(debited|deducted)|is scheduled|upcoming mandate|e-mandate!|auto-debited via|reminder!)/i;

// What the payment cost on top: "Fee charged: GHS 1.00", "Transaction cost, Ksh33.00", "Frais: 10 FCFA",
// "COMM+VAT= 26.88", "and charged Tsh500.00".
const MONEY_AFTER = String.raw`\s*[:,=]?\s*(?:(?:${PRE})\s?){0,2}(${NUM})`;
const FEE = new RegExp(String.raw`\b(?:fee|frais|charges?|and charged|transaction cost|TX Charge|commission de la transaction|COMM?\+VAT)\b(?:\s+(?:charged|was|is))?` + MONEY_AFTER, 'i');
const ELEVY = new RegExp(String.raw`\b(?:e-?levy|tax|government levy)\b(?: charged| was)?:?` + MONEY_AFTER, 'i');

// Where the name ends differs by wording: "to X .Current Balance", "to X: GHS", "to X has been
// completed", "to X at 2026-…", "to X for Payswitch instore service", "to X Balance: …",
// "to X (2507…)", "to X Charge UGX 0", "to X successful", "to X from Paytm…", "to X OVA.Current Balance" (no space).
// Never a clock time: "on 2026-11-09 at 09:21:07" named the payee "09" when Telecel gave no "to …".
const MERCHANT = /\b(?:to|at)\s+(?!\d{1,2}:\d{2})([A-Z0-9][A-Z0-9 .*&'\/-]{1,60}?)(?=\s*(?:\.\s|\.(?=current\b|balance\b|avail|trans)|,|:|\(|\s+\.|\s+on\s|\s+ref|\s+current|\s+trans|\s+avail|\s+balance|\s+has been|\s+was\s|\s+completed|\s+at\s+\d|\s+for\s|\s+from\s|\s+charges?\b|\s+fee\b|\s+(?:is\s+)?successful|\.$|$))/i;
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
const WALLET_NAME: Partial<Record<PaymentSource, string>> = {
  telecelcash: 'TELECEL CASH', mtnmomo: 'MTN MOMO', atmoney: 'AT MONEY', mpesa: 'M-PESA', airtelmoney: 'AIRTEL MONEY',
  orangemoney: 'ORANGE MONEY', moovmoney: 'MOOV MONEY', tigopesa: 'MIXX BY YAS', paytm: 'PAYTM', phonepe: 'PHONEPE',
};

// Wallet wordings that carry their own shape: currency, figure and payee in one go. `cur` and `name`
// are named groups; a shape with a fixed name (airtime) gives it as the second item.
const C = String.raw`(?<amt>${NUM})`;
const CFA = String.raw`(?<cur>F ?CFA|FCFA|CFA|XAF|XOF|GNF|F)`;
const SHAPES: [RegExp, string?][] = [
  // M-PESA (Kenya, Tanzania) and Airtel Kenya: "Ksh2,000.00 sent to NAME 07… on 9/10/24", "Ksh250.00 paid to
  // SHOP.. on", "Ksh100.00 sent to DTB Account for account 170731 on", "Tsh5,000.00 sent to business X on".
  [new RegExp(String.raw`(?<cur>KShs?|TShs?)\s?${C} (?:sent|paid) to (?:business )?(?<name>.+?)(?:\s+for account\b.*?)?\.{0,2}\s+on \d`, 'i')],
  [new RegExp(String.raw`you bought (?<cur>KShs?|TShs?)\s?${C} of airtime`, 'i'), 'AIRTIME'],
  // M-Pesa Tanzania in Swahili: "Tsh100.00 imetumwa kwa AZAMPAY … tarehe 5/1/20", "umenunua Tsh100.00 ya muda wa maongezi".
  [new RegExp(String.raw`(?<cur>TShs?)\s?${C} imetumwa kwa (?<name>.+?)(?:\s+kwenye akaunti|\s+tarehe|\.)`, 'i')],
  [new RegExp(String.raw`umenunua (?<cur>TShs?)\s?${C} ya muda wa maongezi`, 'i'), 'AIRTIME'],
  // Airtel Zambia: "Payment to AMMOBILE Account NA of ZMW 2.00 is successful".
  [new RegExp(String.raw`payment to (?<name>.+?)(?:\s+account\s+\S+)?\s+of\s+(?<cur>ZMW|K)\s?${C}\s+is successful`, 'i')],
  // Airtel Congo: "Paiement de CFA 2500.00 a CANAL PLUS. Pour …".
  [new RegExp(String.raw`paiement de (?<cur>F ?CFA|CFA|XAF)\s?${C} a (?<name>.+?)\.`, 'i')],
  // Orange Money Cameroon: "Orange Money CANAL+ Paiement Orange Money reussi. Montant : 10700 FCFA",
  // "Paiement de CAMPOST reussi par 655… NAME. ID transaction:…, Montant:110000 FCFA".
  [new RegExp(String.raw`^\s*orange money (?<name>.+?) paiement orange money reussi\.\s*montant\s*:\s*${C}\s*${CFA}`, 'i')],
  [new RegExp(String.raw`paiement de (?<name>.+?) reussi par .*?montant\s*:\s*${C}\s*${CFA}`, 'is')],
  [new RegExp(String.raw`rechargement reussi\.\s*montant de la transaction\s*:\s*${C}\s*${CFA}`, 'i'), 'AIRTIME'],
  // Orange Money Côte d'Ivoire: "Transfert de 3500.00 F vers NAME 07… . Frais : 0.00F."
  [new RegExp(String.raw`transfert de ${C}\s?${CFA} vers (?<name>.+?)\s*\.(?:\s|$)`, 'i')],
  // Orange Money Burkina: "vous avez transfere 25,000.00 FCFA au numero 7…,NAME. Votre solde …".
  [new RegExp(String.raw`avez transf[eé]r[eé] ${C}\s?${CFA} au numero \d+\s*,\s*(?<name>[^.]+?)\s*\.`, 'i')],
  // Orange Money Guinea: "un paiement de 100000.00GNF chez SOCIETE PAY CARD.Frais …".
  [new RegExp(String.raw`paiement de ${C}\s?${CFA} chez (?<name>.+?)\s*[.,]`, 'i')],
  // MTN MoMo Cameroon: "Votre paiement de 1500 XAF a MTNC AIRTIME a ete effectue le …",
  // "Transfert de 45544 FCFA effectue avec succes a NAME (2376…) le …".
  [new RegExp(String.raw`paiement de ${C}\s?${CFA} a (?<name>.+?) a ete effectue`, 'i')],
  [new RegExp(String.raw`transfert de ${C}\s?${CFA} effectue avec succes a (?<name>.+?)\s*(?:\(|\s+le\s+\d)`, 'i')],
  // MTN MoMo Congo, Mixx by Yas Togo: "Vous avez paye 320 FCFA pour leap.", "Vous avez payé 14 574 FCFA a CEET (reference …".
  [new RegExp(String.raw`vous avez pay[eé] ${C}\s?${CFA} (?:pour|a|à) (?<name>.+?)\s*(?:\(|,|\.(?:\s|$|[A-Z])|\s+le\s+\d)`, 'i')],
  // Moov Money Côte d'Ivoire: "Vous avez envoye 5 200 FCFA du 01… - SHOP vers le 225… - NAME."
  [new RegExp(String.raw`vous avez envoy[eé] ${C}\s?${CFA} .*?vers le \d+\s*-\s*(?<name>[^.\n]+)`, 'i')],
  // MTN MoMo Congo, Moov Benin: "Vous avez envoye 1552 FCFA a NAME 2420… le …", "… a l'abonne NAME 229….".
  [new RegExp(String.raw`vous avez envoy[eé] ${C}\s?${CFA} (?:a|à|au) (?:l'abonne\s+)?(?<name>.+?)(?=\s+\d{8,}|\s+le\s+\d|\s*\.)`, 'i')],
];

const DATE_ISO = /\b(20\d{2})-(\d{2})-(\d{2})\b/;
const DATE_DMY_TEXT = /\b(\d{1,2})[-\s\/]([A-Z]{3})[A-Z]*[-\s\/](\d{2,4})\b/gi;
const DATE_DMY_NUM = /\b(\d{1,2})\/(\d{1,2})\/(\d{2,4})\b/;
const DATE_DMY_DASH = /\b(\d{1,2})-(\d{1,2})-(\d{2,4})\b/;
// SBI writes it without separators: "on date 24Oct26".
const DATE_DMY_TIGHT = /\b(\d{1,2})([A-Z]{3})(\d{2})\b/gi;
// Orange and Airtel IDs carry the date: "MP261020.1639.A03674" is 2026-10-20.
const DATE_IN_ID = /\b(?:MP|PP|CO|CI|RC|LP|SM|PS)(\d{2})(\d{2})(\d{2})\.\d{4}\./;
// The transaction id first: MoMo's "Reference:" is whatever the sender typed ("ben"), not unique.
const TXN = /(?:transaction id|txn\.? ?id|trnx id|trans\.? ?id|\bTID\b|TxId|ID transaction|ID Trans)(?: is)?\s*[:\s]\s*\(?([A-Z0-9][A-Z0-9.]*[A-Z0-9])/i;
// M-PESA leads with it: "SJ94J7IV2W Confirmed."
const LEADING_ID = /^\s*([A-Z0-9]{10,12})\.?\s+(?:confirmed|imethibitishwa)/i;
const REF = /(?:trans(?:action)? ref|ref(?:erence)?|rrn)[:\s]*([A-Z0-9]+)/i;

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// Billing descriptors → the brand people recognise.
const ALIASES: [RegExp, string][] = [
  [/netflix/i, 'NETFLIX'],
  // MoMo's card and QR terminals when the text hides the shop: "to OVA for Payswitch instore service".
  [/^payswitch instore/i, 'PAYSWITCH IN-STORE'],
  [/spotify/i, 'SPOTIFY'],
  [/multichoice|dstv/i, 'DSTV'],
  [/apple\.com|itunes/i, 'APPLE'],
  [/youtube|google \*youtube/i, 'YOUTUBE'],
  [/openai|chatgpt/i, 'CHATGPT'],
  [/boomplay/i, 'BOOMPLAY'],
  [/canva/i, 'CANVA'],
  // Prime Video only: an Amazon shop purchase ("AMAZON.COM", "AMZN MKTP") is a shop, not the plan.
  [/prime ?video|amazon prime/i, 'PRIMEVIDEO'],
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

/** A UPI address as a name: "amit.v@okicici" is AMIT V, "netflix@ybl" NETFLIX; a QR code's long id is just a UPI payment. */
function fromVpa(raw: string): string {
  const local = raw.split('@')[0];
  return /\d{5,}/.test(local) ? 'UPI PAYMENT' : local.replace(/[._-]+/g, ' ');
}

export function normaliseMerchant(raw: string): string {
  if (/^\S+@[a-z]+$/i.test(raw.trim())) raw = fromVpa(raw.trim());
  // Telecel names a transfer "0241234567 - JOHN MENSAH": the person, not their number.
  raw = raw.replace(/^\+?\d{9,13}\s*-\s*(?=[A-Z])/i, '');
  // …and others put the number (or a merchant code) after the name: "JANE DOE 254722000111", "Jane Smith 12845".
  raw = raw.replace(/[\s,-]+\(?\+?\d{4,13}\)?\s*$/, '');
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

function textMonth(body: string, re: RegExp): string | null {
  for (const t of body.matchAll(re)) {
    const m = MONTHS.indexOf(t[2].slice(0, 3).toUpperCase());
    if (m >= 0) return toIso(Number(t[3]), m + 1, Number(t[1]));
  }
  return null;
}

function parseDate(body: string, receivedAt: string): string {
  const iso = body.match(DATE_ISO);
  if (iso) return toIso(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const t = textMonth(body, DATE_DMY_TEXT);
  if (t) return t;
  const n = body.match(DATE_DMY_NUM) ?? body.match(DATE_DMY_DASH);
  if (n) return toIso(Number(n[3]), Number(n[2]), Number(n[1]));
  const tight = textMonth(body, DATE_DMY_TIGHT);
  if (tight) return tight;
  const id = body.match(DATE_IN_ID);
  if (id) return toIso(Number(id[1]), Number(id[2]), Number(id[3]));
  return receivedAt.slice(0, 10);
}

const num = (m: RegExpMatchArray | null) => (m ? readNumber(m[1]) : 0);
/** The fee and E-levy a payment carried, as one figure (absent when there were none), and the E-levy part of it. */
function feeOf(body: string) {
  const levy = num(body.match(ELEVY));
  const fee = Math.round((num(body.match(FEE)) + levy) * 100) / 100;
  return fee > 0 ? { fee, ...(levy > 0 ? { levy } : {}) } : {};
}

// What's left in the account after the message: "Current Balance: GHS 1,590.50", "New M-PESA balance is
// Ksh5,221.73", "Bal UGX 63,732", "Your new balance:230 RWF", "Nouveau solde : 45233.53 FCFA", "Avail Bal: NGN5,364.42",
// "salio lako la M-Pesa ni Tsh2,100.80". A masked balance ("GHS •••") isn't read.
const BALANCE = new RegExp(String.raw`\b(?:bal(?:ance)?|solde(?: moov money)?|salio(?: lako)?(?: la M-Pesa)?)\b\.?\s*(?:is|est(?: de)?|ni|:|-)?\s*(?:now\s+)?(?:(?:${PRE})\s?){0,2}(${NUM})`, 'i');

/** An account balance one of your payment texts reported, and when. */
/** An account's balance: from its latest text, or typed in on the Account sheet (`manual`) until a newer text says otherwise. */
export type Balance = { source: PaymentSource; amount: number; at: string; manual?: boolean };

/** The balance a payment text reports (after a payment, a transfer in, a cash-out…), or null. */
export function parseBalance(sender: string, body: string, receivedAt: string): Balance | null {
  const source = sourceForSender(sender);
  if (!source || isPromo(body)) return null;
  const m = body.match(BALANCE);
  if (!m) return null;
  const amount = readNumber(m[1]);
  return Number.isFinite(amount) ? { source, amount, at: receivedAt } : null;
}

/** The newest balance for each account. */
export function latestBalances(list: Balance[]): Balance[] {
  const by = new Map<PaymentSource, Balance>();
  for (const b of list) if (!by.has(b.source) || by.get(b.source)!.at < b.at) by.set(b.source, b);
  return [...by.values()];
}

/** Money that came into one of your accounts: how much, where, and when (for pairing own transfers). */
export type Credit = { amount: number; source: PaymentSource; at: string };

/** Reads a text as money in (a transfer or deposit, not a refund, reversal or code), or null. */
export function parseCredit(sender: string, body: string, receivedAt: string): Credit | null {
  const source = sourceForSender(sender);
  if (!source || isPromo(body) || /(otp|verification code|refund|revers)/i.test(body)) return null;
  if (!CREDIT.test(body) && !INCOMING.test(body.split(/[.!]\s/)[0])) return null;
  const amount = findAmount(body)?.value ?? NaN;
  return Number.isFinite(amount) && amount > 0 ? { amount, source, at: receivedAt } : null;
}

/**
 * Money given back to one of your accounts: a refund or reversal text ("Your payment of GHS 20.00 to
 * SHOP has been reversed", "Refund of USD 8.46 … via POS SHOP"). How much, to which account and when,
 * with the shop and transaction reference when it names them. Null for anything else, and for a
 * refund that's only asked for or failed.
 */
export function parseRefundSms(sender: string, body: string, receivedAt: string, home?: string): Refund | null {
  const source = sourceForSender(sender);
  if (!source || isPromo(body) || CODE.test(body) || !/refund|revers|rembours/i.test(body)) return null;
  if (/(fail|declin|unsuccessful|insufficient|request|will be|policy|eligible)/i.test(body)) return null;
  const m = findAmount(body);
  if (!m || !(m.value > 0)) return null;
  const ref = body.match(TXN)?.[1];
  const shop = body.match(CARD_POS)?.[3] ?? body.match(MERCHANT)?.[1];
  return {
    key: `${source}|${ref ?? receivedAt}`,
    at: receivedAt,
    source,
    amount: m.value,
    currency: currencyFor(m.mark, source, body, home),
    ...(ref ? { ref } : {}),
    ...(shop ? { merchant: normaliseMerchant(shop) } : {}),
  };
}

/**
 * A cash withdrawal (MoMo cash-out, agent or ATM), or null. Kept apart from `parseSms` so it never
 * looks like a subscription; the spending log counts it under Cash.
 */
export function parseCashOut(sender: string, body: string, receivedAt: string, home?: string): Transaction | null {
  const source = sourceForSender(sender);
  if (!source || isPromo(body) || CREDIT.test(body) || !CASH_OUT.test(body)) return null;
  if (/(fail|declin|unsuccessful|insufficient|requested)/i.test(body)) return null;
  const m = findAmount(body);
  if (!m || !(m.value > 0)) return null;
  const reference = body.match(TXN)?.[1];
  return { amount: m.value, currency: currencyFor(m.mark, source, body, home), merchant: 'CASH WITHDRAWAL', date: parseDate(body, receivedAt), at: receivedAt, source, ...(reference ? { reference } : {}) };
}

type Found = { cur?: string; amount: number; name: string };

/**
 * A Nigerian bank alert: "Acct: … | Amt: NGN6,736.00 DR | Desc: USSD from 080… TO SHOP | Avail Bal: …",
 * "Your Acct … Has Been Debited with NGN7,875.00 On … By FIP:MB:ZIB/SHOP/FBNMOBILE:.", "Txn: Debit | … Des:Web Pur @ -BET9JA/…".
 * The payee sits in the description, among channel codes.
 */
function nigeria(body: string): Found | null {
  if (!/\bDR\b|\bdebit(ed)?\b/i.test(body)) return null;
  const m = body.match(new RegExp(String.raw`\b(?:Amt|DR|Debited with)\b\s*:?\s*(?:Amt\b\s*:?\s*)?(?:(?<cur>NGN|₦|N)\s?)?(?<amt>-?(?:${NUM}))`, 'i'));
  if (!m?.groups) return null;
  const desc =
    body.match(/\b(?:Desc?|Des)\s*:\s*(.+?)(?=\s*\||\n|\s+(?:Avail(?:able)?|Bal|Time|Date|DT|Total)\b\s*:?|$)/i)?.[1] ??
    body.match(/\bBy\s+(.+?)(?:\.\s*Bal\b|$)/i)?.[1] ??
    // Zenith: the description is the one line without a label.
    body.split(/\s*[|\n]\s*/).find((s) => !/^[A-Za-z ]+:/.test(s) && !/^(debit|credit|txn)\b/i.test(s) && /[A-Za-z]{2}/.test(s));
  if (!desc) return null;
  return { cur: m.groups.cur, amount: Math.abs(readNumber(m.groups.amt)), name: payeeIn(desc) };
}

/** The payee in a bank's transfer description. Charges and levies are a bank fee. */
function payeeIn(desc: string): string {
  if (/levy|stamp duty|\bcomm\b|\bvat\b|charge|sms alert/i.test(desc)) return 'BANK FEE';
  if (/airtime/i.test(desc)) return 'AIRTIME';
  const to = [...desc.matchAll(/(?:^|[\s\/])TO\s+([^\/]+)/gi)].pop()?.[1];
  if (to) return to.trim();
  const forWhat = desc.match(/\bfor\s+(.+)$/i)?.[1];
  if (forWhat) return forWhat.trim();
  const at = desc.match(/@\s*-?([^\/]+)/)?.[1];
  if (at) return at.trim();
  const parts = desc
    .split('/')
    .map((p) => p.trim())
    .filter((p) => /[A-Za-z]{3}/.test(p) && !/\d{4}/.test(p) && !p.includes(':') && !/^(USSD|NIP|MOB|MOBILE|POS|WEB|FIP|MB|NIBSS|TRF|TRANSFER)$/i.test(p));
  const best = parts.sort((a, b) => b.length - a.length)[0] ?? desc;
  return best.replace(/^(QT PYMT|POS|WEB PMT|Web Pur)\s*/i, '');
}

// Indian payees, in the order the wordings are tried. Each captures the payee as group 1.
const INDIA_PAYEE: RegExp[] = [
  /For (.+?) Current Txn Amt/i, // HDFC card mandate: "AutoPay (E-mandate) Successful! For ACME Current Txn Amt: Rs.649.00"
  /payment of (?:Rs\.?|INR|₹)\s?[\d,.]+ for (.+?) e-mandate/i, // SBI debit card mandate
  /transaction of (?:Rs\.?|INR|₹)\s?[\d,.]+ at (.+?) against/i, // SBI credit card mandate
  /UPI\/P2[AM]\/\d+\/(.+?)(?:\s+Not you|\s*$)/i, // Axis: "UPI/P2M/4298…/BLINKIT Not you?"
  /towards UPI\/\d+\/([^.]+)/i, // Canara (older): "towards UPI/4298…/Swiggy."
  /;\s*([^;]+?) credited\b/i, // ICICI, IDFC: "debited for Rs 180.00 on 10-Nov-25; SHOP credited."
  /towards (.+?)(?:\s+for AutoPay|\.\s|\.$|$)/i, // ICICI AutoPay "towards Netflix Entertainment Ser for AutoPay", IndusInd "towards x@icici."
  /info\s*ACH\*([^.]+)/i, // ICICI NACH: "InfoACH*BAJAJ FINSERV EMI."
  /(?:trf|transfer) to (.+?)\s+Ref/i, // SBI UPI: "trf to RAHUL KUMAR Refno"
  /\bto VPA (\S+?@[a-z]+)/i, // HDFC: "to VPA amit.v@okicici(UPI Ref No …"
  /\bto (\S+@[a-z]+)/i, // IDFC, Kotak: "to netflix@ybl."
  /\bto:\s*([^.]+)/i, // Bank of Baroda: "transferred from A/c … to:Loan Recovery Fo."
  /\bto (.+?)\s+thru\b/i, // PNB: "to Swiggy thru UPI"
  /\bto ([^;]+);/i, // Canara: "Dr. INR 260.00 on 06/07/26 to SAMPLE MART; UPI: …"
  /@\s?(?:UPI_)?(.+?)\s+\d{1,2}-\d{1,2}-\d{2,4}/i, // YES card: "@UPI_C N S FUEL PORT 24-08-2025"
  /\bat\s+\.*(.+?)(?=\s+on\s+\d|\s+on\s+[A-Z]{3}\b|\.\s|\.$| against)/i, // card spends: "At ..SAMPLE CAFE On 2026-…", "at BLINKIT."
  /spent .*? on \S+ on (.+?)\./i, // ICICI card: "spent using ICICI Bank Card XX5678 on 06-Sep-25 on Swiggy."
  /\bto (.+?)\s+(?:on\s+)?\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}/i, // HDFC UPI: "To PRIYA SHARMA On 22/10/26", "To ACME Stores 01/01/26"
  /\bto (.+?)(?:\.\s|\.$|\s+from\s)/i, // Paytm: "Paid Rs.85 to Chai Point from Paytm …"
  /\bfor (.+?)(?:\.\s|\.$)/i, // PhonePe wallet: "via PhonePe wallet for SAMPLE KIRANA STORE."
];

/** An Indian bank or wallet debit (UPI, card spend, AutoPay, NACH), or null. */
function india(body: string): Found | null {
  if (!/(debited|\bdebit\b|\bdr\.|\bspent\b|\bsent\b|\bpaid\b|successful|processed successfully)/i.test(body)) return null;
  // SBI UPI writes no currency at all: "debited by 450.0 on date 24Oct26".
  const bare = body.match(new RegExp(String.raw`debited by (${NUM})\b`, 'i'));
  const money = findAmount(body);
  const amount = money?.value ?? (bare ? readNumber(bare[1]) : NaN);
  if (!(amount > 0)) return null;
  for (const re of INDIA_PAYEE) {
    const name = body.match(re)?.[1]?.trim();
    if (name) return { cur: money?.mark, amount, name: name.replace(/^UPI-\d+-/i, '') };
  }
  return null;
}

/**
 * Turns one SMS into a debit transaction, or null when it isn't one.
 * `receivedAt` is the phone's timestamp for the message (ISO string). `home`, your home currency,
 * settles a mark that doesn't say which currency it is ("F CFA").
 */
export function parseSms(sender: string, body: string, receivedAt: string, home?: string): Transaction | null {
  const source = sourceForSender(sender);
  if (!source) return null;
  if (CASH_OUT.test(body) || isPromo(body) || CREDIT.test(body) || NOTICE.test(body)) return null;
  // A text that opens as money in (or a code) isn't a payment, whatever it mentions later
  // ("Payment received … Reference: Claim payment from …").
  const first = body.split(/[.!]\s/)[0];
  const opens = (re: RegExp) => re.test(first) && !OUTGOING_FIRST.test(first.slice(0, first.search(re)));
  if (opens(CODE) || opens(INCOMING)) return null;

  const found = NIGERIA.has(source) ? nigeria(body) : INDIA.has(source) ? india(body) : (shaped(body) ?? general(source, body));
  if (!found) return null;
  const { cur, amount, name } = found;
  if (!Number.isFinite(amount) || amount <= 0 || !name) return null;

  const txn = body.match(TXN)?.[1] ?? body.match(LEADING_ID)?.[1];
  const ref = body.match(REF)?.[1];
  return {
    amount,
    currency: currencyFor(cur, source, body, home),
    merchant: normaliseMerchant(name),
    date: parseDate(body, receivedAt),
    at: receivedAt,
    source,
    reference: txn ?? (ref && /\d/.test(ref) && ref.length >= 5 ? ref : undefined),
    ...feeOf(body),
  };
}

/** A wallet wording with its own shape (see SHAPES), or null. */
function shaped(body: string): Found | null {
  for (const [re, fixed] of SHAPES) {
    const g = body.match(re)?.groups;
    if (g) return { cur: g.cur, amount: readNumber(g.amt), name: fixed ?? g.name?.trim() ?? '' };
  }
  return null;
}

/** The general "GHS x … to Merchant", after the Ghanaian wordings that carry their own shape. */
function general(source: PaymentSource, body: string): Found | null {
  if (!DEBIT.test(body)) return null;
  const pos = body.match(CARD_POS);
  if (pos) return { cur: pos[1], amount: readNumber(pos[2]), name: pos[3] };
  const qr = body.match(QR);
  if (qr) return { cur: qr[1], amount: readNumber(qr[2]), name: qr[3].replace(/\s+\d+$/, '') };
  const direct = body.match(DIRECT);
  if (direct) return { cur: direct[2], amount: readNumber(direct[3]), name: direct[1] };
  const bankFee = body.match(BANK_FEE);
  if (bankFee) return { cur: bankFee[1], amount: readNumber(bankFee[2]), name: 'BANK FEE' };
  const amount = findAmount(body);
  if (!amount) return null;
  // No payee and no "for …": on a wallet it's still a payment, named after the wallet so it isn't lost, but only
  // when it reads as a receipt (an ID, a balance, "successful"): an advert names an amount too ("Make your payment of
  // GHS 5 today…"). A bare bank debit stays unguessed: it may be a transfer between your own accounts.
  const receipt = RECEIPT_LIKE.test(body) || BALANCE.test(body) || /\b(successful(ly)?|completed)\b/i.test(body);
  // MTN calls the other side's account an "OVA" ("to TekPay OVA.", "to OVA for Payswitch instore service"): a word,
  // not the payee. With nothing else named, what it was for names it.
  const named = body.match(MERCHANT)?.[1]?.replace(/\s*\bOVA\b\s*/gi, ' ').trim();
  const payee = named || (body.match(FOR)?.[1] ?? (WALLET_NAME[source] && receipt ? `${WALLET_NAME[source]} PAYMENT` : undefined));
  return payee ? { cur: amount.mark, amount: amount.value, name: payee } : null;
}

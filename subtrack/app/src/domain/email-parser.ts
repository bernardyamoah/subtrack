import { codeFor, MARK_SOURCE, readNumber } from './currency.ts';
import { bankFor, isBankSender, looksLikeBankAlert, readBankAlert } from './bank-alert.ts';
import type { Refund, Transaction, Trial } from './types';

/** One email as the reader hands it over: who sent it, the subject, its text, and when it arrived. */
export type Email = { from: string; subject: string; body: string; receivedAt: string };

// Who sends the receipts, by the sender's domain, and the statement name each brand has
// (the same names the SMS parser produces, so one brand table serves both).
const SENDERS: [RegExp, string][] = [
  [/netflix\.com$/, 'NETFLIX'],
  [/spotify\.com$/, 'SPOTIFY'],
  [/youtube\.com$/, 'YOUTUBE PREMIUM'],
  [/openai\.com$/, 'CHATGPT'],
  [/anthropic\.com$/, 'ANTHROPIC'],
  [/perplexity\.ai$/, 'PERPLEXITY'],
  [/canva\.com$/, 'CANVA'],
  [/notion\.so$|makenotion\.com$/, 'NOTION'],
  [/figma\.com$/, 'FIGMA'],
  [/adobe\.com$/, 'ADOBE'],
  [/capcut\.com$/, 'CAPCUT'],
  [/grammarly\.com$/, 'GRAMMARLY'],
  [/dropbox\.com$/, 'DROPBOX'],
  [/duolingo\.com$/, 'DUOLINGO'],
  [/coursera\.org$/, 'COURSERA'],
  [/linkedin\.com$/, 'LINKEDIN'],
  [/strava\.com$/, 'STRAVA'],
  [/headspace\.com$/, 'HEADSPACE'],
  [/calm\.com$/, 'CALM'],
  [/microsoft\.com$/, 'MICROSOFT'],
  [/xbox\.com$/, 'XBOX'],
  [/playstation(network)?\.com$|sony\.com$/, 'PLAYSTATION'],
  [/snapchat\.com$/, 'SNAPCHAT'],
  [/gotinder\.com$/, 'TINDER'],
  [/bumble\.com$/, 'BUMBLE'],
  [/deezer\.com$/, 'DEEZER'],
  [/crunchyroll\.com$/, 'CRUNCHYROLL'],
  [/disneyplus\.com$/, 'DISNEY'],
  [/primevideo\.com$/, 'PRIMEVIDEO'],
  [/boomplay\.com$/, 'BOOMPLAY'],
  [/audiomack\.com$/, 'AUDIOMACK'],
  [/multichoice|dstv\.com$/, 'DSTV'],
  [/gotvafrica\.com$/, 'GOTV'],
  [/startimes/, 'STARTIMES'],
  [/apple\.com$/, 'APPLE'],
];

// Ride and delivery apps send a receipt for every trip and order: only their memberships count.
const MEMBERSHIPS: [RegExp, RegExp, string][] = [
  [/uber\.com$/, /uber one/i, 'UBER ONE'],
  [/bolt\.eu$/, /bolt plus/i, 'BOLT PLUS'],
  [/glovoapp\.com$/, /glovo prime/i, 'GLOVO PRIME'],
];

// Google bills several services from one address: the product name in the receipt says which.
const GOOGLE_PRODUCTS: [RegExp, string][] = [
  [/youtube premium|youtube music/i, 'YOUTUBE PREMIUM'],
  [/google one/i, 'GOOGLEONE'],
];

// Payment gateways send the receipt for the shop ("Paystack <noreply@paystack.com>", "Receipt from
// Golly Express [ref]"): the shop is named in the subject, not by the sender.
const GATEWAYS = /(^|\.)(paystack\.com|flutterwave\.com|flutterwavego\.com|hubtel\.com|paddle\.com|lemonsqueezy\.com|gumroad\.com|fastspring\.com|expresspaygh\.com)$/;

// Mail that talks about payments without being one: code reviews, newsletters.
const NOISE = /(^|\.)(github\.com|gitlab\.com|substack\.com|producthunt\.com|beehiiv\.com|medium\.com)$/;

/** A paid receipt or renewal: the words a charge email uses. */
// French alongside English: reçu, facture, paiement, payé, renouvelé, abonnement, commande.
const PAID = /(receipt|invoice|payment|paid|charged|renew(ed|al)|subscription|your order|billing|membership|purchase|order (is )?(confirm|placed|complete)|order\s*(#|no\b|number)|thank(s| you) for your (order|purchase|payment)|re[çc]u|facture|paiement|pay[ée]|renouvel|abonnement|votre commande)/i;
/**
 * Not a charge: refunds, failures, reminders before a charge, trials and offers, shipping
 * updates, account and policy notices, and questions.
 */
const NOT_A_CHARGE = /(refund|\bfail|declin|unsuccessful|problem with|update (your )?payment|fix payment|expir|will renew|will end|\bending\b|ends soon|upcoming|reminder|is due|due (by|on)|trial (ends|is ending)|\boffers?\b|% off|save \d|\bdeals?\b|shipped|shipping|dispatched|delivered|out for delivery|on (its|the) way|tracking|(security|policy|terms) (update|change)|policy changes|action required|past due|overdue|suspend|invalid|finish your|\bset ?up\b|\bverify|being reviewed|changes to|request your invoice|can now|\?\s*$|rembours|[ée]chec|refus|rappel|essai gratuit|offre)/i;

// A subject about money moving, the way bank and card alerts are titled ("Your $25.00 transaction with AMAZON").
const MONEY_SUBJECT = /\b(debit(ed)?|transaction|alert|purchase|withdrawal|transfer|spent|card (used|payment|transaction))\b/i;

const YEARLY = /\b(12 months|annual(ly)?|yearly|per year|1 year|\/ ?y(ea)?r)\b/i;

// A money figure next to its currency, either way round ("GH₵ 25.00", "$7.99", "£4.99", "12,99 €", "1,250.00 GHS"),
// in either number style ("1,234.56" or "1.234,56"). A mark after a figure is never the start of
// the next figure ("Qty 1 $16.00" is $16.00, not $1).
const NUM = '\\d{1,3}(?:[,.\\u00a0\\u202f]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?';
const AMOUNT_SOURCE = `(${MARK_SOURCE})\\s?(${NUM})(?!\\d)|(?<![\\d,.])(${NUM})\\s?(${MARK_SOURCE})(?![A-Za-z])(?!\\s?\\d)`;
const AMOUNT = new RegExp(AMOUNT_SOURCE, 'gi');
const HAS_AMOUNT = new RegExp(AMOUNT_SOURCE, 'i');

// What a figure is, by the words just before it. First choice: what was paid in all.
const TOTAL = /\b(grand total|order total|total|amount (paid|charged)|you paid|paid)\b/i;
// Second: an amount or price named some other way.
const NAMED = /\b(amount|charged?|price|payment (of|to)|received your payment|purchase of|montant|pay[ée]|cost|debited)\b/i;
// Not what was paid: parts of it, money owed or kept, and limits ("orders over GHS 2,000").
const NOT_PAID = /\b(sub-?total|tax(es)?|vat|discount|sav(e|ed|ings?)|balance|credit|refund(ed)?|due|deposit|points?|koins?|previous|outstanding|over|up to|then|minimum|limit)\b/i;

const domainOf = (from: string) => (from.match(/@([\w.-]+)/)?.[1] ?? '').toLowerCase();

// Labels of a domain that never name the sender ("mail.", ".com", ".co.uk").
const GENERIC = /^(www|mail|email|e|em|info|news|notify|notifications|send|mailer|bounce|reply|noreply|no-reply|com|co|org|net|gov|edu|ac|[a-z]{2})$/;

/** "Netflix <info@account.netflix.com>" → "NETFLIX"; a bare address is named by its domain ("billing@kentefit.com.gh" → "KENTEFIT"). */
function nameOf(from: string) {
  const display = from.replace(/<.*>/, '').replace(/["']/g, '').trim();
  if (display && !display.includes('@')) return display.toUpperCase();
  const labels = domainOf(from).split('.').slice(0, -1).filter((l) => !GENERIC.test(l));
  return (labels.at(-1) ?? '').toUpperCase();
}


/**
 * The app a Google Play receipt is for. The item line names it in its last bracket before
 * "(by …)": "Strava Subscription (1 Year) (Strava: Run, Bike, Walk)" → STRAVA, and an in-app
 * purchase "100 Diamonds (Free Fire MAX) (by Garena)" → FREE FIRE MAX, not the diamonds. An app
 * bought outright has no bracket: "Minecraft (by Mojang)" → MINECRAFT.
 */
function playItem(body: string) {
  const lines = body.split('\n').map((l) => l.trim()).filter(Boolean);
  const at = lines.findIndex((l) => /^item\b.*\bprice\b/i.test(l));
  const item = at >= 0 ? lines[at + 1] : undefined;
  if (!item) return undefined;
  const brackets = [...item.matchAll(/\(([^()]+)\)/g)].map((m) => m[1]).filter((b) => !/^by\b/i.test(b));
  const named = brackets.filter((b) => !/^\d+(\.\d+)?\s*(TB|GB|MB|years?|months?|days?)$/i.test(b)).pop();
  const app = (named ?? item.split(' (')[0]).split(':')[0];
  const name = app.replace(HAS_AMOUNT, '').trim().toUpperCase();
  return name || undefined;
}

/** The shop a gateway receipt is for: "Receipt from Golly Express [ref]", "Your payment to X #12", "X received your payment". */
function gatewayShop(subject: string, body: string) {
  const name = subject.match(/\b(?:receipt|payment|invoice)\s+(?:from|to|for)\s+(.+?)\s*(?:[[(#]|$)/i)?.[1] ?? body.match(/^(.+?)\s+received your payment/im)?.[1];
  return name?.trim().toUpperCase() || undefined;
}

/** The statement name for a sender we know; null for a ride or order (not a membership); undefined when we don't know it. */
function merchantFor(from: string, subject: string, body: string) {
  const domain = domainOf(from);
  if (/(^|\.)google\.com$/.test(domain)) {
    const product = GOOGLE_PRODUCTS.find(([re]) => re.test(subject) || re.test(body))?.[1];
    return product ?? (/googleplay/i.test(from) ? playItem(body) : undefined);
  }
  if (GATEWAYS.test(domain)) return gatewayShop(subject, body);
  const member = MEMBERSHIPS.find(([re]) => re.test(domain));
  if (member) return member[1].test(subject) || member[1].test(body) ? member[2] : null;
  return SENDERS.find(([re]) => re.test(domain))?.[1];
}

type Figure = { value: number; currency: string; line: number; rank: 0 | 1 | 2 };

/**
 * Every money figure in the text, ranked by the words just before it: 1 a total paid, 2 an
 * amount or price, 0 anything else (or a part of the total, a balance, a limit). A figure that
 * starts its line takes its words from the line above ("Amount paid" / "€4.31").
 */
function figures(text: string): Figure[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const out: Figure[] = [];
  lines.forEach((line, i) => {
    let end = 0;
    for (const m of line.matchAll(AMOUNT)) {
      const value = readNumber(m[2] ?? m[3]);
      const currency = codeFor(m[1] ?? m[4]);
      let label = line.slice(end, m.index);
      if (!end && !/[a-z]/i.test(label)) {
        let up = i - 1;
        while (up >= 0 && !lines[up]) up--;
        if (up >= 0 && !HAS_AMOUNT.test(lines[up])) label = lines[up];
      }
      end = (m.index ?? 0) + m[0].length;
      if (!currency) continue;
      const words = label.slice(-48).replace(/\([^)]*\)/g, ' ');
      const rank = NOT_PAID.test(words) ? 0 : TOTAL.test(words) ? 1 : NAMED.test(words) ? 2 : 0;
      out.push({ value, currency, line: i, rank });
    }
  });
  return out;
}

/**
 * The charge in a receipt's text: the first total paid, else the first amount or price, else
 * (`loose`, for senders we know) the first figure at all. A total of zero is no charge (a trial).
 */
function chargeIn(text: string, loose: boolean) {
  const all = figures(text);
  return all.find((f) => f.rank === 1) ?? all.find((f) => f.rank === 2) ?? (loose ? all.find((f) => f.value > 0) : undefined);
}

/** Whether a text names a charge at all (a total or an amount, even zero): how a stub text part is told from the real one. */
export const hasCharge = (text: string) => figures(text).some((f) => f.rank > 0);

const receiptSubject = (subject: string) => PAID.test(subject) && !NOT_A_CHARGE.test(subject);

/**
 * From the sender and subject alone: could this be a payment? (What decides whether a body is
 * fetched at all.) Bank alerts count whatever their subject ("Stanbic Bank Ghana").
 */
export function looksLikeReceipt(subject: string, from = ''): boolean {
  if (NOISE.test(domainOf(from))) return false;
  return isBankSender(from) || looksLikeBankAlert(subject) || receiptSubject(subject) || (MONEY_SUBJECT.test(subject) && !NOT_A_CHARGE.test(subject));
}

/**
 * Reads one email into a charge, or null when it isn't one. Known senders are named by their
 * statement name, gateways by the shop, Google Play by the app; other receipts keep the sender's
 * name (so repeats still group and go to Review), and need a figure named as the total or amount.
 */
export function parseEmail(e: Email): Transaction | null {
  if (NOISE.test(domainOf(e.from))) return null;
  // A trial starting (or cancelled) names the price after it: that isn't a charge yet.
  if (parseTrial(e)) return null;
  const known = merchantFor(e.from, e.subject, e.body);
  // A bank's alert (bank-alert.ts): a bank we know, or a sender that calls itself one (not a service we know).
  const sms = bankFor(e.from);
  const bank = sms !== undefined || (known === undefined && isBankSender(e.from));
  if (bank || looksLikeBankAlert(e.subject)) {
    const alert = readBankAlert(e, sms || undefined, sms === undefined);
    if (alert) return alert;
    // A bank we know isn't a shop: what its alert reader can't read isn't a receipt either.
    if (sms !== undefined || looksLikeBankAlert(e.subject) || (bank && !receiptSubject(e.subject))) return null;
  }
  const receipt = receiptSubject(e.subject) ? readReceipt(e, known) : null;
  if (receipt) return receipt;
  // Anyone else writing about money moving ("Your $25.00 transaction with AMAZON"): an alert, if it names your account or card.
  if (!bank && known === undefined && MONEY_SUBJECT.test(e.subject) && !NOT_A_CHARGE.test(e.subject)) return readBankAlert(e, undefined, true);
  return null;
}

/** A receipt or renewal as a charge: the shop (`known`, else the sender's name) and the total paid. */
function readReceipt(e: Email, known: string | null | undefined): Transaction | null {
  // null: a ride or order from an app whose membership we'd count, not a charge to keep.
  if (known === null) return null;
  const charge = chargeIn(e.body, !!known);
  if (!charge || !(charge.value > 0)) return null;
  const merchant = known ?? nameOf(e.from);
  if (!merchant) return null;
  const tx: Transaction = { amount: charge.value, currency: charge.currency, merchant, date: e.receivedAt.slice(0, 10), at: e.receivedAt, source: 'gmail' };
  // Yearly by the subject, or by the item and total lines: not by an upsell in the footer.
  const near = e.body.split(/\r?\n/).slice(Math.max(0, charge.line - 3), charge.line + 1).join('\n');
  if (YEARLY.test(e.subject) || YEARLY.test(near)) tx.yearly = true;
  return tx;
}

// A shop saying it gave money back: "A refund for your order … has been processed", "The order has
// been refunded to TOPUPlive Balance", "Your order … was automatically refunded", "We refunded $5.99".
const REFUNDED = /(\brefund\b[^.\n]{0,60}?\b(initiated|processed|issued|completed|approved|successful(ly)?|sent|on its way)\b|\b(been|was|were|automatically|we('ve| have)?|have)\s+refunded\b|\brefunded (to|back)\b|\byour refund\b|\brefund (for|of) your\b|rembours[ée]|remboursement (effectu|de votre))/i;
// …not a policy, an offer to refund or a refund turned down.
const NOT_REFUNDED = /(refund policy|request (a|your) refund|eligible for (a )?refund|non-?refundable|no refunds?\b|how to (get|request)|if you('d| would)? (like|want) a refund|refund request|\b(declined|denied|rejected)\b)/i;
// The order a refund is for: "your order auto6b09…", "Order #A12-345", "order number: 112-…".
const ORDER = /\border\b(?:\s+(?:no\.?|number|id))?\s*[:#]?\s*((?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{4,})/i;

/** From the sender and subject alone: could this be a refund? (What decides whether a body is fetched.) */
export const looksLikeRefund = (subject: string, from = '') => !NOISE.test(domainOf(from)) && /refund|rembours/i.test(subject) && !NOT_REFUNDED.test(subject);

/**
 * A shop's email saying it refunded you, or null. Named the way its receipts are (the sender we
 * know, else the sender's name), with the order number when it gives one, so the two emails a
 * shop can send about one refund count once. Banks aren't read here: theirs come as texts.
 */
export function parseRefund(e: Email): Refund | null {
  if (NOISE.test(domainOf(e.from)) || bankFor(e.from) !== undefined || isBankSender(e.from)) return null;
  const text = `${e.subject}\n${e.body.slice(0, 1200)}`;
  if (!REFUNDED.test(text) || NOT_REFUNDED.test(text)) return null;
  const merchant = merchantFor(e.from, e.subject, e.body) || nameOf(e.from);
  if (!merchant) return null;
  const order = e.body.match(ORDER)?.[1];
  const lines = e.body.split(/\r?\n/).map((l) => l.trim());
  const back = figures(e.body).find((f) => /refund|rembours/i.test(lines[f.line]));
  return { key: `${merchant}|${order ?? e.receivedAt.slice(0, 16)}`, at: e.receivedAt, merchant, ...(back ? { amount: back.value, currency: back.currency } : {}) };
}

// --- Free trials ------------------------------------------------------------------------------

// An email about a trial: "Your free trial has started", "7-day free trial", "trial ends on…".
const TRIAL = /(free trial|trial (period|membership|subscription|ends?|will end|expires?)|\d+[- ]?(day|week|month)s?[- ](free[- ])?trial|\b(days?|weeks?|months?) free\b|your trial|essai gratuit|p[ée]riode d'essai)/i;
// …that is yours: started, active, ending, or saying what you'll pay after it.
const YOURS = /(trial (has |is )?(started|begun|begins|activated|active)|you('ve| have) (started|begun|activated|signed up for|joined)|welcome to|thanks for (starting|joining|subscribing|signing up)|your (free )?trial (ends|will end|expires|is ending|period ends|is (now )?active)|trial ends (on|in|soon)|you('ll| will) be (charged|billed)|first (payment|charge|bill(ing)?)|billing (starts|begins|date)|will (start|begin|renew) on|after (your|the) (free )?trial|subscription confirmation|subscription starts)/i;
// An advert for one, not a trial you have.
const OFFER = /\b(start (your|a) (free )?trial|try (it |us )?(free|for free|\d)|get \d+ (days?|weeks?|months?) free|claim|limited time|special offer|% off|still time to|come back|we miss you)\b/i;
// A trial that is over (a receipt then says what was charged): not a notice.
const TRIAL_OVER = /(trial (has )?(ended|expired|is over|converted)|you('ve| have) been (charged|billed)|payment (was )?(successful|received)|thanks? (you )?for your (payment|purchase)|amount paid|total paid)/i;
const CANCELLED_TRIAL = /(trial (has been |was )?cancel+ed|cancel+ed your (free )?trial|you('ve| have) cancel+ed|(subscription|membership) (has been |was |is )?cancel+ed|won'?t be (charged|billed)|will not be (charged|billed)|cancellation (is )?confirmed)/i;

const MON = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?';
// "December 5, 2026", "Dec 5", "5 December 2026", "5th of Dec", "2026-12-05".
const DATE = new RegExp(`\\b(?:${MON}\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?|(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MON}(?:,?\\s+(\\d{4}))?|(\\d{4})-(\\d{2})-(\\d{2}))\\b`, 'gi');
const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
// The words before a date that make it the end of the trial (or the first charge)…
const ENDS_ON = /(end|expir|charg|bill|renew|start(s|ing)?\b|begin|first payment|until|through|after|from)/i;
// …and the ones that make it the day it began.
const BEGAN_ON = /(started|began|joined|signed up|activated|purchased|order date|date of purchase)\W*(on\W*)?$/i;
const LENGTH = /\b(\d+|one|two|three|seven|fourteen|thirty)[- ](day|week|month)s?[- ](free[- ])?trial|\b(\d+|one|two|three|seven|fourteen|thirty) (day|week|month)s? free\b/i;
const WORD_NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, seven: 7, fourteen: 14, thirty: 30 };

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

/** A date written in the text as a day; a date without a year is the next one on or after `from`. */
function dayOf(m: RegExpMatchArray, from: string): string | undefined {
  const iso = m[7] ? `${m[7]}-${m[8]}-${m[9]}` : undefined;
  if (iso) return Number.isNaN(Date.parse(iso)) ? undefined : iso;
  const month = MONTH_KEYS.indexOf((m[1] ?? m[5]).slice(0, 3).toLowerCase());
  const day = Number(m[2] ?? m[4]);
  const year = m[3] ?? m[6];
  if (month < 0 || day < 1 || day > 31) return undefined;
  const make = (y: number) => {
    const d = new Date(Date.UTC(y, month, day));
    return d.getUTCMonth() === month ? isoDay(d) : undefined;
  };
  const y0 = Number(from.slice(0, 4));
  if (year) return make(Number(year));
  const same = make(y0);
  return same && same >= from ? same : make(y0 + 1);
}

/** The day the trial ends, from a date the text ties to its end; else its length from the day the email came. */
function trialEnd(text: string, received: string): string | undefined {
  for (const m of text.matchAll(DATE)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 80), m.index);
    if (BEGAN_ON.test(before) || !ENDS_ON.test(before)) continue;
    const day = dayOf(m, received);
    if (day && day > received) return day;
  }
  const len = text.match(LENGTH);
  if (!len) return undefined;
  const n = Number(len[1] ?? len[4]) || WORD_NUMBERS[(len[1] ?? len[4]).toLowerCase()];
  const unit = (len[2] ?? len[5]).toLowerCase();
  const d = new Date(received + 'T00:00:00Z');
  if (unit === 'month') d.setUTCMonth(d.getUTCMonth() + n);
  else d.setUTCDate(d.getUTCDate() + n * (unit === 'week' ? 7 : 1));
  return isoDay(d);
}

/** The app a store's trial email is for: "Your free trial of Calm has started", "App: Calm". */
function storeApp(subject: string, body: string) {
  const named = (s: string) => s.match(/\btrial (?:of|for) (.+?)(?:\s+(?:has|is|will|starts?|started|ends?)\b|[.!,:]|$)/im)?.[1];
  const line = body.match(/^\s*(?:app|subscription)\s*:?[ \t]*(\S.*)$/im)?.[1] ?? body.match(/^\s*app\s*$\s*^\s*(\S.*)$/im)?.[1];
  const name = (named(subject) ?? named(body) ?? line ?? playItem(body))?.split(/\s+\(|:/)[0].trim();
  return name ? name.toUpperCase() : undefined;
}

/** From the sender and subject alone: could this be about a free trial? (What decides whether a body is fetched.) */
export const looksLikeTrial = (subject: string, from = '') => !NOISE.test(domainOf(from)) && /trial|essai|subscription confirmation/i.test(subject) && !OFFER.test(subject);

/**
 * An email about a free trial you have, or null: the service (named the way its receipts are, or
 * the app for Google Play and Apple), the day it ends (the first charge) and the price after it
 * when the email says. A cancelled trial comes back with `cancelled`. Adverts for a trial, receipts
 * after one and bank mail are not trials.
 */
export function parseTrial(e: Email): Trial | null {
  if (NOISE.test(domainOf(e.from)) || bankFor(e.from) !== undefined || isBankSender(e.from)) return null;
  const text = `${e.subject}\n${e.body.slice(0, 2400)}`;
  if (!TRIAL.test(text) || OFFER.test(e.subject)) return null;
  const domain = domainOf(e.from);
  const store = /(^|\.)(google|apple)\.com$/.test(domain);
  const known = merchantFor(e.from, e.subject, e.body);
  const merchant = (store ? storeApp(e.subject, e.body) : undefined) ?? (known === null ? undefined : known) ?? (store ? undefined : nameOf(e.from));
  if (!merchant) return null;
  const received = e.receivedAt.slice(0, 10);
  if (CANCELLED_TRIAL.test(text)) return { key: `${merchant}|cancelled|${received}`, at: e.receivedAt, merchant, cancelled: true };
  if (TRIAL_OVER.test(text) || !YOURS.test(text)) return null;
  const ends = trialEnd(text, received);
  if (!ends) return null;
  const lines = e.body.split(/\r?\n/).map((l) => l.trim());
  const all = figures(e.body).filter((f) => f.value > 0);
  const after = all.find((f) => /(after|then|charg|bill|renew|price|per\b|a (month|year)|\/\s?(mo|month|yr|year)|monthly|yearly|annual|start)/i.test(lines[f.line])) ?? all[0];
  const near = after ? lines.slice(Math.max(0, after.line - 1), after.line + 2).join('\n') : '';
  return {
    key: `${merchant}|${ends}`,
    at: e.receivedAt,
    merchant,
    ends,
    ...(after ? { amount: after.value, currency: after.currency } : {}),
    ...(YEARLY.test(near) ? { yearly: true } : {}),
  };
}

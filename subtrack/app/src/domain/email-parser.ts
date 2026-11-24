import { codeFor, MARK_SOURCE, readNumber } from './currency.ts';
import { looksLikeBankAlert, parseBankAlert } from './bank-alert.ts';
import type { Transaction } from './types';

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
  [/notion\.so$/, 'NOTION'],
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

/** A paid receipt or renewal: the words a charge email uses. */
// French alongside English: reçu, facture, paiement, payé, renouvelé, abonnement, commande.
const PAID = /(receipt|invoice|payment|paid|charged|renew(ed|al)|subscription|your order|billing|membership|re[çc]u|facture|paiement|pay[ée]|renouvel|abonnement|votre commande)/i;
/** Not a charge: refunds, failures, reminders before a charge, trials and offers. */
const NOT_A_CHARGE = /(refund|fail|declin|unsuccessful|problem with|update your payment|expir|will renew|upcoming|reminder|trial (ends|is ending)|offer|% off|save \d|deal|rembours|[ée]chec|refus|rappel|essai gratuit|offre)/i;

const YEARLY = /\b(12 months|annual(ly)?|yearly|per year|1 year|\/ ?y(ea)?r)\b/i;

// A money figure next to its currency, either way round ("GH₵ 25.00", "$7.99", "£4.99", "12,99 €", "1,250.00 GHS"),
// in either number style ("1,234.56" or "1.234,56").
const NUM = '\\d{1,3}(?:[,.\\u00a0\\u202f]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?';
const AMOUNT = new RegExp(`(${MARK_SOURCE})\\s?(${NUM})(?!\\d)|(?<![\\d,.])(${NUM})\\s?(${MARK_SOURCE})(?![A-Za-z])`, 'gi');

const domainOf = (from: string) => (from.match(/@([\w.-]+)/)?.[1] ?? '').toLowerCase();
/** "Netflix <info@account.netflix.com>" → "NETFLIX". */
const nameOf = (from: string) =>
  from
    .replace(/<.*>/, '')
    .replace(/["']/g, '')
    .trim()
    .toUpperCase();

function merchantFor(from: string, subject: string, body: string) {
  const domain = domainOf(from);
  if (/(^|\.)google\.com$/.test(domain)) return GOOGLE_PRODUCTS.find(([re]) => re.test(subject) || re.test(body))?.[1];
  const member = MEMBERSHIPS.find(([re]) => re.test(domain));
  if (member) return member[1].test(subject) || member[1].test(body) ? member[2] : null;
  return SENDERS.find(([re]) => re.test(domain))?.[1];
}

/** The amount charged: a total or amount line first, else the first money figure that isn't zero. */
function amountIn(text: string) {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const pick = (l: string) => {
    for (const m of l.matchAll(AMOUNT)) {
      const value = readNumber(m[2] ?? m[3]);
      const currency = codeFor(m[1] ?? m[4]);
      if (value > 0 && currency) return { value, currency };
    }
    return undefined;
  };
  for (const l of lines) if (/(total|amount|charged|paid|price)/i.test(l) && !/(subtotal|tax|vat|discount)/i.test(l)) {
    const a = pick(l);
    if (a) return a;
  }
  for (const l of lines) {
    const a = pick(l);
    if (a) return a;
  }
  return undefined;
}

/**
 * Reads one email into a charge, or null when it isn't one. Known senders are named by their
 * statement name; other receipts keep the sender's name, so repeats still group and go to Review.
 */
/** From the subject alone: could this be a receipt? (What decides whether a body is fetched at all.) */
export const looksLikeReceipt = (subject: string) => looksLikeBankAlert(subject) || (PAID.test(subject) && !NOT_A_CHARGE.test(subject));

export function parseEmail(e: Email): Transaction | null {
  // A bank's debit alert (bank-alert.ts): read by its labelled lines, not as a shop receipt.
  if (looksLikeBankAlert(e.subject)) return parseBankAlert(e);
  if (!looksLikeReceipt(e.subject)) return null;
  const amount = amountIn(`${e.subject}\n${e.body}`);
  if (!amount) return null;
  const known = merchantFor(e.from, e.subject, e.body);
  // null: a ride or order from an app whose membership we'd count, not a charge to keep.
  if (known === null) return null;
  const merchant = known ?? nameOf(e.from);
  if (!merchant) return null;
  const tx: Transaction = { amount: amount.value, currency: amount.currency, merchant, date: e.receivedAt.slice(0, 10), at: e.receivedAt, source: 'gmail' };
  if (YEARLY.test(e.subject) || YEARLY.test(e.body)) tx.yearly = true;
  return tx;
}

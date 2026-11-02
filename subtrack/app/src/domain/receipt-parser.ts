import type { Cycle } from './types';

/** One field read off a receipt, with the exact line it came from (shown as evidence). */
export type Found<T> = { value: T; from: string };

export type ReceiptFields = {
  service?: Found<string>;
  plan?: Found<string>;
  amount?: Found<number>;
  currency?: 'GHS' | 'USD';
  cycle?: Found<Cycle>;
  nextCharge?: Found<string>; // ISO date
  card?: Found<string>; // last four digits
};

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const lines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

function isoFrom(d: string, m: string, y: string) {
  const mi = MONTHS.indexOf(m.slice(0, 3).toLowerCase());
  if (mi < 0) return null;
  return `${y.length === 2 ? '20' + y : y}-${String(mi + 1).padStart(2, '0')}-${d.padStart(2, '0')}`;
}

/**
 * Reads the fields we need from OCR'd receipt text. `known` is the brand catalogue
 * (names), used to recognise the service; anything not found stays undefined so the
 * UI can ask instead of guessing.
 */
export function parseReceipt(text: string, known: string[]): ReceiptFields {
  const ls = lines(text);
  const out: ReceiptFields = {};

  for (const l of ls) {
    if (!out.service) {
      // Lookarounds, not \b: a word boundary never matches after a symbol, so "iCloud+" would be missed.
      const name = known.find((k) => new RegExp(`(?<![\\w+])${k.split(' ')[0].replace(/[+]/g, '\\+')}(?![\\w+])`, 'i').test(l));
      if (name) out.service = { value: name, from: l };
    }
    if (!out.plan) {
      const p = l.match(/\b(premium|plus|pro|super|standard|basic|individual|family|student)\b.*$/i);
      if (p && !/total|amount|subtotal/i.test(l)) out.plan = { value: p[0].trim(), from: l };
    }
    if (!out.amount && /(total|amount|charged|price|paid)/i.test(l)) {
      const a = l.match(/(GHS|GH₵|GHC|USD|\$)\s?([\d,]+(?:\.\d{1,2})?)/i);
      if (a) {
        out.amount = { value: Number(a[2].replace(/,/g, '')), from: l };
        out.currency = /usd|\$/i.test(a[1]) ? 'USD' : 'GHS';
      }
    }
    if (!out.cycle) {
      if (/\b(per month|monthly|\/ ?mo(nth)?|every month)\b/i.test(l)) out.cycle = { value: 'monthly', from: l };
      else if (/\b(per year|yearly|annual(ly)?|\/ ?yr|every year)\b/i.test(l)) out.cycle = { value: 'yearly', from: l };
      else if (/\b(per week|weekly|every week)\b/i.test(l)) out.cycle = { value: 'weekly', from: l };
    }
    if (!out.nextCharge && /(next (billing|payment|charge)|renews?( on)?|billing date)/i.test(l) && !/^billing date/i.test(l)) {
      const d = l.match(/(\d{1,2})\s+([A-Za-z]{3,9})\.?\s+(\d{2,4})/);
      const iso = d && isoFrom(d[1], d[2], d[3]);
      if (iso) out.nextCharge = { value: iso, from: l };
    }
    if (!out.card) {
      const c = l.match(/(visa|mastercard|card)[^\d]{0,20}(\d{4})\b/i);
      if (c) out.card = { value: c[2], from: l };
    }
  }

  // "Next billing" implies a renewing plan; default the cycle only when it's evidenced.
  if (!out.cycle && out.nextCharge) out.cycle = { value: 'monthly', from: out.nextCharge.from };
  return out;
}

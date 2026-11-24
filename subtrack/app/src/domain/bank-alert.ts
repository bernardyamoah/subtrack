import { codeFor, MARK_SOURCE, readNumber } from './currency.ts';
import type { Email } from './email-parser';
import type { Transaction } from './types';

// Bank alert emails: the "Transaction Notification" a bank sends for every debit. On an iPhone, where texts
// can't be read, these are the payment feed. Banks lay them out as "Label : value" lines (GTBank's GeNS:
// "Description : …", "Amount : GHS 101", "Value Date : 2026-11-23"), so the reader goes by labels, not by bank.

/** The subjects banks give these alerts. */
const ALERT_SUBJECT = /(transaction (notification|alert)|debit (alert|notification|transaction)|account (activity|alert)|e-?alert|gens)/i;
/** The alert is for money going out. */
const DEBIT = /(\bdebit transaction\b|a debit\b|debit alert|has been debited|was debited|\bdebited\b|\btype\s*:\s*(debit|dr)\b)/i;
const CREDIT = /(\bcredit transaction\b|a credit\b|credit alert|has been credited|was credited|\btype\s*:\s*(credit|cr)\b)/i;

const NUM = '\\d{1,3}(?:,\\d{3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?';
const MONEY = new RegExp(`(${MARK_SOURCE})\\s?(${NUM})(?!\\d)|(?<![\\d,.])(${NUM})\\s?(${MARK_SOURCE})(?![A-Za-z])`, 'i');
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export const looksLikeBankAlert = (subject: string) => ALERT_SUBJECT.test(subject);

/** "Label : value" lines, keyed by the label in lower case. */
function fields(body: string) {
  const out = new Map<string, string>();
  for (const line of body.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z][A-Za-z .()/]{1,40}?)\s*:\s*(.*?)\s*$/);
    if (m && !out.has(m[1].toLowerCase().trim())) out.set(m[1].toLowerCase().trim(), m[2]);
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
  const text = raw.match(/\b(\d{1,2})[-\s]([A-Za-z]{3})[-\s](\d{2,4})\b/);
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
 * Who the money went to, from the alert's description. Banks pad it with references
 * ("CREDIT WALLET-233539969662/100000522001/123 REF:2010…"): money sent to a mobile-money
 * wallet is named as such, anything else keeps its words before the first reference.
 */
export function payeeOf(description: string): string | undefined {
  const d = description.trim();
  if (!d) return undefined;
  if (/\b(credit wallet|wallet (top ?up|load)|momo|mobile money)\b/i.test(d)) return 'MOBILE MONEY TRANSFER';
  const name = d
    .split(/\bREF\b|[/|]/i)[0]
    .replace(/[-:]?\s*\+?\d{6,}.*$/, '')
    .replace(/(\s+\d+)+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
  return name.length >= 2 && /[A-Z]/.test(name) ? name : undefined;
}

/** One bank alert email as a debit, or null: not an alert, money coming in, or no amount. */
export function parseBankAlert(e: Email): Transaction | null {
  if (!looksLikeBankAlert(e.subject)) return null;
  const text = `${e.subject}\n${e.body}`;
  if (!DEBIT.test(text) || (CREDIT.test(text) && !/debit transaction occurred/i.test(text))) return null;
  const f = fields(e.body);
  const amountLine = first(f, ['amount', 'transaction amount', 'amount debited', 'debit amount', 'amt']) ?? '';
  // Only the labelled amount: the first figure in the email could be the balance.
  const m = amountLine.match(MONEY);
  if (!m) return null;
  const value = readNumber(m[2] ?? m[3]);
  const currency = codeFor(m[1] ?? m[4]);
  if (!(value > 0) || !currency) return null;
  const description = first(f, ['description', 'narration', 'details', 'transaction details', 'remarks', 'beneficiary', 'merchant']) ?? '';
  const date = isoDate(first(f, ['value date', 'transaction date', 'date', 'posting date'])) ?? e.receivedAt.slice(0, 10);
  const reference = first(f, ['document number', 'reference', 'reference number', 'transaction reference', 'ref'])?.replace(/\s/g, '');
  return {
    amount: value,
    currency,
    merchant: payeeOf(description) ?? 'BANK PAYMENT',
    date,
    at: e.receivedAt,
    source: 'gmail',
    ...(reference ? { reference } : {}),
  };
}

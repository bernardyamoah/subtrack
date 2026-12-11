import type { Subscription } from './types';

type Charge = { date: string; amount: number };
// Reminders are a phone setting, not data about your subscriptions, so they aren't exported.
export type ExportData = { subscriptions: Subscription[]; history: Record<string, Charge[]> };

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One row per subscription, in the columns a spreadsheet user expects. */
export function toCsv({ subscriptions }: ExportData) {
  const head = ['Name', 'Amount (GHS)', 'Repeats', 'Next charge', 'Paid from', 'Category'];
  const rows = subscriptions.map((s) => [s.name, s.amount, s.cycle, s.nextCharge, s.sourceLabel, s.category]);
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

/** One row per payment, oldest first. */
export function spendingCsv(list: { date: string; name: string; amount: number; charged?: number; share?: number; category: string; source: string; note?: string }[], label: (category: string) => string) {
  const head = ['Date', 'Paid to', 'Amount (GHS)', 'Your share', 'Category', 'Paid from', 'Note'];
  // The full amount charged (counted() swaps a split payment's amount for the share), then the share when split.
  const rows = [...list].sort((a, b) => a.date.localeCompare(b.date)).map((e) => [e.date, e.name, e.share !== undefined ? (e.charged ?? e.amount) : e.amount, e.share ?? '', label(e.category), e.source, e.note ?? '']);
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

/** Everything, structured: subscriptions with their charge history. */
export function toJson({ subscriptions, history }: ExportData) {
  return JSON.stringify({ exportedFrom: 'subtrack', subscriptions: subscriptions.map((s) => ({ ...s, charges: history[s.id] ?? [] })) }, null, 2);
}

export type Range = 'year' | '12m' | 'all';
/** Whether a day (ISO) is in the export's range: this calendar year, the 12 months up to today, or ever. */
export const inRange = (date: string, range: Range, today: string) =>
  range === 'all' || (range === 'year' ? date.slice(0, 4) === today.slice(0, 4) : date > `${Number(today.slice(0, 4)) - 1}${today.slice(4)}` && date <= today);

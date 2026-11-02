import type { Expense } from './spending';

// What the AI sorter is told about a place besides its name: a rough pattern, never exact
// amounts or dates ("4 payments, about monthly, usually GHS 50-100, paid by MoMo").

const BANDS = [20, 50, 100, 200, 500, 1000];

/** "under GHS 20", "GHS 50-100", "over GHS 1000". */
export function band(amount: number) {
  const i = BANDS.findIndex((b) => amount < b);
  if (i === 0) return `under GHS ${BANDS[0]}`;
  if (i < 0) return `over GHS ${BANDS[BANDS.length - 1]}`;
  return `GHS ${BANDS[i - 1]}-${BANDS[i]}`;
}

const DAY = 86_400_000;

export function hintFor(items: Pick<Expense, 'date' | 'amount' | 'source'>[]) {
  const n = items.length;
  const amounts = items.map((e) => e.amount).sort((a, b) => a - b);
  const typical = amounts[Math.floor(n / 2)];
  const dates = items.map((e) => Date.parse(e.date)).sort((a, b) => a - b);
  const gaps = dates.slice(1).map((d, i) => (d - dates[i]) / DAY).sort((a, b) => a - b);
  const gap = gaps[Math.floor(gaps.length / 2)];
  const how = n < 2 ? 'once' : gap <= 10 ? 'about weekly' : gap <= 40 ? 'about monthly' : 'now and then';
  const paid = items[0].source === 'mtnmomo' || items[0].source === 'telecelcash' || items[0].source === 'atmoney' ? 'MoMo' : 'card';
  return `${n} payment${n === 1 ? '' : 's'}, ${how}, ${n > 1 ? 'usually ' : ''}${band(typical)}, paid by ${paid}`;
}

/**
 * The note you typed when paying ("Reference: rent nov"), when it's real words: the best clue
 * a text holds. Numbers, codes and single letters are dropped; nothing else of the text is used.
 */
export function noteOf(body: string): string | undefined {
  const m = body.match(/\bref(?:erence)?\s*[:.]\s*([A-Za-z][A-Za-z ]{1,40}?)\s*(?:[.,]|transaction|financial|$)/i);
  const note = m?.[1].trim().toLowerCase();
  if (!note || note.length < 3 || /^(n\/?a|none|null|ref|payment|momo|transfer|fee)$/.test(note)) return undefined;
  return note;
}

/** The hint plus up to two distinct notes, kept short for the relay. */
export function withNotes(hint: string, notes: (string | undefined)[]) {
  const distinct = [...new Set(notes.filter((n): n is string => !!n))].slice(0, 2);
  return (distinct.length ? `${hint}, note ${distinct.join(', ')}` : hint).slice(0, 90);
}

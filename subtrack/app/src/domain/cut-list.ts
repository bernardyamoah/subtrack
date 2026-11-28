import { priceRise, type PriceRise } from './history.ts';
import { monthlyEquivalent } from './money.ts';
import type { Subscription } from './types.ts';

// The cut list (Insights › Worth a look): plans worth a second look, from what the app already
// knows. Pure; tested in node.

/**
 * - overlap: two or more plans that do the same job (streaming, music, cloud storage, AI assistants).
 *   `yearly` is what they cost together in a year; `upTo` what keeping only the cheapest saves.
 * - rise: a plan's price went up (its own charges say so).
 * - quiet: a plan read from your texts or mail whose charges stopped coming: no charge for two
 *   cycles. Maybe cancelled already, or paid some other way now.
 */
export type Cut =
  | { kind: 'overlap'; key: string; category: Subscription['category']; subs: Subscription[]; monthly: number; yearly: number; upTo: number }
  | { kind: 'rise'; key: string; sub: Subscription; rise: PriceRise }
  | { kind: 'quiet'; key: string; sub: Subscription; lastCharge: string };

/** Categories where two plans usually mean one too many. Internet and data aren't: a phone bundle and home broadband both make sense. */
const OVERLAPS: Subscription['category'][] = ['streaming', 'music', 'cloud', 'ai-work'];
/** AI and work is broad (Figma isn't Notion): there, only the chat assistants overlap. */
const AI_ASSISTANTS = new Set(['chatgpt', 'claude', 'perplexity', 'gemini']);
const doesTheJob = (s: Subscription, category: Subscription['category']) => s.category === category && (category !== 'ai-work' || AI_ASSISTANTS.has(s.brand));
const DAY_MS = 86_400_000;
const CYCLE_DAYS: Record<Subscription['cycle'], number> = { weekly: 7, monthly: 31, yearly: 366 };
const round = (n: number) => Math.round(n * 100) / 100;

/** What cancelling a plan saves in a year. */
export const yearlySaving = (s: Subscription) => round(monthlyEquivalent(s) * 12);

/** The cut list, biggest saving first: overlaps, then price rises, then plans that went quiet. */
export function cutList(subs: Subscription[], today: string): Cut[] {
  const overlaps: Cut[] = [];
  for (const category of OVERLAPS) {
    const same = subs.filter((s) => doesTheJob(s, category)).sort((a, b) => monthlyEquivalent(b) - monthlyEquivalent(a));
    if (same.length < 2) continue;
    const monthly = round(same.reduce((n, s) => n + monthlyEquivalent(s), 0));
    const cheapest = Math.min(...same.map(monthlyEquivalent));
    overlaps.push({ kind: 'overlap', key: `overlap-${category}`, category, subs: same, monthly, yearly: round(monthly * 12), upTo: round((monthly - cheapest) * 12) });
  }
  overlaps.sort((a, b) => (b as { upTo: number }).upTo - (a as { upTo: number }).upTo);

  const rises: Cut[] = subs.flatMap((s) => {
    const rise = priceRise(s);
    return rise ? [{ kind: 'rise' as const, key: `rise-${s.id}`, sub: s, rise }] : [];
  });

  const quiet: Cut[] = subs.flatMap((s) => {
    const last = s.charges?.at(-1)?.date;
    if (!last) return [];
    const gone = (Date.parse(today) - Date.parse(last)) / DAY_MS;
    return gone > 2 * CYCLE_DAYS[s.cycle] ? [{ kind: 'quiet' as const, key: `quiet-${s.id}`, sub: s, lastCharge: last }] : [];
  });

  return [...overlaps, ...rises, ...quiet];
}

/** "3 streaming plans", "2 music plans", "2 AI assistants". */
export function overlapTitle(category: Subscription['category'], count: number): string {
  const noun = category === 'ai-work' ? 'AI assistants' : category === 'cloud' ? 'cloud storage plans' : `${category} plans`;
  return `${count} ${noun}`;
}

/** "Netflix, Showmax and Prime Video". */
export const namesOf = (subs: Subscription[]) => subs.map((s) => s.name).join(', ').replace(/, ([^,]*)$/, ' and $1');

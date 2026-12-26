import 'expo-sqlite/localStorage/install';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getSettings } from '@/data/settings';
import { categoryList, fileExpense, useSpending } from '@/data/spending';
import { prunePending, useData, type Pending } from '@/data/store';
import { band, hintFor, noteOf } from '@/domain/ai-hint';
import { parseSms } from '@/domain/sms-parser';
import { idFor, isGateway, legacyId, TO_SORT, type Expense } from '@/domain/spending';

// Asks the AI relay (subtrack/ai-relay, Cloudflare) for help, only after you said yes ("Use AI"
// in Settings). What's sent: place names with a rough pattern and your payment notes, or an
// email's sender and subject. Never texts, email bodies, exact amounts, balances or people.
// The relay holds the TypeSafe key; the app never has it.

const RELAY = 'https://subtrack-ai.bernardyamoah2016.workers.dev';

export type AiPick = { place: string; category: string | null; confidence: number };

async function post<T>(path: string, body: unknown): Promise<T | null> {
  try {
    const res = await fetch(`${RELAY}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Which category each place is in. Null when the relay can't be reached or turns the request down. */
export async function askAi(places: { name: string; hint: string }[], categories: { id: string; label: string }[]): Promise<AiPick[] | null> {
  return (await post<{ picks: AiPick[] }>('/sort', { places, categories }))?.picks ?? null;
}

/** The chance each item is a plan that renews (texts: merchant + pattern; emails: sender + subject). */
async function askPlans(kind: 'text' | 'email', items: { name: string; hint?: string }[]) {
  return (await post<{ answers: { name: string; yes: number | null }[] }>('/plans', { kind, items }))?.answers ?? null;
}

// --- What's already been asked, and what came back -------------------------------------------

type AiState = {
  /** Places already sent for a category (by merchant), so a scan never asks twice. */
  asked: string[];
  /** The AI's guess for places it wasn't sure enough to file: shown first on To sort. */
  suggest: Record<string, string>;
  /** Review cards already checked for "is this a plan?". */
  screened: string[];
};

const blank = (): AiState => ({ asked: [], suggest: {}, screened: [] });

const useAiStore = create<AiState>()(persist(blank, { name: 'subtrack.ai', storage: createJSONStorage(() => globalThis.localStorage) }));
export const useAiSuggest = () => useAiStore((s) => s.suggest);
const ai = () => useAiStore.getState();

/** Settings → Wipe data: the place names sent to the AI, and what it answered. */
export const wipeAi = () => useAiStore.setState(blank());

/** How sure the AI must be to file a place on its own, and to show its guess at all. */
export const SURE = 0.5;
export const GUESS = 0.25;
// Below these, an unknown repeat (text) or receipt (email) isn't a plan: it never reaches Review.
const NOT_A_PLAN = { text: 0.25, email: 0.3 };
const NOT_ASKED = new Set([TO_SORT, 'subscriptions', 'cash', 'fees']);

/**
 * Files what's waiting in To sort with the AI, in the background after a scan: confident picks
 * are filed (with a rule, like a tap), the rest are kept as suggestions for To sort. Each place
 * is asked once. Returns how many places it filed.
 */
export async function autoSortWithAi(notes: Map<string, string | undefined> = new Map()) {
  if (!getSettings().aiSortOk) return 0;
  const waiting = useSpending.getState().expenses.filter((e) => e.category === TO_SORT && !e.edited && !e.refunded && e.merchant && !isGateway(e.merchant));
  const by = new Map<string, Expense[]>();
  for (const e of waiting) if (!ai().asked.includes(e.merchant!)) by.set(e.merchant!, [...(by.get(e.merchant!) ?? []), e]);
  if (!by.size) return 0;
  const places = [...by.entries()].slice(0, 60);
  const choices = categoryList().filter((k) => !NOT_ASKED.has(k.id)).map((k) => ({ id: k.id, label: k.label }));
  const picks = await askAi(
    places.map(([name, items]) => {
      const typed = [...new Set(items.map((e) => notes.get(e.id)).filter(Boolean))].slice(0, 2);
      return { name, hint: (typed.length ? `${hintFor(items)}, note ${typed.join(', ')}` : hintFor(items)).slice(0, 90) };
    }),
    choices,
  );
  if (!picks) return 0;
  const ids = new Set(choices.map((k) => k.id));
  let filed = 0;
  const suggest = { ...ai().suggest };
  for (const x of picks) {
    if (!x.category || !ids.has(x.category) || x.category === 'other') continue;
    const items = by.get(x.place);
    if (x.confidence >= SURE && items) {
      fileExpense(items[0].id, x.category, true);
      filed++;
    } else if (x.confidence >= GUESS) suggest[x.place] = x.category;
  }
  useAiStore.setState({ asked: [...new Set([...ai().asked, ...places.map(([name]) => name)])], suggest });
  return filed;
}

/** Your payment notes ("Reference: rent nov") by entry id: the one part of a text the sorter may use. */
export function notesFrom(messages: { sender: string; body: string; receivedAt: string }[]) {
  const notes = new Map<string, string | undefined>();
  for (const m of messages) {
    const t = parseSms(m.sender, m.body, m.receivedAt);
    if (t) for (const k of [idFor(t), legacyId(idFor(t))]) if (!notes.has(k)) notes.set(k, noteOf(m.body));
  }
  return notes;
}

/** After a scan: sort new places, then screen new Review cards. Quietly does nothing when AI is off or unreachable. */
export async function aiAfterScan(messages: { sender: string; body: string; receivedAt: string }[] = []) {
  await autoSortWithAi(notesFrom(messages)).catch(() => 0);
  await screenPendingWithAi().catch(() => 0);
}

/** Remembers places asked from the sort screen too, with its suggestions. */
export function noteAsked(places: string[], suggest: Record<string, string>) {
  useAiStore.setState({ asked: [...new Set([...ai().asked, ...places])], suggest: { ...ai().suggest, ...suggest } });
}

/** A rough pattern for a Review card's charges ("3 payments, about monthly, usually GHS 50-100"). */
const cardHint = (p: Pending) =>
  p.charges?.length ? hintFor(p.charges.map((c) => ({ date: c.date, amount: c.amount, source: p.source === 'gmail' ? 'stanbic' : p.source }))).replace(/, paid by \w+$/, '') : `about ${band(p.amount)}`;

/**
 * Asks "is this a plan that renews?" about Review cards for unknown names (named services are
 * left alone), and drops the clear no's. Texts send the name and pattern; emails the sender and
 * subject. Each card is asked once.
 */
export async function screenPendingWithAi() {
  if (!getSettings().aiSortOk) return 0;
  const fresh = useData.getState().pending.filter((p) => p.brand === 'custom' && !ai().screened.includes(p.id));
  if (!fresh.length) return 0;
  const texts = fresh.filter((p) => p.source !== 'gmail').slice(0, 60);
  const emails = fresh.filter((p) => p.source === 'gmail' && p.evidence.text).slice(0, 60);
  const no = new Set<string>();
  const done: string[] = [];
  if (texts.length) {
    const r = await askPlans('text', texts.map((p) => ({ name: p.name.toUpperCase().replace(/[^A-Z0-9 &'.,*/-]/g, '').slice(0, 60), hint: cardHint(p).slice(0, 90) })));
    r?.forEach((a, i) => {
      done.push(texts[i].id);
      if (a.yes !== null && a.yes < NOT_A_PLAN.text) no.add(texts[i].id);
    });
  }
  if (emails.length && getSettings().aiSortOk) {
    const r = await askPlans('email', emails.map((p) => ({ name: p.name.slice(0, 120), hint: p.evidence.text.replace(/[\u0000-\u001f<>]/g, ' ').slice(0, 120) })));
    r?.forEach((a, i) => {
      done.push(emails[i].id);
      if (a.yes !== null && a.yes < NOT_A_PLAN.email) no.add(emails[i].id);
    });
  }
  useAiStore.setState({ screened: [...new Set([...ai().screened, ...done])] });
  if (no.size) prunePending((p) => !no.has(p.id));
  return no.size;
}

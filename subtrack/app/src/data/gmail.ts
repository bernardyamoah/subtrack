import 'expo-sqlite/localStorage/install';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { isKnownService } from '@/data/brands';
import { screenPendingWithAi } from '@/data/ai-sort';
import { accessToken, forgetToken, signIn, signOut, type SignInResult } from '@/data/gmail-auth';
import { identify, pendingFor } from '@/data/review-items';
import { sampleMail } from '@/data/sample-email';
import { addPending, mergeCharges, useData, type Pending } from '@/data/store';
import { getToday } from '@/data/today';
import { parseEmail, type Email } from '@/domain/email-parser';
import { scanMail } from '@/domain/scan';
import type { Detection, Subscription } from '@/domain/types';

// Gmail, read on the phone: receipt emails are fetched straight from Google to this device,
// read for the amount, shop and date, and never stored or sent anywhere else.

/** A service the last check found in your email; `key` is what the switch in Settings turns off. */
export type MailFind = { key: string; brand: string; name: string };

/** One connected Google account. `signedOut`: Google wants it to sign in again (in testing, after 7 days). */
export type MailAccount = { email: string; signedOut: boolean; lastCheckedAt: string | null };

type GmailState = {
  accounts: MailAccount[];
  found: MailFind[];
  /** Services you switched off: their receipts are passed over. */
  off: string[];
};

const blank = (): GmailState => ({ accounts: [], found: [], off: [] });

export const useGmailStore = create<GmailState>()(
  persist(blank, {
    name: 'subtrack.gmail',
    version: 1,
    storage: createJSONStorage(() => globalThis.localStorage),
    // v0 held one account.
    migrate: (saved, version) => {
      const old = saved as Partial<GmailState> & { email?: string | null; signedOut?: boolean; lastCheckedAt?: string | null };
      if (version < 1) return { found: old.found ?? [], off: old.off ?? [], accounts: old.email ? [{ email: old.email, signedOut: !!old.signedOut, lastCheckedAt: old.lastCheckedAt ?? null }] : [] };
      return old as GmailState;
    },
  }),
);

export const useGmail = () => useGmailStore();
const get = () => useGmailStore.getState();
const set = (patch: Partial<GmailState>) => useGmailStore.setState(patch);
const patchAccount = (email: string, patch: Partial<MailAccount>) => set({ accounts: get().accounts.map((a) => (a.email === email ? { ...a, ...patch } : a)) });

export const isGmailConnected = () => get().accounts.length > 0;
export const setServiceOn = (key: string, on: boolean) => set({ off: on ? get().off.filter((k) => k !== key) : [...new Set([...get().off, key])] });
/** When every signed-in account was last checked (the oldest), or null if one never has. */
export function lastChecked(accounts: MailAccount[]) {
  const times = accounts.filter((a) => !a.signedOut).map((a) => a.lastCheckedAt);
  if (!times.length || times.some((t) => !t)) return null;
  return (times as string[]).reduce((x, y) => (x < y ? x : y));
}

/** Google's sign-in: adds an account, or signs one back in. Nothing is read yet. */
export async function connectGmail(): Promise<SignInResult> {
  const r = await signIn();
  if (typeof r === 'object') {
    const have = get().accounts.some((a) => a.email === r.email);
    if (have) patchAccount(r.email, { signedOut: false });
    else set({ accounts: [...get().accounts, { email: r.email, signedOut: false, lastCheckedAt: null }] });
  }
  return r;
}

/** Removes one account (its permission goes back to Google). Plans already saved stay. */
export async function removeAccount(email: string) {
  await signOut(email);
  set({ accounts: get().accounts.filter((a) => a.email !== email) });
  if (!get().accounts.length) set(blank());
  cache = null;
}

export async function disconnectGmail() {
  await Promise.all(get().accounts.map((a) => signOut(a.email)));
  cache = null;
  set(blank());
}

// --- Reading ------------------------------------------------------------------------------

const API = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
// Receipts and renewals from the last year; chats and marketing tabs are never opened.
const QUERY = 'newer_than:1y -category:social -category:promotions (receipt OR invoice OR payment OR renewal OR renewed OR subscription OR billing OR membership OR charged OR "your order")';
const MAX = 400;

let cache: Email[] | null = null;

type Part = { mimeType?: string; body?: { data?: string }; parts?: Part[] };
type Message = { internalDate: string; payload: Part & { headers: { name: string; value: string }[] } };

/** Gmail's base64url text → a string, UTF-8 included. */
function decode(data: string) {
  const bin = atob(data.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
  try {
    return new TextDecoder().decode(bytes);
  } catch {
    return bin;
  }
}

/** The plain text of a message: its text part, or its HTML with the tags taken out. */
function textOf(p: Part): string {
  const find = (mime: string, q: Part): string | undefined => (q.mimeType === mime && q.body?.data ? decode(q.body.data) : q.parts?.map((x) => find(mime, x)).find(Boolean));
  const plain = find('text/plain', p);
  if (plain) return plain;
  const html = find('text/html', p) ?? '';
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, '')
    .replace(/<(br|\/p|\/div|\/tr|\/h\d|\/li)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t]+/g, ' ');
}

/** GET with the account's token; a token Gmail turns down is dropped and a fresh one tried once. */
async function call<T>(url: string, token: { email: string; value: string }): Promise<T | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token.value}` } });
    if (res.ok) return (await res.json()) as T;
    if (res.status !== 401 || attempt) return null;
    await forgetToken(token.value);
    const fresh = await accessToken(token.email);
    if (typeof fresh !== 'object') return null;
    token.value = fresh.token;
  }
  return null;
}

/** One account's receipts, or null when it couldn't be read (marked signed out when that's why). */
async function readAccount(email: string, progress?: (found: number, read: number) => void): Promise<Email[] | null> {
  const first = await accessToken(email);
  if (first === 'signed-out') patchAccount(email, { signedOut: true });
  if (typeof first !== 'object') return null;
  const token = { email, value: first.token };
  const ids: string[] = [];
  let page: string | undefined;
  do {
    const list = await call<{ messages?: { id: string }[]; nextPageToken?: string }>(`${API}?maxResults=100&q=${encodeURIComponent(QUERY)}${page ? `&pageToken=${page}` : ''}`, token);
    if (!list) break;
    ids.push(...(list.messages ?? []).map((m) => m.id));
    page = list.nextPageToken;
  } while (page && ids.length < MAX);

  const emails: Email[] = [];
  const total = Math.min(ids.length, MAX);
  progress?.(total, 0);
  for (let i = 0; i < total; i += 10) {
    const batch = await Promise.all(ids.slice(i, i + 10).map((id) => call<Message>(`${API}/${id}?format=full`, token)));
    for (const m of batch) {
      if (!m) continue;
      const header = (n: string) => m.payload.headers.find((h) => h.name.toLowerCase() === n)?.value ?? '';
      emails.push({ from: header('from'), subject: header('subject'), body: textOf(m.payload).slice(0, 6000), receivedAt: new Date(Number(m.internalDate)).toISOString() });
    }
    progress?.(total, Math.min(i + 10, total));
  }
  patchAccount(email, { signedOut: false, lastCheckedAt: new Date().toISOString() });
  return emails;
}

/**
 * Reads the last year of receipt emails (newest 400 per account) from every signed-in
 * account, oldest first. A receipt sent to two of your accounts counts once. Empty when Gmail
 * isn't connected; null when no account could be read (signed out, or a failure that leaves
 * things as they were, to try again later).
 */
/** How far a read has got, across every account: emails to read, and read so far. */
export type MailProgress = (read: number, total: number) => void;

export async function loadMail(onProgress?: MailProgress): Promise<Email[] | null> {
  const accounts = get().accounts.filter((a) => !a.signedOut);
  if (!get().accounts.length) return (cache = []);
  if (process.env.EXPO_OS !== 'android') {
    const now = new Date().toISOString();
    set({ accounts: get().accounts.map((a) => ({ ...a, signedOut: false, lastCheckedAt: now })) });
    // The preview reads its sample receipts slowly, so the loading screen can be seen.
    const sample = sampleMail();
    for (let i = 0; i <= sample.length; i++) {
      onProgress?.(i, sample.length);
      await new Promise((r) => setTimeout(r, 120));
    }
    return (cache = sample);
  }
  const each = new Map<string, { total: number; read: number }>();
  const report = (email: string) => (total: number, read: number) => {
    each.set(email, { total, read });
    const all = [...each.values()];
    onProgress?.(all.reduce((n, x) => n + x.read, 0), all.reduce((n, x) => n + x.total, 0));
  };
  const read = (await Promise.all(accounts.map((a) => readAccount(a.email, report(a.email))))).filter((x): x is Email[] => x !== null);
  if (!read.length) return null;
  const seen = new Set<string>();
  const emails = read.flat().filter((e) => {
    const k = `${e.from}|${e.subject}|${e.receivedAt.slice(0, 16)}`;
    return !seen.has(k) && !!seen.add(k);
  });
  return (cache = emails.sort((a, b) => a.receivedAt.localeCompare(b.receivedAt)));
}

/** The last mail read (empty until `loadMail` has run). */
export const mail = (): Email[] => cache ?? [];

// --- What the mail adds -------------------------------------------------------------------

const keyOf = (brand: string, name: string) => (brand === 'custom' || brand === 'apple' ? `n:${name.toLowerCase()}` : brand);

/**
 * The plans Gmail adds: ones the texts didn't find and you don't already track some other way
 * (a Netflix paid by card shows up in both: it counts once, from the texts), minus services
 * you switched off in Settings.
 */
export function onlyNew(fromMail: Detection[], fromTexts: Detection[], tracked: (Subscription | Pending)[]) {
  const seen = new Set([...fromTexts.map((d) => identify(d)).map((w) => keyOf(w.brand, w.name)), ...tracked.filter((s) => s.source !== 'gmail').map((s) => keyOf(s.brand, s.name))]);
  const off = new Set(get().off);
  return fromMail.filter((d) => {
    const w = identify(d);
    const k = keyOf(w.brand, w.name);
    return !seen.has(k) && !off.has(k);
  });
}

/** A Review card for a Gmail plan, with the receipt's subject as the evidence. */
export function mailPending(d: Detection, emails: Email[]): Pending {
  const e = [...emails].reverse().find((x) => parseEmail(x)?.merchant === d.merchant);
  const day = e ? new Date(e.receivedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '';
  return { ...pendingFor(d, []), evidence: { from: e ? `Gmail · ${day}` : 'Gmail', text: e?.subject ?? '' } };
}

/** Remembers which services the mail found, for the switches in Settings. */
export function noteFinds(detections: Detection[]) {
  const found = new Map<string, MailFind>();
  for (const d of detections) {
    const w = identify(d);
    const key = keyOf(w.brand, w.name);
    found.set(key, { key, brand: w.brand, name: w.name });
  }
  set({ found: [...found.values()] });
}

const EVERY_MS = 6 * 3_600_000;

/**
 * Checks Gmail on its own (on open, at most every 6 hours; `force` from "Check now"): new
 * charges for plans found by email join their history, new plans go to Review.
 * Returns how many new cards it added, or null when every account is signed out.
 */
let syncing: Promise<number | null> | null = null;

export function syncGmail(force = false, onProgress?: MailProgress): Promise<number | null> {
  // One check at a time: opening the app while "Check now" runs joins it.
  syncing ??= runSync(force, onProgress).finally(() => (syncing = null));
  return syncing;
}

async function runSync(force: boolean, onProgress?: MailProgress): Promise<number | null> {
  const { accounts } = get();
  const last = lastChecked(accounts);
  if (!accounts.length || (!force && last && Date.now() - Date.parse(last) < EVERY_MS)) return 0;
  const emails = await loadMail(onProgress);
  if (!emails) return get().accounts.every((a) => a.signedOut) ? null : 0;
  const all = scanMail(emails, { known: isKnownService, today: getToday() }).detections;
  noteFinds(all);
  const { subscriptions, pending } = useData.getState();
  const cards: Pending[] = [];
  for (const d of onlyNew(all, [], [...subscriptions, ...pending])) {
    const w = identify(d);
    const mine = subscriptions.find((x) => x.source === 'gmail' && keyOf(x.brand, x.name) === keyOf(w.brand, w.name));
    if (!mine) cards.push(mailPending(d, emails));
    else if (d.charges.some((c) => !mine.charges?.some((x) => x.date === c.date))) mergeCharges(mine.id, d.charges);
  }
  const before = useData.getState().pending.length;
  addPending(cards);
  // With "Use AI" on, receipts from senders we don't know are checked before they wait in Review.
  await screenPendingWithAi().catch(() => 0);
  return useData.getState().pending.length - before;
}

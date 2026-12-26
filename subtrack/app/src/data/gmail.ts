import 'expo-sqlite/localStorage/install';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { brandForMerchant, isKnownService } from '@/data/brands';
import { screenPendingWithAi } from '@/data/ai-sort';
import { accessToken, forgetToken, signIn, signOut, type SignInResult } from '@/data/gmail-auth';
import { identify, pendingFor } from '@/data/review-items';
import { sampleMail } from '@/data/sample-email';
import { captureFromMail } from '@/data/spending';
import { addPending, mergeCharges, prunePending, useData, type Pending } from '@/data/store';
import { getToday } from '@/data/today';
import { looksLikeReceipt, looksLikeRefund, looksLikeTrial, parseEmail, parseRefund, parseTrial, type Email } from '@/domain/email-parser';
import { afterPage, mailQuery, mergeMail, type Pass } from '@/domain/mail-sync';
import { base64UrlToBytes, bytesToText, charsetOf, pickBody } from '@/domain/mail-text';
import { scanMail } from '@/domain/scan';
import { activeTrials, trialDetection } from '@/domain/trials';
import type { Detection, Subscription, Trial } from '@/domain/types';

// Gmail, read on the phone: receipt emails are fetched straight from Google to this device,
// read for the amount, shop and date, and never stored or sent anywhere else.

/** A service the last check found in your email; `key` is what the switch in Settings turns off. */
export type MailFind = { key: string; brand: string; name: string };

/** One connected Google account. `signedOut`: Google wants it to sign in again (in testing, after 7 days). */
export type MailAccount = { email: string; signedOut: boolean; lastCheckedAt: string | null };

/**
 * What one account's reads have left on the phone: the receipts that parsed (the only mail
 * worth keeping), the ids of every message already looked at (so a check never fetches one
 * twice), when the newest message read arrived (the next check asks for mail after it), and
 * how far the first pass through the whole mailbox has got (it resumes where it stopped).
 */
export type MailBox = { kept: Email[]; seen: Record<string, true>; readUpTo: string | null; pass: Pass; reader?: number };
const freshPass = (): Pass => ({ backlog: null, done: false, estimate: 0, looked: 0 });
const freshBox = (): MailBox => ({ kept: [], seen: {}, readUpTo: null, pass: freshPass(), reader: READER });

/**
 * Which reader a mailbox was read with. When the reader learns to see more (bank alerts, HTML-only
 * receipts), this goes up and every mailbox is read again from the top: what it kept stays, the
 * ids it had passed over are looked at afresh.
 */
const READER = 4;

type GmailState = {
  accounts: MailAccount[];
  found: MailFind[];
  /** Services you switched off: their receipts are passed over. */
  off: string[];
  /** Per account email: what its reads have kept. */
  mail: Record<string, MailBox>;
};

const blank = (): GmailState => ({ accounts: [], found: [], off: [], mail: {} });

export const useGmailStore = create<GmailState>()(
  persist(blank, {
    name: 'subtrack.gmail',
    version: 3,
    storage: createJSONStorage(() => globalThis.localStorage),
    // v0 held one account; v1 kept no mail (every check re-read the newest 400).
    migrate: (saved, version) => {
      const old = saved as Partial<GmailState> & { email?: string | null; signedOut?: boolean; lastCheckedAt?: string | null };
      if (version < 1) return { found: old.found ?? [], off: old.off ?? [], mail: {}, accounts: old.email ? [{ email: old.email, signedOut: !!old.signedOut, lastCheckedAt: old.lastCheckedAt ?? null }] : [] };
      // v2 kept mail by account; v3 added the first-pass position. Boxes without one start the pass again (seen ids keep it cheap).
      const mail = Object.fromEntries(Object.entries(old.mail ?? {}).map(([k, b]) => [k, { ...freshBox(), ...(b as Partial<MailBox>), pass: (b as Partial<MailBox>).pass ?? freshPass(), reader: (b as Partial<MailBox>).reader }]));
      return { ...old, mail } as GmailState;
    },
  }),
);

export const useGmail = () => useGmailStore();
const get = () => useGmailStore.getState();
const set = (patch: Partial<GmailState>) => useGmailStore.setState(patch);
const patchAccount = (email: string, patch: Partial<MailAccount>) => set({ accounts: get().accounts.map((a) => (a.email === email ? { ...a, ...patch } : a)) });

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
  const { [email]: _gone, ...mail } = get().mail;
  set({ accounts: get().accounts.filter((a) => a.email !== email), mail });
  if (!get().accounts.length) set(blank());
  cache = null;
}

/** Settings → Wipe data: every account and all kept mail, whether or not Google could be reached to sign out. */
export function wipeMail() {
  set(blank());
  cache = null;
}

// --- Reading ------------------------------------------------------------------------------

const API = 'https://gmail.googleapis.com/gmail/v1/users/me/messages';
// A receipt's text is read for the amount, shop and date near its top; this much is plenty to keep.
const KEEP_CHARS = 4000;
/** Messages per list page (Gmail's most). */
const PAGE = 500;
/** How many pages one background run works through before handing back (≈ a few minutes). */
export const BACKGROUND_PAGES = 3;
/** How many pages a read you wait for takes (the first scan, Check now): the recent end now, the rest in the background. */
export const FOREGROUND_PAGES = 4;

let cache: Email[] | null = null;

type Part = { mimeType?: string; headers?: { name: string; value: string }[]; body?: { data?: string }; parts?: Part[] };
type Message = { internalDate: string; payload: Part & { headers: { name: string; value: string }[] } };
type Listing = { messages?: { id: string }[]; nextPageToken?: string; resultSizeEstimate?: number };

/** A part's text in its own charset (UTF-8 unless it says otherwise). */
function decode(q: Part & { body: { data: string } }) {
  const type = q.headers?.find((h) => h.name.toLowerCase() === 'content-type')?.value;
  return bytesToText(base64UrlToBytes(q.body.data), charsetOf(type));
}

/** The text of a message: its text part, or its HTML's text when the text part is a stub (Paystack's says "none"). */
function textOf(p: Part): string {
  const find = (mime: string, q: Part): string | undefined => (q.mimeType === mime && q.body?.data ? decode(q as Part & { body: { data: string } }) : q.parts?.map((x) => find(mime, x)).find(Boolean));
  return pickBody(find('text/plain', p), find('text/html', p));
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

/**
 * One account's receipts, or null when it couldn't be read (marked signed out when that's why).
 * No count cap and no time floor: the first pass lists the whole mailbox, newest first, and
 * can stop after `pages` pages and pick up from the same page next time (a background run
 * takes a few pages; "Check now" and the first scan run to the end). Every message's headers
 * are read once; a body is fetched only when the subject could be a receipt, and only mail
 * that parses as one is kept. Once the pass is done, a check asks Gmail just for mail since
 * the last one.
 */
async function readAccount(email: string, progress?: (total: number, read: number, found: number, peek?: MailPeek) => void, pages = Infinity): Promise<Email[] | null> {
  const first = await accessToken(email);
  if (first === 'signed-out') patchAccount(email, { signedOut: true });
  if (typeof first !== 'object') return null;
  const token = { email, value: first.token };
  let box: MailBox = get().mail[email] ?? freshBox();
  // Read with an older reader: start the pass again (kept receipts stay).
  if (box.reader !== READER) box = { ...box, seen: {}, pass: freshPass(), reader: READER };
  const save = () => set({ mail: { ...get().mail, [email]: box } });

  let page: string | undefined = box.pass.done ? undefined : (box.pass.backlog ?? undefined);
  const query = mailQuery(box.pass.done ? box.readUpTo : null);
  let lookedNow = 0;
  for (let n = 0; n < pages; n++) {
    const list = await call<Listing>(`${API}?maxResults=${PAGE}&q=${encodeURIComponent(query)}${page ? `&pageToken=${page}` : ''}`, token);
    // Gmail unreachable: keep what we have and come back later (null only if nothing was ever read).
    if (!list) return box.pass.looked || box.pass.done ? box.kept : null;
    const ids = (list.messages ?? []).map((m) => m.id).filter((id) => !(id in box.seen));
    const total = Math.max(box.pass.estimate, list.resultSizeEstimate ?? 0, box.pass.looked + lookedNow + ids.length);
    progress?.(total, box.pass.looked + lookedNow, box.kept.length);

    // Headers first, in tens; a body only when the subject could be a receipt.
    const fresh: Email[] = [];
    const seen = { ...box.seen };
    let newest = box.readUpTo;
    for (let i = 0; i < ids.length; i += 10) {
      let peek: MailPeek | undefined;
      const heads = await Promise.all(ids.slice(i, i + 10).map((id) => call<Message>(`${API}/${id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject`, token).then((m) => [id, m] as const)));
      for (const [id, h] of heads) {
        if (!h) continue;
        const header = (nm: string) => h.payload.headers.find((x) => x.name.toLowerCase() === nm)?.value ?? '';
        const receivedAt = new Date(Number(h.internalDate)).toISOString();
        seen[id] = true;
        if (!newest || receivedAt > newest) newest = receivedAt;
        const subject = header('subject');
        if (!looksLikeReceipt(subject, header('from')) && !looksLikeRefund(subject, header('from')) && !looksLikeTrial(subject, header('from'))) continue;
        const m = await call<Message>(`${API}/${id}?format=full`, token);
        if (!m) continue;
        const e: Email = { from: header('from'), subject, body: textOf(m.payload).slice(0, KEEP_CHARS), receivedAt };
        // Refunds are kept too (they cancel the charge they give back), and trials (they go to Review).
        if (parseRefund(e) || parseTrial(e)) fresh.push(e);
        else if (parseEmail(e)) {
          fresh.push(e);
          // Only receipts show on the reading screen (never personal mail); a plan we can name, the moment it's found.
          peek = peekOf(e);
          if (peek.find) progress?.(total, box.pass.looked + lookedNow, box.kept.length + fresh.length, peek);
        }
      }
      lookedNow += Math.min(10, ids.length - i);
      progress?.(total, box.pass.looked + lookedNow, box.kept.length + fresh.length, peek);
    }
    // The account was removed while this page was being read: keep none of it.
    if (!get().accounts.some((x) => x.email === email)) return null;
    const stillFirstPass = !box.pass.done;
    box = {
      kept: mergeMail(box.kept, fresh),
      seen,
      readUpTo: newest,
      pass: stillFirstPass ? afterPage(box.pass, list.nextPageToken, list.resultSizeEstimate, ids.length) : box.pass,
      reader: READER,
    };
    save();
    page = list.nextPageToken;
    if (!page) break;
  }
  patchAccount(email, { signedOut: false, lastCheckedAt: new Date().toISOString() });
  return box.kept;
}

/** True while any signed-in account's first pass through its mailbox is still going. */
export const stillReading = () =>
  get().accounts.some((a) => {
    const box = get().mail[a.email];
    return !a.signedOut && !(box?.pass.done && box.reader === READER);
  });

/**
 * Every receipt email found so far, from every signed-in account, oldest first: what this
 * check read plus what earlier ones kept. A receipt sent to two of your accounts counts
 * once. Empty when Gmail isn't connected; null when no account could be read (signed out, or
 * a failure that leaves things as they were, to try again later).
 */
/** The email a read just looked at, and the plan in it when it is a receipt we can name. For the reading screen. */
export type MailPeek = { from: string; subject: string; receivedAt: string; find?: { brand: string; name: string; amount: number; currency: string } };

/** What an email shows on the reading screen: who sent it, and the plan it pays for when we can name it. */
export function peekOf(e: Email): MailPeek {
  const tx = parseEmail(e);
  const b = tx ? brandForMerchant(tx.merchant) : undefined;
  return { from: e.from, subject: e.subject, receivedAt: e.receivedAt, find: tx && b ? { brand: b.slug, name: b.name, amount: tx.amount, currency: tx.currency } : undefined };
}

/**
 * How far a read has got, across every account: emails looked at, emails to look at (Gmail's estimate; 0 while
 * it's still being asked), receipts found so far, and the email just looked at (with its plan, the moment one is found).
 */
export type MailProgress = (read: number, total: number, found: number, peek?: MailPeek) => void;

export async function loadMail(onProgress?: MailProgress, pages = Infinity): Promise<Email[] | null> {
  const accounts = get().accounts.filter((a) => !a.signedOut);
  if (!get().accounts.length) return (cache = []);
  if (process.env.EXPO_OS !== 'android') {
    const now = new Date().toISOString();
    set({ accounts: get().accounts.map((a) => ({ ...a, signedOut: false, lastCheckedAt: now })) });
    // The preview reads its sample receipts slowly, so the loading screen can be seen.
    const sample = sampleMail();
    for (let i = 0; i <= sample.length; i++) {
      onProgress?.(i, sample.length, i, i && parseEmail(sample[i - 1]) ? peekOf(sample[i - 1]) : undefined);
      await new Promise((r) => setTimeout(r, 120));
    }
    return (cache = sample);
  }
  const each = new Map<string, { total: number; read: number; found: number }>();
  const report = (email: string) => (total: number, read: number, found: number, peek?: MailPeek) => {
    each.set(email, { total, read, found });
    const all = [...each.values()];
    onProgress?.(all.reduce((n, x) => n + x.read, 0), all.reduce((n, x) => n + x.total, 0), all.reduce((n, x) => n + x.found, 0), peek);
  };
  const read = (await Promise.all(accounts.map((a) => readAccount(a.email, report(a.email), pages)))).filter((x): x is Email[] => x !== null);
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

/**
 * Free trials the mail shows still running, as Review cards ("Calm · free until 4 Dec"), unless the
 * plan is tracked or waiting already, or you switched the service off. `live`: the ids of every
 * running trial's card, so cards for trials since cancelled or over can go.
 */
export function trialCards(emails: Email[], tracked: (Subscription | Pending)[], today = getToday()): { cards: Pending[]; live: Set<string> } {
  const have = new Set(tracked.filter((s) => !('trial' in s && s.trial)).map((s) => keyOf(s.brand, s.name)));
  const off = new Set(get().off);
  const notes = emails.map((e) => ({ e, t: parseTrial(e) })).filter((x): x is { e: Email; t: Trial } => x.t !== null);
  const cards: Pending[] = [];
  const live = new Set<string>();
  for (const t of activeTrials(notes.map((x) => x.t), today)) {
    const d = trialDetection(t);
    const w = identify(d);
    const id = `t-${t.merchant.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${t.ends}`;
    live.add(id);
    const k = keyOf(w.brand, w.name);
    if (have.has(k) || off.has(k)) continue;
    const e = [...notes].reverse().find((x) => x.t.merchant === t.merchant)?.e;
    const day = e ? new Date(e.receivedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '';
    cards.push({ ...pendingFor(d, []), id, trial: t.ends, evidence: { from: e ? `Gmail · ${day}` : 'Gmail', text: e?.subject ?? '' } });
  }
  return { cards, live };
}

const EVERY_MS = 6 * 3_600_000;

/**
 * Checks Gmail on its own (on open, at most every 6 hours; `force` from "Check now"): new
 * charges for plans found by email join their history, new plans go to Review.
 * Returns how many new cards it added, or null when every account is signed out.
 */
let syncing: Promise<number | null> | null = null;

export function syncGmail(force = false, onProgress?: MailProgress, pages = Infinity): Promise<number | null> {
  // One check at a time: opening the app while "Check now" runs joins it.
  syncing ??= runSync(force, onProgress, pages).finally(() => (syncing = null));
  return syncing;
}

async function runSync(force: boolean, onProgress?: MailProgress, pages = Infinity): Promise<number | null> {
  const { accounts } = get();
  const last = lastChecked(accounts);
  // While a first pass is still working back through a mailbox, every run continues it.
  if (!accounts.length || (!force && !stillReading() && last && Date.now() - Date.parse(last) < EVERY_MS)) return 0;
  const emails = await loadMail(onProgress, pages);
  if (!emails) return get().accounts.length && get().accounts.every((a) => a.signedOut) ? null : 0;
  // Every receipt is a payment: the spending log gets them too, not only the repeats.
  // Every account read: entries from mail the reader no longer counts can go.
  await captureFromMail(emails, get().accounts.every((a) => !a.signedOut)).catch(() => null);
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
  // Trials still running wait in Review too; ones since cancelled or over leave it.
  const trials = trialCards(emails, [...subscriptions, ...pending]);
  prunePending((p) => !p.trial || trials.live.has(p.id));
  cards.push(...trials.cards);
  const before = useData.getState().pending.length;
  addPending(cards);
  // With "Use AI" on, receipts from senders we don't know are checked before they wait in Review.
  await screenPendingWithAi().catch(() => 0);
  return useData.getState().pending.length - before;
}

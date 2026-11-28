import { brandForMerchant, isKnownService, sourceLabels } from '@/data/brands';
import { homePer } from '@/data/fx';
import { getToday } from '@/data/today';
import type { Href } from 'expo-router';
import { PermissionsAndroid } from 'react-native';

import { setPrefs, usePrefs } from '@/data/prefs';
import { pendingFor } from '@/data/review-items';
import { inbox, shortcutLast } from '@/data/sms-inbox';
import type { Pending } from '@/data/store';
import type { Detection, Subscription } from '@/domain/types';
import { getSettings } from '@/data/settings';
import { nextAfter as next, ordered, SOURCE_ORDER, stepLabel as label, type At, type Source } from '@/domain/onboarding-flow';
import { scanInbox, scanMail } from '@/domain/scan';
import { parseEmail } from '@/domain/email-parser';
import { mail, mailPending, noteFinds, onlyNew, useGmailStore as useGmail } from '@/data/gmail';
import { parseSms } from '@/domain/sms-parser';

// iPhones have no inbox to scan: texts arrive one by one through the Shortcut (BRIEF.md › I), so the first scan
// reads Gmail only.
const ios = process.env.EXPO_OS === 'ios';

// First-run state, saved on the device by the prefs store (hydrated synchronously, so the
// tabs layout can decide on its redirect before the first frame).
export const isOnboarded = () => usePrefs.getState().onboarded;
export const finishOnboarding = () => setPrefs({ onboarded: true });
/** Settings → wipe: forget onboarding so the next screen is the welcome. */
export const resetOnboarding = () => setPrefs({ onboarded: false });

// --- Where to look (step 2) and the steps that follow from it ---------------------------

export type { Source };

// No picking step: the welcome goes straight to texts, then Gmail (each can be skipped).
let chosen: Source[] = ['sms', 'gmail'];
const connected = new Set<Source>();

/** Step 2: remember what was picked, in the order the explainers run (SMS first). */
export function chooseSources(s: Source[]) {
  chosen = ordered(s);
  connected.clear();
}
export const chosenSources = () => chosen;

/**
 * Before the first step: what's already set up isn't asked again (texts allowed, a Gmail
 * account connected and signed in). Those count as connected; only the rest get a step.
 */
export async function prepareSetup() {
  const ready: Source[] = [];
  if (process.env.EXPO_OS === 'android' && (await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.READ_SMS).catch(() => false))) ready.push('sms');
  // iOS: a Shortcut that has already handed a text over is set up.
  if (ios && shortcutLast()) ready.push('sms');
  if (useGmail.getState().accounts.some((a) => !a.signedOut)) ready.push('gmail');
  chosen = SOURCE_ORDER.filter((s) => !ready.includes(s));
  connected.clear();
  ready.forEach((s) => connected.add(s));
}
export const isConnected = (s: Source) => connected.has(s);
export const markConnected = (s: Source) => connected.add(s);

const screenFor: Record<Source, Href> = { sms: '/onboarding/permission', gmail: '/onboarding/gmail' };

// "Use AI?" is the last step, unless it's already on (after a wipe that kept settings, say).
const askAi = () => !getSettings().aiSortOk;
// The country step comes first, so every step after it counts one more.
const shift = (s: string) => s.replace(/Step (\d+) of (\d+)/, (_, n, t) => `Step ${Number(n) + 1} of ${Number(t) + 1}`);
export const stepLabel = (at: At) => shift(label(chosen, at, askAi()));
/** "Step 1 of 4" on the country step: the steps that will follow depend on whether texts are read there. */
export const countryStepLabel = (texts: boolean) => `Step 1 of ${chosen.filter((s) => texts || s !== 'sms').length + (askAi() ? 1 : 0) + 1}`;
/** The country step is done: where texts aren't read, their step is skipped. */
export function setCountrySources(texts: boolean) {
  if (!texts) chosen = chosen.filter((s) => s !== 'sms');
}

/** Where to go once a step is done; finishing onboarding when nothing is left and nothing connected. */
export function nextAfter(at: At): Href {
  const n = next(chosen, [...connected], at, at === 'ai' || askAi());
  if (n.to === 'source') return screenFor[n.source];
  if (n.to === 'ai') return '/onboarding/ai';
  // iOS with Gmail skipped: nothing to scan, straight Home (texts come in as they arrive).
  if (n.to === 'scan' && !(ios && !connected.has('gmail'))) return '/onboarding/scanning';
  finishOnboarding();
  return '/(tabs)';
}

// --- The first scan -------------------------------------------------------------------

export type Finding = { sub: Subscription; via: Source[] };
/** One message as the scan screen replays it: picked (a subscription), skipped unread, or read and passed over. */
export type StreamRow = {
  id: string;
  via: Source;
  kind: 'picked' | 'skipped' | 'passed';
  from: string;
  text?: string; // never set for skipped rows: we don't show what we didn't read
  why?: string;
  sub?: Subscription;
  again?: boolean; // already found by the other source
};
export type Findings = {
  found: Finding[];
  /** Repeats we can't name for sure (an Apple charge, an unknown merchant): they go to Review. */
  review: Pending[];
  stream: StreamRow[];
  checked: { sms: number; gmail: number };
  payments: number;
};

let last: Findings | null = null;
/**
 * Runs the scan over the inbox `loadInbox()` read (the phone's payment alerts; the sample
 * inbox in the web preview) and the mail `loadMail()` read. Call both first. A plan in both
 * counts once, from the texts. `withMail: false` scans the texts alone (the replay that runs while Gmail is read).
 */
export function runScan({ withMail = true }: { withMail?: boolean } = {}): Findings {
  const sms = connected.has('sms') && !ios ? scanInbox(inbox(), { known: isKnownService, today: getToday() }) : null;
  const found: Finding[] = [];
  const add = (sub: Subscription, via: Source) => {
    const f = found.find((x) => x.sub.id === sub.id);
    if (f) {
      if (!f.via.includes(via)) f.via.push(via);
    } else found.push({ sub, via: [via] });
  };
  const review: Pending[] = [];
  sms?.detections.forEach((d) => {
    const sub = brandFor(d);
    if (!sub) return void review.push(pendingFor(d, inbox()));
    // The charges it was found from become its history; the first one is when we first saw it.
    add({ ...sub, since: d.charges[0]?.date }, 'sms');
  });
  const gmail = withMail && connected.has('gmail') ? scanMail(mail(), { known: isKnownService, today: getToday() }) : null;
  if (gmail) {
    noteFinds(gmail.detections);
    onlyNew(gmail.detections, sms?.detections ?? [], []).forEach((d) => {
      const sub = brandFor(d);
      if (!sub) return void review.push(mailPending(d, mail()));
      add({ ...sub, since: d.charges[0]?.date }, 'gmail');
    });
  }
  last = {
    found,
    review,
    stream: buildStream(found, review),
    checked: { sms: sms?.checked ?? 0, gmail: gmail?.checked ?? 0 },
    payments: (sms?.payments.length ?? 0) + (gmail?.payments.length ?? 0),
  };
  return last;
}
export const lastScan = () => last ?? runScan();

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
const matchSub = <T extends { source: string; amount: number }>(subs: T[], source: string, amount: number) => subs.find((s) => s.source === source && Math.abs(s.amount - amount) / s.amount < 0.1);

const MAX_OTHERS = 14;

/**
 * The messages the scan screen replays: the latest charge of each subscription it found,
 * plus the messages it skipped or passed over, so you see what it reads and what it doesn't.
 */
function buildStream(found: Finding[], review: Pending[]): StreamRow[] {
  const smsSubs = found.filter((f) => f.via.includes('sms')).map((f) => f.sub);
  const sms: StreamRow[] = [];
  if (connected.has('sms') && !ios) {
    const seen = new Set<string>();
    // Newest first so each plan shows its latest charge, then back to oldest-first for the replay.
    [...inbox()].reverse().forEach((m, i) => {
      const tx = parseSms(m.sender, m.body, m.receivedAt);
      const id = `sms-${i}`;
      if (!tx) {
        if (/\b(otp|code|verification)\b/i.test(m.body))
          sms.push({
            id,
            via: 'sms',
            kind: 'skipped',
            from: `${m.sender} · code`,
            why: 'Skipped',
          });
        else if (/^\+?\d/.test(m.sender))
          sms.push({
            id,
            via: 'sms',
            kind: 'skipped',
            from: 'Personal message',
            why: 'Skipped',
          });
        else
          sms.push({
            id,
            via: 'sms',
            kind: 'passed',
            from: `${m.sender} · ${day(m.receivedAt)}`,
            text: m.body,
            why: 'Money in',
          });
        return;
      }
      const sub = matchSub(smsSubs, tx.source, tx.amount);
      if (sub && !seen.has(sub.id)) {
        seen.add(sub.id);
        sms.push({
          id,
          via: 'sms',
          kind: 'picked',
          from: `${m.sender} · ${day(m.receivedAt)}`,
          text: m.body,
          sub,
        });
      } else if (!sub && !seen.has(tx.merchant)) {
        seen.add(tx.merchant);
        sms.push({
          id,
          via: 'sms',
          kind: 'passed',
          from: `${m.sender} · ${day(m.receivedAt)}`,
          text: m.body,
          // A repeat we couldn't name goes to Review rather than being called a one-off.
          why: matchSub(review, tx.source, tx.amount) ? 'To check' : 'One-off',
        });
      }
    });
    sms.reverse();
  }
  // Each plan Gmail found shows with its latest receipt.
  for (const f of found.filter((x) => x.via.includes('gmail'))) {
    const e = [...mail()].reverse().find((x) => brandForMerchant(parseEmail(x)?.merchant ?? '')?.slug === f.sub.brand);
    if (e) sms.push({ id: `gmail-${f.sub.id}`, via: 'gmail', kind: 'picked', from: `Gmail · ${day(e.receivedAt)}`, text: e.subject, sub: f.sub });
  }
  // A real inbox can hold hundreds of alerts: replay every find, but only the newest few of
  // the rest, so the sorter stays a few seconds long however busy the phone is.
  let others = sms.filter((r) => r.kind !== 'picked').length - MAX_OTHERS;
  return sms.filter((r) => r.kind === 'picked' || others-- <= 0);
}
/**
 * Turns a detection into a subscription when its merchant is a brand we can name for sure.
 * Unknown or ambiguous merchants (e.g. APPLE.COM/BILL) return undefined and aren't listed.
 * A plan billed in another currency (a dollar Notion receipt) is turned into the home one at today's rate, its
 * charges too, as Review cards are (`pendingFor`): stored amounts are always in the home currency.
 */
export function brandFor(d: Detection): Subscription | undefined {
  const b = brandForMerchant(d.merchant);
  if (!b) return undefined;
  const rate = d.currency ? (homePer(d.currency) ?? 0) : 1;
  const home = (n: number) => (rate ? Math.round(n * rate * 100) / 100 : n);
  return {
    id: `${b.slug}-${d.source}`,
    brand: b.slug,
    name: b.name,
    amount: home(d.amount),
    cycle: d.cycle,
    nextCharge: d.nextCharge,
    source: d.source,
    sourceLabel: sourceLabels[d.source],
    category: b.category,
    // The charges it was found from become its history.
    charges: d.charges.map((c) => ({ ...c, amount: home(c.amount) })),
  };
}

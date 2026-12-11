import { create } from 'zustand';

import PaymentTexts from '@/modules/payment-texts';
import SmsInbox from '@/modules/sms-inbox';

import { alertMessages } from '@/data/notification-feed';
import { sampleInbox, type Sms } from '@/data/sample-sms';
import { mergeAlerts } from '@/domain/notifications';
import { senderPatterns } from '@/domain/sms-parser';

// The messages a scan reads. On Android: the phone's real inbox, payment senders only (the
// native reader drops everything else before it reaches JS). In the web preview, which has
// no inbox, the generated sample inbox stands in so the screens can be designed against it.

const YEAR_MS = 366 * 86_400_000;
const LIMIT = 5000;
const android = process.env.EXPO_OS === 'android';
const ios = process.env.EXPO_OS === 'ios';

/**
 * iOS: the texts the "Add payment text" Shortcut has handed over (BRIEF.md › I), last 12 months, oldest first.
 * The Shortcut sends every text containing GHS, so only payment senders are kept, as on Android.
 */
function shortcutTexts(since: number): Sms[] {
  if (!PaymentTexts) return [];
  const senders = senderPatterns.map((p) => new RegExp(p, 'i'));
  try {
    return PaymentTexts.readAll()
      .filter((t) => t.receivedAtMs >= since && senders.some((re) => re.test(t.sender.trim())))
      .map((t) => ({ sender: t.sender.trim(), body: t.body, receivedAt: new Date(t.receivedAtMs).toISOString() }));
  } catch {
    return [];
  }
}

let cache: Sms[] | null = null;
/** Goes up each time the inbox is read, so screens showing a message find it once the read lands. */
export const useInboxRead = create(() => 0);
const keep = (read: Sms[]) => {
  cache = read;
  useInboxRead.setState((n) => n + 1, true);
  return read;
};

/** A source the read has finished, and how many messages it gave. */
export type SourceRead = (source: 'texts' | 'alerts', read: number) => void;

/**
 * Reads the last 12 months of payment alerts, oldest first: texts (empty if SMS access isn't
 * granted) and the app notifications kept on the phone, each payment once. `onSource` hears each source as it finishes.
 */
export async function loadInbox(onSource?: SourceRead): Promise<Sms[]> {
  const only = (texts: Sms[]) => {
    onSource?.('texts', texts.length);
    return keep(texts);
  };
  if (ios) return only(shortcutTexts(Date.now() - YEAR_MS));
  if (!android) return only(sampleInbox());
  let texts: Sms[] = [];
  if (SmsInbox) {
    try {
      const rows = await SmsInbox.readInbox(senderPatterns, Date.now() - YEAR_MS, LIMIT);
      texts = rows.map((r) => ({ sender: r.sender, body: r.body, receivedAt: new Date(r.receivedAtMs).toISOString() })).reverse();
    } catch {
      texts = [];
    }
  }
  onSource?.('texts', texts.length);
  const all = mergeAlerts(texts, alertMessages());
  // Alerts that duplicate a text were dropped by the merge, so this counts only what alerts added.
  onSource?.('alerts', all.length - texts.length);
  return keep(all);
}

/** Whether any payment alert arrived since `ms` (a one-row native query, cheap enough for every app open). */
export async function newSince(ms: number): Promise<boolean> {
  if (ios) return shortcutTexts(ms).length > 0;
  if (!android || !SmsInbox) return false;
  try {
    return (await SmsInbox.readInbox(senderPatterns, ms, 1)).length > 0;
  } catch {
    return false;
  }
}

/**
 * iOS: whether the Shortcut is delivering at all, from every text it handed over, payment or not (a test text
 * from yourself counts). Null on other platforms or before the first text.
 */
export function shortcutLast(): { sender: string; body: string; at: number; count: number } | null {
  if (!ios || !PaymentTexts) return null;
  try {
    const all = PaymentTexts.readAll();
    const last = all[all.length - 1];
    return last ? { sender: last.sender, body: last.body, at: last.receivedAtMs, count: all.length } : null;
  } catch {
    return null;
  }
}

/** The last inbox read (empty until `loadInbox` has run). */
export const inbox = (): Sms[] => cache ?? (android || ios ? [] : sampleInbox());

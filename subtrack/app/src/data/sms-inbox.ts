import SmsInbox from '@/modules/sms-inbox';

import { sampleInbox, type Sms } from '@/data/sample-sms';
import { senderPatterns } from '@/domain/sms-parser';

// The messages a scan reads. On Android: the phone's real inbox, payment senders only (the
// native reader drops everything else before it reaches JS). In the web preview, which has
// no inbox, the generated sample inbox stands in so the screens can be designed against it.

const YEAR_MS = 366 * 86_400_000;
const LIMIT = 5000;
const android = process.env.EXPO_OS === 'android';

let cache: Sms[] | null = null;

/** Reads the last 12 months of payment alerts, oldest first. Empty if SMS access isn't granted. */
export async function loadInbox(): Promise<Sms[]> {
  if (!android) return (cache = sampleInbox());
  if (!SmsInbox) return (cache = []);
  try {
    const rows = await SmsInbox.readInbox(senderPatterns, Date.now() - YEAR_MS, LIMIT);
    cache = rows.map((r) => ({ sender: r.sender, body: r.body, receivedAt: new Date(r.receivedAtMs).toISOString() })).reverse();
  } catch {
    cache = [];
  }
  return cache;
}

/** Whether any payment alert arrived since `ms` (a one-row native query, cheap enough for every app open). */
export async function newSince(ms: number): Promise<boolean> {
  if (!android || !SmsInbox) return false;
  try {
    return (await SmsInbox.readInbox(senderPatterns, ms, 1)).length > 0;
  } catch {
    return false;
  }
}

/** The last inbox read (empty until `loadInbox` has run). */
export const inbox = (): Sms[] => cache ?? (android ? [] : sampleInbox());
export const inboxLoaded = () => cache !== null;

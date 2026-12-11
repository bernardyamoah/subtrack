/**
 * Where a logged payment came from: the text or receipt email it was read out of, found again in
 * what's on the phone right now (the message text is never stored with the entry).
 */
import { parseEmail, type Email } from './email-parser.ts';
import { parseSms } from './sms-parser.ts';
import { idFor, legacyId, type Expense } from './spending.ts';

export type Source = { kind: 'sms' | 'email'; sender: string; at: string; text: string; subject?: string };
type Sms = { sender: string; body: string; receivedAt: string };

/**
 * The messages several payments were read from, by payment id (only those still on the phone). Each
 * message is parsed once; `home` is the home currency the texts were read with.
 */
export function sourcesFor(list: Expense[], sms: Sms[], emails: Email[], home?: string): Map<string, Source> {
  const out = new Map<string, Source>();
  const read = list.filter((e) => e.origin === 'sms');
  if (!read.length) return out;
  const texts = new Map<string, Source>();
  const mails = new Map<string, Source>();
  if (read.some((e) => e.source !== 'gmail'))
    for (const m of sms) {
      const t = parseSms(m.sender, m.body, m.receivedAt, home);
      if (!t) continue;
      const s: Source = { kind: 'sms', sender: m.sender, at: m.receivedAt, text: m.body };
      // Saved entries may still hold the older id without the message time; the first message wins either way.
      for (const key of [idFor(t), legacyId(idFor(t))]) if (!texts.has(key)) texts.set(key, s);
    }
  if (read.some((e) => e.source === 'gmail'))
    for (const m of emails) {
      const t = parseEmail(m);
      if (t && !mails.has(idFor(t))) mails.set(idFor(t), { kind: 'email', sender: m.from, at: m.receivedAt, text: m.body, subject: m.subject });
    }
  for (const e of read) {
    // A fee entry is read from the same message as its payment.
    const s = (e.source === 'gmail' ? mails : texts).get(e.id.replace(/-fee$/, ''));
    if (s) out.set(e.id, s);
  }
  return out;
}

/** The message `e` was read from, if it's still on the phone. */
export const sourceFor = (e: Expense, sms: Sms[], emails: Email[], home?: string): Source | undefined => sourcesFor([e], sms, emails, home).get(e.id);

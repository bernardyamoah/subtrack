import type { Email } from './email-parser';

// How Gmail is read: the first pass walks the whole mailbox, newest first, page by page, and
// can stop and resume; every later check asks Gmail only for mail since the last one. No
// count cap, no time floor. Pure (tested in node); the fetching lives in data/gmail.ts.

/**
 * Receipts, renewals, orders, refunds and free trials, and bank alerts ("Transaction Notification", Stanbic's "has been
 * debited with", "A reserved purchase of"); chats and marketing tabs are never opened, except
 * what Gmail itself files under Purchases.
 */
const TERMS = '(category:purchases OR (-category:social -category:promotions (receipt OR invoice OR payment OR renewal OR renewed OR subscription OR billing OR membership OR charged OR purchase OR debited OR "your order" OR "order confirmed" OR "order confirmation" OR "transaction notification" OR "transaction alert" OR "debit alert" OR refund OR refunded OR "free trial" OR "trial ends" OR "subscription confirmation")))';
/** A check looks back two days past the last one: a receipt can be delivered late. */
const OVERLAP_MS = 2 * 86_400_000;

/**
 * The Gmail search for one check: everything (the first pass, which pages through the whole
 * mailbox), or only mail since the last read, less two days.
 */
export function mailQuery(readUpTo: string | null): string {
  if (!readUpTo) return TERMS;
  const since = Math.floor((Date.parse(readUpTo) - OVERLAP_MS) / 1000);
  return `after:${since} ${TERMS}`;
}

/** The key two copies of one receipt share (the same mail sent to two of your accounts, say). */
export const mailKey = (e: Email) => `${e.from}|${e.subject}|${e.receivedAt.slice(0, 16)}`;

/** What an account keeps after a check: what it had plus what was just read, each receipt once, oldest first. */
export function mergeMail(kept: Email[], fresh: Email[]): Email[] {
  const seen = new Set<string>();
  return [...kept, ...fresh]
    .filter((e) => {
      const k = mailKey(e);
      return !seen.has(k) && !!seen.add(k);
    })
    .sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
}

/** Where a first pass stands: pages are newest first, so what's read so far is the recent end. */
export type Pass = { backlog: string | null; done: boolean; estimate: number; looked: number };

/**
 * After one page: the next page's token (none means the pass is finished), Gmail's estimate of
 * the whole result, and how many messages have been looked at so far.
 */
export function afterPage(pass: Pass, nextPage: string | undefined, estimate: number | undefined, looked: number): Pass {
  return { backlog: nextPage ?? null, done: !nextPage, estimate: Math.max(pass.estimate, estimate ?? 0, pass.looked + looked), looked: pass.looked + looked };
}

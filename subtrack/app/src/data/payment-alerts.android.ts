import * as Notifications from 'expo-notifications';

import { categoryOf, chargedAs, chargeGroupsNow, timesOf, useSpending } from '@/data/spending';
import { useData } from '@/data/store';
import { cedi } from '@/domain/money';
import { FEES, TO_SORT, type Expense } from '@/domain/spending';

// The phone notifications that say a payment came in ("₵42 to Bolt · Transport") or that Review
// has something new. Posted from wherever the payment was read: the background task (app
// closed), or the half-minute check while the app is open (Android won't run the background
// task then).

const CHANNEL = 'payments';
let channelReady = false;
/** A payment is said once, however many paths read it. */
const said = new Set<string>();

export async function notify(title: string, body: string, url: string) {
  if ((await Notifications.getPermissionsAsync()).status !== 'granted') return;
  if (!channelReady) {
    // eslint-disable-next-line import/namespace -- Android-only export; ESLint resolves the web build
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'New payments', description: 'A payment text or receipt just came in', importance: Notifications.AndroidImportance.DEFAULT });
    channelReady = true;
  }
  await Notifications.scheduleNotificationAsync({ content: { title, body, data: { url } }, trigger: { channelId: CHANNEL } as never });
}

/** New Review cards since `before`, said once ("2 new to review"). */
export async function notifyReview(before: number) {
  const added = useData.getState().pending.length - before;
  if (added > 0)
    await notify(
      added === 1 ? '1 new to review' : `${added} new to review`,
      useData
        .getState()
        .pending.slice(-added)
        .map((p) => p.name)
        .join(', '),
      '/review',
    );
}

const where = (e: Expense) => (e.category === TO_SORT ? 'To sort' : e.subId ? 'Subscriptions' : categoryOf(e.category).label);

/**
 * Payments that weren't in the log before (`before`, the ids then) and arrived after `sinceMs`:
 * one notification each, or one for all of them when more than three came at once. Fees ride
 * with their payment. Older entries a read backfills aren't news and aren't said.
 */
export async function notifyNewPayments(before: Set<string>, sinceMs: number) {
  const fresh = useSpending.getState().expenses.filter((e) => !before.has(e.id) && !said.has(e.id) && e.origin === 'sms' && !e.refunded && e.category !== FEES && Date.parse(e.at ?? `${e.date}T23:59:59Z`) >= sinceMs);
  if (!fresh.length) return;
  fresh.forEach((e) => said.add(e.id));
  if (fresh.length > 3) {
    const sum = fresh.reduce((n, e) => n + e.amount, 0);
    await notify(`${fresh.length} new payments`, `${cedi(sum)} in all`, '/spend');
    return;
  }
  // Charged twice: the same amount at the same place minutes apart says so instead, once, on the group's latest charge.
  const groups = chargeGroupsNow();
  for (const e of fresh) {
    const g = groups.get(e.id);
    if (g && g.at(-1)!.id !== e.id) continue;
    if (g) await notify(`Charged ${g.length === 2 ? 'twice' : `${g.length} times`} at ${e.name}?`, `${chargedAs(e)} at ${timesOf(g)}`, `/twice/${e.id}`);
    else await notify(`${cedi(e.amount)} to ${e.name}`, where(e), `/spend/${e.id}`);
  }
}

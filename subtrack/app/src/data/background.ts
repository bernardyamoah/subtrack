import * as Notifications from 'expo-notifications';

import { aiAfterScan } from '@/data/ai-sort';
import { syncGmail } from '@/data/gmail';
import { isOnboarded } from '@/data/onboarding';
import { sortScan } from '@/data/live-sync';
import type { Sms } from '@/data/sample-sms';
import { loadInbox } from '@/data/sms-inbox';
import { captureFromInbox, categoryOf, useSpending } from '@/data/spending';
import { addPending, markSynced, mergeCharges, useData } from '@/data/store';
import { isKnownService } from '@/data/brands';
import { getToday } from '@/data/today';
import { cedi } from '@/domain/money';
import { scanInbox } from '@/domain/scan';
import { parseSms } from '@/domain/sms-parser';
import { idFor, titleCase, TO_SORT } from '@/domain/spending';

// Work that runs with the app closed: a payment text arriving (Android wakes the app for it,
// see modules/sms-inbox PaymentSmsReceiver), and the scheduled Gmail check. No screen: it files
// what came in the same way opening the app would, then says so in a notification.

const CHANNEL = 'payments';
let channelReady = false;

async function notify(title: string, body: string, url: string) {
  if ((await Notifications.getPermissionsAsync()).status !== 'granted') return;
  if (!channelReady) {
    // eslint-disable-next-line import/namespace -- Android-only export; ESLint resolves the web build
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'New payments', description: 'A payment text or receipt just came in', importance: Notifications.AndroidImportance.DEFAULT });
    channelReady = true;
  }
  await Notifications.scheduleNotificationAsync({ content: { title, body, data: { url } }, trigger: { channelId: CHANNEL } as never });
}

/** New Review cards since `before`, said once ("2 new to review"). */
async function notifyReview(before: number) {
  const added = useData.getState().pending.length - before;
  if (added > 0) await notify(added === 1 ? '1 new to review' : `${added} new to review`, useData.getState().pending.slice(-added).map((p) => p.name).join(', '), '/review');
}

/** "SubtrackPaymentSms": a payment text just arrived (sender, body, receivedAtMs from the native receiver). */
export async function paymentTextArrived({ sender, body, receivedAtMs }: { sender: string; body: string; receivedAtMs: number }) {
  if (!isOnboarded()) return;
  const text: Sms = { sender, body, receivedAt: new Date(receivedAtMs).toISOString() };
  // The inbox may not have stored this text yet when Android hands it over: add it if missing.
  const inbox = await loadInbox();
  const messages = inbox.some((m) => m.body === body && m.sender === sender) ? inbox : [...inbox, text];
  const before = useData.getState().pending.length;
  await captureFromInbox(messages);
  const { merges, cards } = sortScan(scanInbox(messages, { known: isKnownService, today: getToday() }).detections, messages, useData.getState().subscriptions);
  merges.forEach((m) => mergeCharges(m.id, m.charges));
  addPending(cards);
  markSynced();
  await aiAfterScan(messages);

  // Say what came in: where the money went and where it was filed.
  const tx = parseSms(sender, body, text.receivedAt);
  if (tx) {
    const entry = useSpending.getState().expenses.find((e) => e.id === idFor(tx));
    const where = !entry || entry.category === TO_SORT ? 'To sort' : entry.subId ? 'Subscriptions' : categoryOf(entry.category).label;
    await notify(`${cedi(entry?.amount ?? tx.amount)} to ${entry?.name ?? titleCase(tx.merchant)}`, where, entry ? `/spend/${entry.id}` : '/spend');
  }
  await notifyReview(before);
}

/** The scheduled background check: new Gmail receipts (texts are handled as they arrive). */
export async function backgroundCheck() {
  if (!isOnboarded()) return;
  const before = useData.getState().pending.length;
  await syncGmail(true).catch(() => null);
  await notifyReview(before);
}

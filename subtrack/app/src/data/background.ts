import { aiAfterScan } from '@/data/ai-sort';
import { BACKGROUND_PAGES, syncGmail } from '@/data/gmail';
import { addAlerts, drainAlerts } from '@/data/notification-feed';
import { isOnboarded } from '@/data/onboarding';
import { notifyNewPayments, notifyReview } from '@/data/payment-alerts';
import { sortScan } from '@/data/live-sync';
import type { Sms } from '@/data/sample-sms';
import { loadInbox } from '@/data/sms-inbox';
import { captureFromInbox, useSpending } from '@/data/spending';
import { addPending, markSynced, mergeCharges, useData } from '@/data/store';
import { isKnownService } from '@/data/brands';
import { getToday } from '@/data/today';
import { scanInbox } from '@/domain/scan';
import { fromAlert, type Alert } from '@/domain/notifications';

// Work that runs with the app closed: a payment text arriving (Android wakes the app for it,
// see modules/sms-inbox PaymentSmsReceiver), and the scheduled Gmail check. No screen: it files
// what came in the same way opening the app would, then says so in a notification.

/** "SubtrackPaymentSms": a payment text just arrived (sender, body, receivedAtMs from the native receiver). */
export async function paymentTextArrived({ sender, body, receivedAtMs }: { sender: string; body: string; receivedAtMs: number }) {
  if (!isOnboarded()) return;
  const text: Sms = { sender, body, receivedAt: new Date(receivedAtMs).toISOString() };
  // The inbox may not have stored this text yet when Android hands it over: add it if missing.
  const inbox = await loadInbox();
  await paymentArrived(text, inbox.some((m) => m.body === body && m.sender === sender) ? inbox : [...inbox, text]);
}

/** "SubtrackPaymentNotification": a MoMo or bank app just posted a payment alert (from the native listener). */
export async function paymentNotificationArrived(alert: Alert) {
  if (!isOnboarded()) return;
  const text = fromAlert(alert);
  if (!text) return;
  const inbox = await loadInbox();
  // The same payment usually also comes as a text: an alert that twins one isn't kept.
  const [kept] = addAlerts([text], inbox);
  if (!kept) return;
  await paymentArrived(kept, [...inbox, kept]);
}

/** One new payment message (text or alert) with the inbox it belongs to: file it, then say so. */
async function paymentArrived(text: Sms, messages: Sms[]) {
  const before = useData.getState().pending.length;
  const had = new Set(useSpending.getState().expenses.map((e) => e.id));
  await captureFromInbox(messages);
  const { merges, cards } = sortScan(scanInbox(messages, { known: isKnownService, today: getToday() }).detections, messages, useData.getState().subscriptions);
  merges.forEach((m) => mergeCharges(m.id, m.charges));
  addPending(cards);
  markSynced();
  await aiAfterScan(messages);

  // Say what came in: where the money went and where it was filed.
  await notifyNewPayments(had, Date.parse(text.receivedAt) - 60_000);
  await notifyReview(before);
}

/**
 * The scheduled background check (every ~30 minutes): a few more pages of the first pass through
 * the mailbox while that's still going, then new Gmail receipts. Texts are handled as they arrive.
 */
export async function backgroundCheck() {
  if (!isOnboarded()) return;
  const before = useData.getState().pending.length;
  // Alerts the listener queued while the app was closed come in first.
  const queued = await drainAlerts(await loadInbox());
  for (const a of queued) await paymentArrived(a, await loadInbox()).catch(() => null);
  await syncGmail(true, undefined, BACKGROUND_PAGES).catch(() => null);
  await notifyReview(before);
}

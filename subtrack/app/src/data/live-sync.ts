import { isKnownService } from '@/data/brands';
import { getToday } from '@/data/today';
import * as BackgroundTask from 'expo-background-task';
import { AppState, PermissionsAndroid } from 'react-native';

import { aiAfterScan } from '@/data/ai-sort';
import { BACKGROUND_PAGES, syncGmail } from '@/data/gmail';
import { drainAlerts, registerNotificationApps } from '@/data/notification-feed';
import { isOnboarded } from '@/data/onboarding';
import { notifyNewPayments } from '@/data/payment-alerts';
import { captured, captureFromInbox, refileToSort, useSpending } from '@/data/spending';
import { identify, pendingFor } from '@/data/review-items';
import type { Sms } from '@/data/sample-sms';
import { loadInbox, newSince } from '@/data/sms-inbox';
import { addPending, markSynced, mergeCharges, prunePending, useData, type Pending } from '@/data/store';
import { couldBePlan } from '@/domain/spending';
import { scanInbox } from '@/domain/scan';
import type { Detection, Payment, Subscription } from '@/domain/types';

/**
 * What a scan means for what you already have: charges for plans you track (merged into
 * their history, so prices and rises stay real), and new repeats for Review.
 */
export function sortScan(detections: Detection[], messages: Sms[], tracked: Subscription[]) {
  const merges: { id: string; charges: Payment[] }[] = [];
  const cards: Pending[] = [];
  for (const d of detections) {
    const who = identify(d);
    const named = who.brand !== 'custom' && who.brand !== 'apple';
    const mine = tracked.find((s) => (named ? s.brand === who.brand && s.source === d.source : s.name === who.name));
    if (!mine) cards.push(pendingFor(d, messages));
    else if (d.charges.some((c) => !mine.charges?.some((x) => x.date === c.date))) merges.push({ id: mine.id, charges: d.charges });
  }
  return { merges, cards };
}

/**
 * Keeps the app (subscriptions and the spending log) in step with your payment alerts and Gmail without a manual rescan: on launch and
 * each time the app comes back to the front, a quick native check asks whether any payment
 * alert arrived since last time; only then is the inbox read and sorted. On iOS the "inbox" is the texts the
 * Shortcut handed over (BRIEF.md › I).
 */
const LOOKBACK_MS = 5 * 60_000;

export function startLiveSync() {
  // Cards from before the scan learned that people, gateways and everyday places aren't plans.
  prunePending((p) => p.brand !== 'custom' || p.source === 'gmail' || couldBePlan(p.name.toUpperCase()));
  // And payments waiting in To sort that today's rules can file (people, top-ups…) move now.
  refileToSort();
  // Anything left from before (sorting, Review) gets the AI pass once, if it's on.
  if (isOnboarded()) aiAfterScan();
  // The web preview has no inbox: the sample one fills the spending log once.
  if (process.env.EXPO_OS === 'web') {
    if (isOnboarded() && !captured()) loadInbox().then((m) => captureFromInbox(m).then(() => aiAfterScan(m)));
    if (isOnboarded()) syncGmail();
    return () => {};
  }
  // iOS (BRIEF.md › I) runs the same loop over the texts the Shortcut handed over; the Android-only parts are skipped.
  const android = process.env.EXPO_OS === 'android';
  // Gmail is checked in the background on a schedule (Android picks the moment, every 30 minutes or so).
  if (android) BackgroundTask.registerTaskAsync('subtrack-background-check', { minimumInterval: 30 }).catch(() => null);
  // The notification listener needs to know which apps to read, every start (the list can change with an update).
  if (android) registerNotificationApps();
  // Installs from before both SMS permissions were asked can read the inbox but don't hear texts
  // arrive. With reading allowed, Android grants the other without a prompt.
  if (android) (async () => {
    const { READ_SMS, RECEIVE_SMS } = PermissionsAndroid.PERMISSIONS;
    if ((await PermissionsAndroid.check(READ_SMS)) && !(await PermissionsAndroid.check(RECEIVE_SMS))) await PermissionsAndroid.request(RECEIVE_SMS);
  })().catch(() => null);
  let busy = false;
  const run = async () => {
    if (busy || !isOnboarded()) return;
    busy = true;
    // Gmail runs on its own clock (every few hours), alongside the texts; while the first pass
    // through the mailbox is unfinished, each return to the app moves it on a few pages.
    syncGmail(false, undefined, BACKGROUND_PAGES).catch(() => null);
    try {
      const { lastSyncAt, lastScanAt } = useData.getState();
      const since = Date.parse(lastSyncAt ?? lastScanAt ?? '') || 0;
      // Look back a few minutes: the Messages app can store a text a moment after it arrives.
      // The spending log reads the whole inbox once (installs from before it existed backfill here).
      // App alerts queued while the app was closed are kept first, so the read below includes them.
      const queued = await drainAlerts(await loadInbox());
      if (!queued.length && since && captured() && !(await newSince(since - LOOKBACK_MS))) return;
      const messages = await loadInbox();
      // Payments read here while the app is open get the same phone notification the background task would post.
      const had = captured() ? new Set(useSpending.getState().expenses.map((e) => e.id)) : null;
      const capturing = captureFromInbox(messages).then(() => (had ? notifyNewPayments(had, (since || Date.now()) - LOOKBACK_MS) : undefined));
      const { merges, cards } = sortScan(scanInbox(messages, { known: isKnownService, today: getToday() }).detections, messages, useData.getState().subscriptions);
      merges.forEach((m) => mergeCharges(m.id, m.charges));
      addPending(cards);
      markSynced();
      // With "Use AI" on: new places get sorted and new Review cards checked, in the background.
      capturing.then(() => aiAfterScan(messages));
    } finally {
      busy = false;
    }
  };
  run();
  // Android won't run the headless tasks while the app is on screen, so a text or alert that
  // arrives mid-session waits for the next check: every half minute while the app is in front
  // (a one-row inbox query and a queue read; nothing is read unless something came in).
  let poll: ReturnType<typeof setInterval> | null = setInterval(run, 30_000);
  const sub = AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      run();
      poll ??= setInterval(run, 30_000);
    } else if (poll) {
      clearInterval(poll);
      poll = null;
    }
  });
  return () => {
    sub.remove();
    if (poll) clearInterval(poll);
  };
}

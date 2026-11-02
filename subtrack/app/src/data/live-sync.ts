import { isKnownService } from '@/data/brands';
import { getToday } from '@/data/today';
import * as BackgroundTask from 'expo-background-task';
import { AppState } from 'react-native';

import { aiAfterScan } from '@/data/ai-sort';
import { syncGmail } from '@/data/gmail';
import { isOnboarded } from '@/data/onboarding';
import { captured, captureFromInbox, refileToSort } from '@/data/spending';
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
 * alert arrived since last time; only then is the inbox read and sorted. Android only.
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
  if (process.env.EXPO_OS !== 'android') {
    if (isOnboarded() && !captured()) loadInbox().then((m) => captureFromInbox(m).then(() => aiAfterScan(m)));
    if (isOnboarded()) syncGmail();
    return () => {};
  }
  // Gmail is checked in the background on a schedule (Android picks the moment, every 30 minutes or so).
  BackgroundTask.registerTaskAsync('subtrack-background-check', { minimumInterval: 30 }).catch(() => null);
  let busy = false;
  const run = async () => {
    if (busy || !isOnboarded()) return;
    busy = true;
    // Gmail runs on its own clock (every few hours), alongside the texts.
    syncGmail().catch(() => null);
    try {
      const { lastSyncAt, lastScanAt } = useData.getState();
      const since = Date.parse(lastSyncAt ?? lastScanAt ?? '') || 0;
      // Look back a few minutes: the Messages app can store a text a moment after it arrives.
      // The spending log reads the whole inbox once (installs from before it existed backfill here).
      if (since && captured() && !(await newSince(since - LOOKBACK_MS))) return;
      const messages = await loadInbox();
      const capturing = captureFromInbox(messages);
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
  const sub = AppState.addEventListener('change', (state) => state === 'active' && run());
  return () => sub.remove();
}

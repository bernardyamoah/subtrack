import 'expo-sqlite/localStorage/install';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import PaymentNotifications from '@/modules/payment-notifications';

import type { Sms } from '@/data/sample-sms';
import { appPatterns, fromAlert, withoutTextTwins, type Alert } from '@/domain/notifications';

// Payment notifications, read through Android's notification access: the alerts MoMo and bank
// apps post. Each one is kept on the phone as a text from that sender, so scans and the
// spending log read them with everything else. Android only; the web preview has none.

const android = process.env.EXPO_OS === 'android';
const YEAR_MS = 366 * 86_400_000;
const MAX = 3000;

type Feed = {
  /** Alerts kept as texts, oldest first. */
  alerts: Sms[];
  /** When one last arrived (ISO), or null. */
  lastAt: string | null;
  /** How many have been read in all (the Settings card). */
  count: number;
};

const useFeed = create<Feed>()(persist((): Feed => ({ alerts: [], lastAt: null, count: 0 }), { name: 'subtrack.notifications', storage: createJSONStorage(() => globalThis.localStorage) }));

export const useNotificationFeed = () => useFeed();
const get = () => useFeed.getState();

/** True when notification access is on for subtrack in Android Settings. */
export const notificationsEnabled = () => (android && PaymentNotifications ? PaymentNotifications.isEnabled() : false);

/** Opens Android's notification-access screen. */
export const openNotificationAccess = () => PaymentNotifications?.openSettings();

/** Tells the native listener which apps to read (called on every start, so the list is always current). */
export const registerNotificationApps = () => PaymentNotifications?.setApps(appPatterns);

/** The alerts kept so far, as texts. */
export const alertMessages = (): Sms[] => get().alerts;

/** Keeps new alerts (as texts), each payment once, the last year only. Returns the ones that were new. */
export function addAlerts(incoming: Sms[], texts: Sms[]): Sms[] {
  const { alerts } = get();
  const floor = new Date(Date.now() - YEAR_MS).toISOString();
  const have = new Set(alerts.map((a) => `${a.sender}|${a.receivedAt}|${a.body}`));
  const fresh = withoutTextTwins(incoming, texts).filter((a) => a.receivedAt >= floor && !have.has(`${a.sender}|${a.receivedAt}|${a.body}`));
  if (!fresh.length) return [];
  const all = [...alerts, ...fresh].filter((a) => a.receivedAt >= floor).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt)).slice(-MAX);
  useFeed.setState({ alerts: all, lastAt: fresh[fresh.length - 1].receivedAt, count: get().count + fresh.length });
  return fresh;
}

/** Alerts the listener queued while the app wasn't running, as texts. */
export async function drainAlerts(texts: Sms[]): Promise<Sms[]> {
  if (!android || !PaymentNotifications) return [];
  try {
    const raw: Alert[] = await PaymentNotifications.drain();
    return addAlerts(raw.map(fromAlert).filter((a): a is Sms => a !== null), texts);
  } catch {
    return [];
  }
}

/** Settings → Wipe data: forget every alert, and the ones still queued by the listener. */
export async function wipeAlerts() {
  useFeed.setState({ alerts: [], lastAt: null, count: 0 });
  await PaymentNotifications?.drain();
}

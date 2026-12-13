import 'expo-sqlite/localStorage/install';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getToday, useTodayStore } from '@/data/today';
import { rollForward } from '@/domain/today';
import { priceRise, type PriceRise } from '@/domain/history';
import { heldAsOneTime, type OneTime } from '@/domain/one-time';
import type { Cancelled } from '@/domain/saved';
import type { Payment, Subscription } from '@/domain/types';

// The app's data, saved on the device (zustand persist over the SQLite-backed localStorage).
// It starts empty: the first scan (or the user) fills it. Components read with the hooks;
// everything else uses the actions.

// --- Review inbox: detections waiting for a yes/no ---------------------------------------

export type Pending = {
  id: string;
  brand: string;
  name: string;
  amount: number;
  cycle: Subscription['cycle'];
  nextCharge: string;
  source: Subscription['source'];
  sourceLabel: string;
  category: Subscription['category'];
  seen: number;
  confidence: 'Very likely' | 'Likely';
  band: string;
  evidence: { from: string; text: string };
  /** The charges it was found from, oldest first: kept with the plan if you say yes. */
  charges?: Payment[];
  /** A free trial (from its email): the day it ends and the first charge comes. Kept as the plan's `trialEnds`. */
  trial?: string;
};

// --- Reminders: one per subscription, default 2 days before at 8:00 ----------------------

export type Reminder = {
  on: boolean;
  daysBefore: 0 | 1 | 2 | 3 | 7;
  hour: 8 | 12 | 18;
  onTheDay: boolean;
};
export const DEFAULT_REMINDER: Reminder = {
  on: true,
  daysBefore: 2,
  hour: 8,
  onTheDay: false,
};

type Data = {
  subscriptions: Subscription[];
  pending: Pending[];
  reminders: Record<string, Reminder>;
  /** The reminder new subscriptions start with (Settings → Default reminder). */
  fallback: Reminder;
  /** Payment messages the last scan read (Settings' privacy card). */
  paymentsRead: number;
  lastScanAt: string | null;
  /** Review cards you said no to: a later scan doesn't ask again. */
  dismissed: string[];
  /** When the app last checked the inbox for new payment alerts on its own (on open). */
  lastSyncAt: string | null;
  /** Plans marked cancelled, as they were, with the day (Cancelled's "Saved this year"). Older cancellations weren't kept. */
  cancelled: Cancelled[];
  /** Payments you said were one-time: the same service and price isn't offered as a plan until it truly repeats. */
  oneTime: OneTime[];
};

const empty = (): Data => ({ subscriptions: [], pending: [], reminders: {}, fallback: DEFAULT_REMINDER, paymentsRead: 0, lastScanAt: null, dismissed: [], lastSyncAt: null, cancelled: [], oneTime: [] });

export const useData = create<Data>()(
  persist(empty, {
    name: 'subtrack.data',
    version: 1,
    storage: createJSONStorage(() => globalThis.localStorage),
    // Renewals that passed while the app was closed move to their next date.
    merge: (saved, current) => {
      const d = { ...current, ...(saved as Partial<Data>) };
      return { ...d, subscriptions: d.subscriptions.map((s) => ({ ...s, nextCharge: rollForward(s.nextCharge, s.cycle, getToday()) })) };
    },
  }),
);
const get = useData.getState;
const set = useData.setState;

// Renewals that pass while the app stays open move on too, the moment the date changes.
useTodayStore.subscribe(({ today }) =>
  set((d) => {
    const rolled = d.subscriptions.map((s) => {
      const next = rollForward(s.nextCharge, s.cycle, today);
      return next === s.nextCharge ? s : { ...s, nextCharge: next };
    });
    // Nothing renewed: the same state, so nothing re-renders.
    return rolled.some((s, i) => s !== d.subscriptions[i]) ? { subscriptions: rolled } : d;
  }),
);

// --- Subscriptions ------------------------------------------------------------------------

export const useSubscriptions = () => useData((d) => d.subscriptions);
/** Price rises in the plans you track, read from their real charges. */
export function usePriceChanges() {
  const subs = useSubscriptions();
  return useMemo(() => subs.map(priceRise).filter((p): p is PriceRise => !!p), [subs]);
}
export const getSubscription = (id: string) => get().subscriptions.find((s) => s.id === id);

const rolled = (s: Subscription): Subscription => ({ ...s, nextCharge: rollForward(s.nextCharge, s.cycle, getToday()) });

export function addSubscription(s: Omit<Subscription, 'id'>) {
  const id = `${s.brand}-${Date.now().toString(36)}`;
  // A detected plan's renewal can already be behind today (a charge read late): start it on the next one.
  set((d) => ({ subscriptions: [...d.subscriptions, rolled({ since: getToday(), ...s, id })] }));
  return id;
}

export function updateSubscription(id: string, patch: Partial<Omit<Subscription, 'id'>>) {
  set((d) => ({ subscriptions: d.subscriptions.map((s) => (s.id === id ? rolled({ ...s, ...patch }) : s)) }));
}

/** Puts a removed subscription back with its original id (undo after cancelling, which forgets the cancellation). */
export function restoreSubscription(s: Subscription) {
  if (get().subscriptions.some((x) => x.id === s.id)) return;
  set((d) => ({ subscriptions: [...d.subscriptions, s], cancelled: d.cancelled.filter((x) => x.id !== s.id) }));
}

export const useCancelled = () => useData((d) => d.cancelled);

/** "I cancelled it": the plan leaves the list and is kept, with today's date, for what cancelling has saved. */
export function cancelSubscription(id: string) {
  const s = getSubscription(id);
  if (!s) return;
  set((d) => ({ subscriptions: d.subscriptions.filter((x) => x.id !== id), cancelled: [...d.cancelled.filter((x) => x.id !== id), { ...s, cancelledAt: getToday() }] }));
}

/**
 * New charges for a plan you track (from a rescan): merged in by date, and the plan's price
 * follows its latest charge, so a rise shows up as one.
 */
export function mergeCharges(id: string, charges: Payment[]) {
  set((d) => ({
    subscriptions: d.subscriptions.map((s) => {
      if (s.id !== id) return s;
      const byDate = new Map([...(s.charges ?? []), ...charges].map((c) => [c.date, c]));
      const merged = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
      return { ...s, charges: merged, amount: merged[merged.length - 1]?.amount ?? s.amount };
    }),
  }));
}

export function removeSubscription(id: string) {
  set((d) => ({ subscriptions: d.subscriptions.filter((s) => s.id !== id) }));
}

/** True when this brand is already tracked (used to avoid duplicates from receipts and rescans). */
export const isTracked = (brand: string) => get().subscriptions.some((s) => s.brand === brand);

// --- Review inbox -------------------------------------------------------------------------

export const usePending = () => useData((d) => d.pending);
export const getPending = (id: string) => get().pending.find((p) => p.id === id);

/** Edits from the review card (name, amount, cycle, date, source) before deciding. */
export function updatePending(id: string, patch: Partial<Pending>) {
  set((d) => ({ pending: d.pending.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
}

/** A decision was made on this card: it leaves the queue. A "no" is remembered so it isn't asked again. */
export function resolvePending(id: string, keep: boolean) {
  set((d) => ({ pending: d.pending.filter((p) => p.id !== id), dismissed: keep ? d.dismissed : [...d.dismissed, id] }));
}

/** Undo a decision: the card goes back to the front of the queue. */
export function restorePending(p: Pending) {
  set((d) => ({ pending: d.pending.some((x) => x.id === p.id) ? d.pending : [p, ...d.pending], dismissed: d.dismissed.filter((id) => id !== p.id) }));
}

/** New Review cards from a scan, minus ones already waiting or already turned down. */
export function addPending(cards: Pending[]) {
  set((d) => ({ pending: [...d.pending, ...cards.filter((c) => !d.pending.some((x) => x.id === c.id) && !d.dismissed.includes(c.id) && !heldAsOneTime(d.oneTime, c))] }));
}

/** "It was one-time": remembered, so the detector holds it back. */
export function markOneTime(m: OneTime) {
  set((d) => ({ oneTime: [...d.oneTime, m] }));
}

/** Undo of a one-time mark: that mark only (by reference), not others for the same service. */
export function unmarkOneTime(m: OneTime) {
  set((d) => ({ oneTime: d.oneTime.filter((x) => x !== m) }));
}

/** Drops waiting Review cards that fail `keep` (the scan no longer offers them). They aren't marked as turned down. */
export function prunePending(keep: (p: Pending) => boolean) {
  set((d) => (d.pending.every(keep) ? d : { pending: d.pending.filter(keep) }));
}

export const markSynced = () => set({ lastSyncAt: new Date().toISOString() });

// --- Reminders ----------------------------------------------------------------------------

export const useReminders = () => useData((d) => d.reminders);
export const defaultReminder = () => get().fallback;
export const reminderFor = (all: Record<string, Reminder>, id: string) => all[id] ?? get().fallback;

export function setReminder(id: string, r: Reminder) {
  set((d) => ({ reminders: { ...d.reminders, [id]: r } }));
}

/** Back to no reminder of its own (it follows the default again): for Undo. */
export function clearReminder(id: string) {
  set((d) => {
    const reminders = { ...d.reminders };
    delete reminders[id];
    return { reminders };
  });
}

/** Settings → Default reminder: new subscriptions use it; with `applyToAll`, every current one does too. */
export function setDefaultReminder(r: Reminder, applyToAll: boolean) {
  set((d) => ({ fallback: r, reminders: applyToAll ? Object.fromEntries(d.subscriptions.map((s) => [s.id, r])) : { ...d.reminders } }));
}

/** A finished scan: add what it found (skipping plans already tracked), queue what needs a look, note how much it read. */
export function addScanResults(found: Omit<Subscription, 'id'>[], toReview: Pending[], paymentsRead: number) {
  set((d) => {
    const fresh = found.filter((f) => !d.subscriptions.some((s) => s.brand === f.brand && s.amount === f.amount) && !heldAsOneTime(d.oneTime, f));
    const now = Date.now().toString(36);
    return {
      subscriptions: [...d.subscriptions, ...fresh.map((f, i) => ({ ...f, id: `${f.brand}-${now}${i}`, nextCharge: rollForward(f.nextCharge, f.cycle, getToday()) }))],
      pending: [...d.pending, ...toReview.filter((p) => !d.pending.some((x) => x.id === p.id) && !d.dismissed.includes(p.id) && !heldAsOneTime(d.oneTime, p))],
      paymentsRead,
      lastScanAt: new Date().toISOString(),
    };
  });
}

/** Settings → Wipe data: the plans, with their charges and reminders. Review and the scan stats stay. */
export function wipeSubscriptions() {
  set({ subscriptions: [], reminders: {}, cancelled: [] });
}

/** Settings → Wipe data: the Review queue, including the cards you turned down (they may come back on the next scan). */
export function wipeReview() {
  set({ pending: [], dismissed: [] });
}

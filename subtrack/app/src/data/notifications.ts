import type { Href } from 'expo-router';

import { useToday } from '@/data/today';
import { setPrefs, usePrefs } from '@/data/prefs';
import { useData, usePending, usePriceChanges, useSubscriptions } from '@/data/store';
import { chargedAs, timeOf, timesOf, useRecentTwice, useSpending } from '@/data/spending';
import { cedi, daysUntil, isMasked } from '@/domain/money';
import { onTrial } from '@/domain/trials';

export type Note = {
  id: string;
  when: 'today' | 'earlier';
  time: string;
  title: string;
  detail: string;
  href: Href;
  brand?: string;
  brandName?: string;
  badge?: { ios: string; android: string; tone: 'sun' | 'tomato' | 'mint' | 'alert' };
  /** The plan it's about (due and price-rise notes): the card's buttons act on it. */
  subId?: string;
  /** The charge behind it: the latest logged charge of a risen plan (for its proof), or a double charge's group id. */
  chargeId?: string;
};

// What has been read, saved by the prefs store.
export const markRead = (ids: string[]) => setPrefs({ readNotes: [...new Set([...usePrefs.getState().readNotes, ...ids])] });
/**
 * Kept Home needs (`need:` ids) for review queues and double charges that have since gone, so the list doesn't grow forever.
 * Never on an empty list, and only once the data, spending and prefs stores have loaded: their storage is synchronous, so
 * they hydrate as they're created, but a list built from not-yet-loaded data would wipe every kept need.
 */
export const pruneKeptNeeds = (current: string[]) => {
  if (!current.length || ![useData, useSpending, usePrefs].every((s) => s.persist.hasHydrated())) return;
  const read = usePrefs.getState().readNotes;
  const live = new Set(current);
  const next = read.filter((id) => !/^need:(review|twice)-/.test(id) || live.has(id));
  if (next.length !== read.length) setPrefs({ readNotes: next });
};
const useSeen = () => {
  const ids = usePrefs((s) => s.readNotes);
  return new Set(ids);
};

/** The feed, built from what the app already knows: charges due soon, detections to review, price rises, the last scan. */
export function useNotifications() {
  const today = useToday();
  const subs = useSubscriptions();
  const priceChanges = usePriceChanges();
  const pending = usePending();
  const read = useSeen();
  const notes: Note[] = [];

  for (const s of [...subs].sort((a, b) => a.nextCharge.localeCompare(b.nextCharge))) {
    const d = daysUntil(s.nextCharge, today);
    if (d < 0 || d > 2) continue;
    notes.push({
      id: `due-${s.id}-${s.nextCharge}`,
      when: 'today',
      time: '8:00',
      // A free trial ending says so: the first charge is the one to catch.
      title: onTrial(s, today) ? (d === 0 ? `${s.name} trial ends today` : `${s.name} trial ends ${d === 1 ? 'tomorrow' : `in ${d} days`}`) : d === 0 ? `${s.name} renews today` : `${s.name} renews in ${d} day${d > 1 ? 's' : ''}`,
      detail: onTrial(s, today) && !(s.amount > 0) ? 'Free until then' : `${cedi(s.amount)} from ${s.sourceLabel}`,
      href: `/sub/${s.id}`,
      brand: s.brand,
      brandName: s.name,
      subId: s.id,
    });
  }
  if (pending.length)
    notes.splice(1, 0, {
      id: `review-${pending.map((p) => p.id).join('-')}`,
      when: 'today',
      time: '7:40',
      title: `${pending.length} new to review`,
      detail: `${pending
        .map((p) => p.name.split(' ')[0])
        .join(', ')
        .replace(/, ([^,]*)$/, ' and $1')} look like subscriptions.`,
      href: '/review',
      badge: { ios: 'tray', android: 'inbox', tone: 'sun' },
    });
  const expenses = useSpending((x) => x.expenses);
  for (const p of priceChanges) {
    const s = subs.find((x) => x.id === p.id);
    if (!s) continue;
    notes.push({
      id: `rise-${p.id}-${p.sinceDate}`,
      when: 'earlier',
      time: new Date(p.sinceDate + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
      title: `${s.name} went up ${Math.round(((p.to - p.from) / p.from) * 100)}%`,
      detail: `${cedi(p.from)} → ${cedi(p.to)} since ${new Date(p.sinceDate + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' })}`,
      href: `/sub/${s.id}`,
      badge: { ios: 'arrow.up.right', android: 'trending_up', tone: 'tomato' },
      subId: s.id,
      chargeId: expenses.filter((e) => e.subId === s.id && !e.refunded).sort((a, b) => (b.at ?? b.date).localeCompare(a.at ?? a.date))[0]?.id,
    });
  }
  // Charged twice (or more) in the last week: one note per group, on its latest charge (K27t).
  const twice = useRecentTwice(today);
  for (const { e, group: g } of twice) {
    notes.push({
      id: `twice-${e.id}-${g.length}`,
      when: e.date === today ? 'today' : 'earlier',
      time: e.date === today ? timeOf(e.at!) : new Date(e.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }),
      title: `Charged ${g.length === 2 ? 'twice' : `${g.length} times`} at ${e.name}?`,
      // chargedAs() always shows the figure (the refund message needs it); cedi() masks while amounts are hidden.
      detail: `${isMasked() ? cedi(e.amount) : chargedAs(e)} at ${timesOf(g)}`,
      href: `/twice/${e.id}`,
      chargeId: e.id,
      badge: { ios: 'doc.on.doc', android: 'content_copy', tone: 'alert' },
    });
  }
  const lastScanAt = useData((d) => d.lastScanAt);
  if (lastScanAt)
    notes.push({
      id: `scan-${lastScanAt.slice(0, 10)}`,
      when: 'earlier',
      time: new Date(lastScanAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
      title: 'Scan finished',
      detail: `${subs.length} subscriptions · ${cedi(subs.reduce((n, s) => n + (s.cycle === 'yearly' ? s.amount / 12 : s.amount), 0))} a month`,
      href: '/spend/category/subscriptions',
      badge: { ios: 'checkmark.seal', android: 'task_alt', tone: 'mint' },
    });

  const unread = notes.filter((n) => !read.has(n.id)).length;
  return { notes: notes.map((n) => ({ ...n, unread: !read.has(n.id) })), unread };
}

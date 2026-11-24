import type { Href } from 'expo-router';

import { useToday } from '@/data/today';
import { setPrefs, usePrefs } from '@/data/prefs';
import { useData, usePending, usePriceChanges, useSubscriptions } from '@/data/store';
import { cedi, daysUntil } from '@/domain/money';

export type Note = { id: string; when: 'today' | 'earlier'; time: string; title: string; detail: string; href: Href; brand?: string; brandName?: string; badge?: { ios: string; android: string; tone: 'sun' | 'tomato' | 'mint' } };

// What has been read, saved by the prefs store.
export const markRead = (ids: string[]) => setPrefs({ readNotes: [...new Set([...usePrefs.getState().readNotes, ...ids])] });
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
      title: d === 0 ? `${s.name} renews today` : `${s.name} renews in ${d} day${d > 1 ? 's' : ''}`,
      detail: `${cedi(s.amount)} from ${s.sourceLabel}`,
      href: `/sub/${s.id}`,
      brand: s.brand,
      brandName: s.name,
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

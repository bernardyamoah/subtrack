import { chargeHistory } from '@/domain/history';
import { getToday } from '@/data/today';
import type { Subscription } from '@/domain/types';

/** What a plan has charged since we started tracking it: the charges (newest first), their total, and the start. */
export function chargeSummary(sub: Subscription, today = getToday()) {
  const since = sub.since ?? today;
  const charges = chargeHistory([sub], since, today);
  return { charges, paid: charges.reduce((n, c) => n + c.amount, 0), since };
}

export const monthYear = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

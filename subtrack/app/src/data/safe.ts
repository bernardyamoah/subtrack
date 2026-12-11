import { useMemo } from 'react';

import { useSettings } from '@/data/settings';
import { useBalances, useExpenses, useLeftOut, useSpending } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { safeToSpend, type Payday, type Safe } from '@/domain/safe';

/**
 * Safe to spend today, from the balances your texts reported, your plans and your payday.
 * `ready` is false without a balance to start from (no texts read yet, or none that show one);
 * `safe` is null until a payday is set. Accounts left out on the Account sheet aren't counted.
 */
export function useSafe(): { ready: boolean; payday?: Payday; safe: Safe | null } {
  const all = useBalances();
  const leftOut = useLeftOut();
  const balances = useMemo(() => all.filter((b) => !leftOut.includes(b.source)), [all, leftOut]);
  const subs = useSubscriptions();
  const expenses = useExpenses();
  // The log as stored: what left each account this morning is added back at its full amount.
  const raw = useSpending((s) => s.expenses);
  const today = useToday();
  const { payday } = useSettings();
  return useMemo(() => ({ ready: balances.length > 0, payday, safe: payday ? safeToSpend({ balances, subs, payday, today, expenses, raw }) : null }), [balances, subs, expenses, raw, today, payday]);
}

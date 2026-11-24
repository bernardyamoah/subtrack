import { useMemo } from 'react';

import { useSettings } from '@/data/settings';
import { useBalances, useExpenses } from '@/data/spending';
import { useSubscriptions } from '@/data/store';
import { useToday } from '@/data/today';
import { safeToSpend, type Payday, type Safe } from '@/domain/safe';

/**
 * Safe to spend today, from the balances your texts reported, your plans and your payday.
 * `ready` is false without a balance to start from (no texts read yet, or none that show one);
 * `safe` is null until a payday is set.
 */
export function useSafe(): { ready: boolean; payday?: Payday; safe: Safe | null } {
  const balances = useBalances();
  const subs = useSubscriptions();
  const expenses = useExpenses();
  const today = useToday();
  const { payday } = useSettings();
  return useMemo(() => ({ ready: balances.length > 0, payday, safe: payday ? safeToSpend({ balances, subs, payday, today, expenses }) : null }), [balances, subs, expenses, today, payday]);
}

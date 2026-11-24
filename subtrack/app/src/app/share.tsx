import { useLocalSearchParams } from 'expo-router';

import { ShareSheet } from '@/components/share-sheet';
import { useSubscriptions } from '@/data/store';

/**
 * K62 Share, presented as a bottom sheet over the page it came from (Home, a subscription, Spending).
 * `kind`: subscriptions (the month's plans), spending (`month`, "2026-11") or sub (`id`: that one plan).
 */
export default function Share() {
  const { kind, month, id } = useLocalSearchParams<{ kind?: string; month?: string; id?: string }>();
  const sub = useSubscriptions().find((s) => s.id === id);
  return <ShareSheet initial={kind === 'spending' ? 'spending' : 'subscriptions'} month={month} sub={kind === 'sub' ? sub : undefined} />;
}

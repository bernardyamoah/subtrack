import 'expo-sqlite/localStorage/install';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ListSort } from '@/domain/list-sort';

export type ThemePref = 'system' | 'light' | 'dark';

/** Everything the app remembers on the device between launches. */
export type Prefs = {
  theme: ThemePref;
  hideAmounts: boolean;
  onboarded: boolean;
  readNotes: string[];
  /** A receipt longer than one page: saved as pages (true, the default) or as one long image. */
  receiptSplit: boolean;
  /** How each month list is ordered: Home's "This month", Calendar's days, Spending's payments. */
  homeSort: ListSort;
  calendarSort: ListSort;
  spendSort: ListSort;
};

// Before zustand, each of these lived under its own key. Read those once so nobody loses
// their theme or gets sent back through onboarding by the switch.
function legacy(): Prefs {
  const get = (k: string) => {
    try {
      return globalThis.localStorage?.getItem(k) ?? null;
    } catch {
      return null;
    }
  };
  const theme = get('subtrack.theme');
  let readNotes: string[] = [];
  try {
    readNotes = JSON.parse(get('subtrack.readNotes') ?? '[]');
  } catch {}
  return {
    theme: theme === 'light' || theme === 'dark' ? theme : 'system',
    hideAmounts: get('subtrack.hideAmounts') === '1',
    onboarded: get('subtrack.onboarded') === '1',
    readNotes,
    receiptSplit: true,
    homeSort: 'newest',
    calendarSort: 'newest',
    spendSort: 'newest',
  };
}

// localStorage is synchronous (SQLite-backed on Android, the browser's own on web), so the
// store is hydrated before the first render: the onboarding redirect and theme never flicker.
export const usePrefs = create<Prefs>()(
  persist(() => legacy(), {
    name: 'subtrack.prefs',
    storage: createJSONStorage(() => globalThis.localStorage),
  }),
);

export const setPrefs = (patch: Partial<Prefs>) => usePrefs.setState(patch);

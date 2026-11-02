import { AppState } from 'react-native';
import { create } from 'zustand';

import { todayISO } from '@/domain/today';

// "Today" as a live value. Android keeps the app alive for days in the background, so a date
// read once at launch goes stale: on Tuesday, Sunday's "in 4 days" would still show. It's
// re-read whenever the app comes back to the front and at local midnight while it's open.

export const useTodayStore = create<{ today: string }>(() => ({ today: todayISO() }));

/** Today's local date (YYYY-MM-DD). Components re-render when the day changes. */
export const useToday = () => useTodayStore((s) => s.today);
/** Today's local date, for code outside components. */
export const getToday = () => useTodayStore.getState().today;

const refresh = () => {
  const today = todayISO();
  if (today !== getToday()) useTodayStore.setState({ today });
};

/** Starts watching for the date to change. Returns a stop function. */
export function startDayWatch() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  // Wake just after the next local midnight (a second late, so the new date has definitely started).
  const arm = () => {
    clearTimeout(timer);
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    timer = setTimeout(() => {
      refresh();
      arm();
    }, midnight.getTime() - now.getTime());
  };
  arm();
  // Timers don't run while the app is in the background, and the clock or time zone can change: check on return.
  const sub = AppState.addEventListener('change', (state) => {
    if (state !== 'active') return;
    refresh();
    arm();
  });
  return () => {
    clearTimeout(timer);
    sub.remove();
  };
}

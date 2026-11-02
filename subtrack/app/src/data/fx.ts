import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// Today's dollar rate, for card charges made in USD. Fetched once a day from a free public
// rate service: the request carries nothing about you, only "USD rates, please". Offline, the
// last rate stands. You can set your own in Settings › Currency, and then it's never fetched.

type Fx = {
  /** Cedis per US dollar. */
  usd: number | null;
  /** When it was fetched (ISO), or null for one you set. */
  fetchedAt: string | null;
  /** True when you set the rate yourself. */
  manual: boolean;
};

export const useFx = create<Fx>()(
  persist((): Fx => ({ usd: null, fetchedAt: null, manual: false }), { name: 'subtrack.fx', storage: createJSONStorage(() => globalThis.localStorage) }),
);

const DAY = 86_400_000;
const URL = 'https://open.er-api.com/v6/latest/USD';

export const usdRate = () => useFx.getState().usd ?? undefined;

/** Refresh the rate if it's a day old (or never fetched). Quietly keeps the last one on failure. */
export async function refreshRate(): Promise<number | undefined> {
  const { manual, fetchedAt, usd } = useFx.getState();
  if (manual || (usd && fetchedAt && Date.now() - Date.parse(fetchedAt) < DAY)) return usd ?? undefined;
  try {
    const res = await fetch(URL);
    const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
    const ghs = data.result === 'success' ? data.rates?.GHS : undefined;
    if (ghs && ghs > 0) useFx.setState({ usd: Math.round(ghs * 100) / 100, fetchedAt: new Date().toISOString(), manual: false });
  } catch {
    // Offline: the last rate stands.
  }
  return useFx.getState().usd ?? undefined;
}

/** Settings → Wipe data → Settings: forget the rate (fetched again on the next read). */
export const resetFx = () => useFx.setState({ usd: null, fetchedAt: null, manual: false });

/** Settings › Currency: your own rate (stops the daily fetch), or back to today's. */
export function setManualRate(usd: number | null) {
  if (usd && usd > 0) useFx.setState({ usd, fetchedAt: null, manual: true });
  else {
    useFx.setState({ manual: false, fetchedAt: null });
    refreshRate();
  }
}

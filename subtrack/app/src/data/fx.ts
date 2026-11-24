import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getSettings, subscribeSettings } from '@/data/settings';
import type { CurrencyCode } from '@/domain/currency';

// Today's exchange rates against your home currency, for charges in another one (a dollar
// Netflix in Ghana, a euro hotel in London). Fetched once a day from a free public rate service:
// the request carries nothing about you, only "rates for this currency, please". Offline, the
// last rates stand. You can set your own for any currency in Settings › Currency.

type Fx = {
  /** The currency the rates are quoted against (your home currency when they were fetched). */
  base: CurrencyCode;
  /** Units of each currency per one unit of `base` (from the rate service). */
  rates: Record<CurrencyCode, number>;
  /** When they were fetched (ISO), or null. */
  fetchedAt: string | null;
  /** Rates you set yourself: home units per one unit of that currency. They win over fetched ones. */
  manual: Record<CurrencyCode, number>;
  /** Ghana's original dollar rate (cedis per dollar), kept for screens that still show it. */
  usd: number | null;
};

const blank = (): Fx => ({ base: 'GHS', rates: {}, fetchedAt: null, manual: {}, usd: null });

export const useFx = create<Fx>()(
  persist(blank, {
    name: 'subtrack.fx',
    version: 1,
    storage: createJSONStorage(() => globalThis.localStorage),
    // v0 held one dollar rate (cedis per dollar) and whether you'd set it yourself.
    migrate: (saved, version) => {
      const old = saved as { usd?: number | null; fetchedAt?: string | null; manual?: boolean };
      if (version < 1) return { ...blank(), usd: old.usd ?? null, fetchedAt: old.fetchedAt ?? null, rates: old.usd ? { USD: 1 / old.usd } : {}, manual: old.manual && old.usd ? { USD: old.usd } : {} };
      return saved as Fx;
    },
  }),
);

const DAY = 86_400_000;
const URL = (base: CurrencyCode) => `https://open.er-api.com/v6/latest/${base}`;
const home = () => getSettings().home;

/** How many home units one unit of `code` is worth today (1 for the home currency), or undefined without a rate. */
export function homePer(code: CurrencyCode): number | undefined {
  const { base, rates, manual } = useFx.getState();
  if (code === home()) return 1;
  if (manual[code]) return manual[code];
  if (base !== home()) return undefined;
  const r = rates[code];
  return r && r > 0 ? Math.round((1 / r) * 10_000) / 10_000 : undefined;
}

/** Ghana's dollar rate (cedis per dollar), kept for older callers. */
export const usdRate = () => homePer('USD');

/** Refresh the rates if they're a day old, for another home currency, or never fetched. Quietly keeps the last ones on failure. */
export async function refreshRate(): Promise<(code: CurrencyCode) => number | undefined> {
  const { base, fetchedAt } = useFx.getState();
  const fresh = base === home() && fetchedAt && Date.now() - Date.parse(fetchedAt) < DAY;
  if (!fresh) {
    try {
      const res = await fetch(URL(home()));
      const data = (await res.json()) as { result?: string; rates?: Record<string, number> };
      if (data.result === 'success' && data.rates) {
        const usd = data.rates.USD ? Math.round((1 / data.rates.USD) * 100) / 100 : null;
        useFx.setState({ base: home(), rates: data.rates, fetchedAt: new Date().toISOString(), usd });
      }
    } catch {
      // Offline: the last rates stand.
    }
  }
  return homePer;
}

/** Settings → Wipe data → Settings: forget the rates (fetched again on the next read). */
export const resetFx = () => useFx.setState(blank());

/** Settings › Currency: your own rate for a currency (home units per one of it), or back to today's. */
export function setManualRate(perUnit: number | null, code: CurrencyCode = 'USD') {
  const manual = { ...useFx.getState().manual };
  if (perUnit && perUnit > 0) manual[code] = perUnit;
  else delete manual[code];
  useFx.setState({ manual, ...(code === 'USD' ? { usd: perUnit && perUnit > 0 ? perUnit : null } : {}) });
  if (!perUnit) refreshRate();
}

// A new home currency needs rates against it.
subscribeSettings((s, prev) => {
  if (s.home !== prev.home) refreshRate();
});

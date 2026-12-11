import { useSyncExternalStore } from 'react';

import { setPrefs, usePrefs } from '@/data/prefs';
import { homePer, useFx } from '@/data/fx';
import { getSettings, subscribeSettings } from '@/data/settings';
import { amountsKey, setHomeCurrency, setMasked, setShowIn } from '@/domain/money';

// Home's eye button: hide every amount on screen (for checking the app in public). Saved by the prefs store.
// cedi() reads a module flag, so keep it in step with the store from the start.
setMasked(usePrefs.getState().hideAmounts);
usePrefs.subscribe((s) => setMasked(s.hideAmounts));

export const setAmountsHidden = (v: boolean) => setPrefs({ hideAmounts: v });


// Settings → Currency: the home currency every amount is kept in, and the one they're shown in
// (another one converts at today's or your own rate). Like the mask, cedi() reads module values,
// so keep them in step with both stores.
const syncDollars = () => {
  const { home, showIn } = getSettings();
  setHomeCurrency(home);
  setShowIn(showIn !== home ? showIn : null, showIn !== home ? (homePer(showIn) ?? null) : null);
};
syncDollars();
subscribeSettings(syncDollars);
useFx.subscribe(syncDollars);

// The stores cedi() follows; this module's own listeners above were added first, so the module values are already
// up to date when a screen hears of a change.
const subscribeAmounts = (onChange: () => void) => {
  const offs = [usePrefs.subscribe(onChange), subscribeSettings(onChange), useFx.subscribe(onChange)];
  return () => offs.forEach((off) => off());
};
/** A key that changes whenever written figures would: hidden or shown, the currency, its rate. Key a subtree on it to redraw memoised figures. */
export const useAmountsKey = () => useSyncExternalStore(subscribeAmounts, amountsKey);

/** Subscribe a screen so it re-renders (re-masking and re-converting its figures) when amounts are hidden or shown, or the currency or its rate changes. */
export const useAmountsHidden = () => {
  useAmountsKey();
  return usePrefs((s) => s.hideAmounts);
};

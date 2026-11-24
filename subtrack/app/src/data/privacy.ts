import { setPrefs, usePrefs } from '@/data/prefs';
import { homePer, useFx } from '@/data/fx';
import { getSettings, subscribeSettings } from '@/data/settings';
import { setHomeCurrency, setMasked, setShowIn } from '@/domain/money';

// Home's eye button: hide every amount on screen (for checking the app in public). Saved by the prefs store.
// cedi() reads a module flag, so keep it in step with the store from the start.
setMasked(usePrefs.getState().hideAmounts);
usePrefs.subscribe((s) => setMasked(s.hideAmounts));

export const setAmountsHidden = (v: boolean) => setPrefs({ hideAmounts: v });

/** Subscribe a screen so it re-renders (and re-masks its figures) when amounts are shown or hidden. */
export const useAmountsHidden = () => usePrefs((s) => s.hideAmounts);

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

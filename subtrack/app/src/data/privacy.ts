import { setPrefs, usePrefs } from '@/data/prefs';
import { useFx } from '@/data/fx';
import { getSettings, subscribeSettings } from '@/data/settings';
import { setMasked, setShowDollars } from '@/domain/money';

// Home's eye button: hide every amount on screen (for checking the app in public). Saved by the prefs store.
// cedi() reads a module flag, so keep it in step with the store from the start.
setMasked(usePrefs.getState().hideAmounts);
usePrefs.subscribe((s) => setMasked(s.hideAmounts));

export const setAmountsHidden = (v: boolean) => setPrefs({ hideAmounts: v });

/** Subscribe a screen so it re-renders (and re-masks its figures) when amounts are shown or hidden. */
export const useAmountsHidden = () => usePrefs((s) => s.hideAmounts);

// Settings → Currency → US dollar: every amount shows in dollars at today's (or your own) rate.
// Like the mask, cedi() reads a module value, so keep it in step with both stores.
const syncDollars = () => setShowDollars(getSettings().showIn === 'USD' ? (useFx.getState().usd ?? null) : null);
syncDollars();
subscribeSettings(syncDollars);
useFx.subscribe(syncDollars);

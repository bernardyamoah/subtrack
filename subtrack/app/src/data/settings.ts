import 'expo-sqlite/localStorage/install';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Payday } from '@/domain/safe';
import type { PaymentSource } from '@/domain/types';

// Preferences from the Settings tab, saved on the device.
export type Settings = {
  sms: boolean;
  senders: Record<PaymentSource, boolean>;
  usdInCedis: boolean;
  trials: boolean;
  /** "Use AI": you said yes to the AI sorting payments and checking scans (asked once, on first use). */
  aiSortOk: boolean;
  /** Where you are (ISO country): which payment texts and app alerts the app reads for you. */
  country: string;
  /** Your home currency: every amount is stored in it. Set at onboarding from the country. */
  home: string;
  /** What amounts show in: the home currency, or another one converted at today's (or your own) rate. */
  showIn: string;
  /** When money comes in (safe to spend counts the days to it). Unset until you pick it. */
  payday?: Payday;
};

const useSettingsStore = create<Settings>()(
  persist(
    (): Settings => ({
      sms: true,
      senders: { mtnmomo: true, telecelcash: true, atmoney: true, ecobank: true, gcb: true, stanbic: true, absa: true, fidelity: true, calbank: true, stanchart: true, mpesa: true, airtelmoney: true, orangemoney: true, moovmoney: true, tigopesa: true, gtbank: true, accessbank: true, zenith: true, firstbank: true, uba: true, unionbank: true, hdfc: true, icici: true, sbi: true, axis: true, kotak: true, bob: true, pnb: true, canara: true, idfc: true, yesbank: true, indusind: true, paytm: true, phonepe: true, gmail: true },
      // Not connected until the person connects it (onboarding or Settings).
      usdInCedis: true,
      trials: true,
      aiSortOk: false,
      country: 'GH',
      home: 'GHS',
      showIn: 'GHS',
    }),
    { name: 'subtrack.settings', storage: createJSONStorage(() => globalThis.localStorage) },
  ),
);

export const useSettings = () => useSettingsStore();
/** The settings, for code outside components. */
export const getSettings = () => useSettingsStore.getState();
export const subscribeSettings = useSettingsStore.subscribe;
/** Settings → Wipe data → Settings: back to the defaults. */
export const resetSettings = () => useSettingsStore.setState(useSettingsStore.getInitialState());
export const updateSettings = (patch: Partial<Settings>) => useSettingsStore.setState(patch);

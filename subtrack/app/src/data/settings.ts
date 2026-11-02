import 'expo-sqlite/localStorage/install';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { PaymentSource } from '@/domain/types';

// Preferences from the Settings tab, saved on the device.
export type Settings = {
  sms: boolean;
  senders: Record<PaymentSource, boolean>;
  usdInCedis: boolean;
  trials: boolean;
  /** "Use AI": you said yes to the AI sorting payments and checking scans (asked once, on first use). */
  aiSortOk: boolean;
  /** What amounts show in: cedis (stored) or dollars (converted at today's or your own rate). */
  showIn: 'GHS' | 'USD';
};

const useSettingsStore = create<Settings>()(
  persist(
    (): Settings => ({
      sms: true,
      senders: { mtnmomo: true, telecelcash: true, atmoney: true, ecobank: true, gcb: true, stanbic: true, absa: true, fidelity: true, calbank: true, stanchart: true, gmail: true },
      // Not connected until the person connects it (onboarding or Settings).
      usdInCedis: true,
      trials: true,
      aiSortOk: false,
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

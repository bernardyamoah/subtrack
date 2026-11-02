// Bernard's sample data, the same set used across every screen in the designs.
// "Today" in the mockups is Tue 3 Nov 2026.
import type { Subscription } from '@/domain/types';

const sub = (s: Subscription) => s;

export const subscriptions: Subscription[] = [
  sub({ id: 'dstv', brand: 'dstv', name: 'DStv Compact', amount: 420, cycle: 'monthly', nextCharge: '2026-12-01', source: 'mtnmomo', sourceLabel: 'MTN MoMo', category: 'streaming' }),
  sub({ id: 'mtn', brand: 'mtn', name: 'MTN 30GB bundle', amount: 150, cycle: 'monthly', nextCharge: '2026-12-01', source: 'mtnmomo', sourceLabel: 'MTN MoMo', category: 'internet' }),
  sub({ id: 'boomplay', brand: 'boomplay', name: 'Boomplay Premium', amount: 25, cycle: 'monthly', nextCharge: '2026-11-03', source: 'mtnmomo', sourceLabel: 'MTN MoMo', category: 'music' }),
  sub({ id: 'netflix', brand: 'netflix', name: 'Netflix', amount: 140, cycle: 'monthly', nextCharge: '2026-11-05', source: 'ecobank', sourceLabel: 'Ecobank card', category: 'streaming' }),
  sub({ id: 'youtube', brand: 'youtube', name: 'YouTube Premium', amount: 75, cycle: 'monthly', nextCharge: '2026-11-09', source: 'gcb', sourceLabel: 'GCB card', category: 'streaming' }),
  sub({ id: 'telecel', brand: 'telecel', name: 'Telecel Broadband', amount: 250, cycle: 'monthly', nextCharge: '2026-11-10', source: 'telecelcash', sourceLabel: 'Telecel Cash', category: 'internet' }),
  sub({ id: 'spotify', brand: 'spotify', name: 'Spotify', amount: 59, cycle: 'monthly', nextCharge: '2026-11-12', source: 'ecobank', sourceLabel: 'Ecobank card', category: 'music' }),
  sub({ id: 'icloud', brand: 'icloud', name: 'iCloud+ 50GB', amount: 15, cycle: 'monthly', nextCharge: '2026-11-14', source: 'absa', sourceLabel: 'Absa card', category: 'cloud' }),
  sub({ id: 'chatgpt', brand: 'chatgpt', name: 'ChatGPT Plus', amount: 260, cycle: 'monthly', nextCharge: '2026-11-18', source: 'stanbic', sourceLabel: 'Stanbic card', category: 'ai-work' }),
  sub({ id: 'appletv', brand: 'appletv', name: 'Apple TV+', amount: 129, cycle: 'monthly', nextCharge: '2026-11-22', source: 'mtnmomo', sourceLabel: 'MTN MoMo', category: 'streaming' }),
  sub({ id: 'enterprise', brand: 'enterpriselife', name: 'Enterprise Life', amount: 120, cycle: 'monthly', nextCharge: '2026-11-25', source: 'calbank', sourceLabel: 'CalBank', category: 'health' }),
  sub({ id: 'prime', brand: 'primevideo', name: 'Prime Video', amount: 70, cycle: 'monthly', nextCharge: '2026-11-27', source: 'fidelity', sourceLabel: 'Fidelity card', category: 'streaming' }),
  sub({ id: 'gym', brand: 'gym', name: 'Bodyworx Gym', amount: 150, cycle: 'monthly', nextCharge: '2026-11-28', source: 'atmoney', sourceLabel: 'AT Money', category: 'health' }),
  sub({ id: 'canva', brand: 'canva', name: 'Canva Pro', amount: 1320, cycle: 'yearly', nextCharge: '2027-03-02', source: 'stanbic', sourceLabel: 'Stanbic card', category: 'ai-work' }),
];

export const findSubscription = (id: string) => subscriptions.find((s) => s.id === id);

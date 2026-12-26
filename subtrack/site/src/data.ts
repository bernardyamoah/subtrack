import type { IconName } from './icons'

export type Payment = {
  id: string
  name: string
  amount: number
  /** Day of November 2026 */
  day: number
  source: string
  category: string
  /** Set for one-off payments, which have no brand picture */
  icon?: IconName
}

export const PAYMENTS: Payment[] = [
  { id: 'dstv', name: 'DStv Compact', amount: 420, day: 1, source: 'MTN MoMo', category: 'Streaming' },
  { id: 'mtn', name: 'MTN 30GB bundle', amount: 150, day: 1, source: 'MTN MoMo', category: 'Internet' },
  { id: 'boomplay', name: 'Boomplay Premium', amount: 25, day: 3, source: 'MTN MoMo', category: 'Music' },
  { id: 'netflix', name: 'Netflix', amount: 140, day: 5, source: 'Ecobank card', category: 'Streaming' },
  { id: 'youtube', name: 'YouTube Premium', amount: 75, day: 9, source: 'GCB card', category: 'Streaming' },
  { id: 'telecel', name: 'Telecel Broadband', amount: 250, day: 10, source: 'Telecel Cash', category: 'Internet' },
  { id: 'spotify', name: 'Spotify', amount: 59, day: 12, source: 'Ecobank card', category: 'Music' },
  { id: 'icloud', name: 'iCloud+ 50GB', amount: 15, day: 14, source: 'Absa card', category: 'Cloud' },
  { id: 'chatgpt', name: 'ChatGPT Plus', amount: 260, day: 18, source: 'Stanbic card', category: 'AI and work' },
  { id: 'appletv', name: 'Apple TV+', amount: 129, day: 22, source: 'MTN MoMo', category: 'Streaming' },
  { id: 'enterpriselife', name: 'Enterprise Life', amount: 120, day: 25, source: 'CalBank', category: 'Health' },
  { id: 'primevideo', name: 'Prime Video', amount: 70, day: 27, source: 'Fidelity card', category: 'Streaming' },
  { id: 'gym', name: 'Bodyworx Gym', amount: 150, day: 28, source: 'AT Money', category: 'Health' },
  { id: 'transfer', name: 'Transfer to Ama', amount: 900, day: 8, source: 'MTN MoMo', category: 'Transfers', icon: 'transfer' },
  { id: 'giving', name: 'Church giving', amount: 200, day: 15, source: 'GCB card', category: 'Giving', icon: 'giving' },
  { id: 'transport', name: 'Bolt ride', amount: 27, day: 16, source: 'Telecel Cash', category: 'Transport', icon: 'transport' },
]

/** Where a payment shows on the radar, in px from the middle and the top of the hero. */
export type Marker = {
  id: string
  label: string
  /** From 1280px */
  x: number
  y: number
  /** At 900px, sliding out to x and y by 1280px. Without it there is no room beside the window. */
  narrow?: [x: number, y: number]
  /** Under 900px, as CSS lengths. Without it the marker is left out. */
  phone?: { left: string; top: string; iconOnly?: boolean }
}

export const MARKERS: Marker[] = [
  { id: 'netflix', label: 'Netflix', x: 190, y: 10, narrow: [150, 8], phone: { left: '50% + max(-150px, 12px - 50%)', top: '4px' } },
  { id: 'transfer', label: 'Transfer', x: 400, y: 104, narrow: [290, 86], phone: { left: '50% + 30px', top: '14px' } },
  { id: 'chatgpt', label: 'ChatGPT Plus', x: 508, y: 280, narrow: [309, 200] },
  { id: 'spotify', label: 'Spotify', x: 412, y: 390, narrow: [330, 310], phone: { left: '50% + max(-161px, 8px - 50%)', top: '100% - 24px', iconOnly: true } },
  { id: 'transport', label: 'Transport', x: 536, y: 580 },
  { id: 'youtube', label: 'YouTube', x: -612, y: 578 },
  { id: 'giving', label: 'Giving', x: -440, y: 366, narrow: [-400, 318] },
  { id: 'dstv', label: 'DStv Compact', x: -610, y: 258, narrow: [-418, 196], phone: { left: '50% + min(161px, 50% - 8px)', top: '100% - 24px', iconOnly: true } },
  { id: 'appletv', label: 'Apple TV+', x: -470, y: 90, narrow: [-400, 74] },
  { id: 'icloud', label: 'iCloud+', x: -190, y: 8, narrow: [-190, 8] },
]

export const SENDERS = [
  ['mtnmomo', 'MTN MoMo', 'Mobile money'],
  ['telecelcash', 'Telecel Cash', 'Mobile money'],
  ['atmoney', 'AT Money', 'Mobile money'],
  ['ecobank', 'Ecobank', 'Bank'],
  ['gcb', 'GCB', 'Bank'],
  ['stanbic', 'Stanbic', 'Bank'],
  ['absa', 'Absa', 'Bank'],
  ['fidelity', 'Fidelity', 'Bank'],
  ['calbank', 'CalBank', 'Bank'],
  ['stanchart', 'Standard Chartered', 'Bank'],
]

export const FAQ = [
  ['Why isn’t it on the Play Store?', 'Not yet. For now, download it here.'],
  ['How do I install it?', 'Tap Download and open the file. If your phone asks, allow installs from your browser, then tap Install.'],
  ['Which texts does it read?', 'Only payment alerts from MoMo and your bank. Chats are never touched, and login codes are skipped.'],
  ['Does it work on iPhone?', 'No. iPhones don’t let apps read texts.'],
  ['What about Gmail receipts?', 'Optional. Connect it in Settings to catch email receipts too.'],
  ['What does Use AI send?', 'Nothing until you turn it on. Then shop names, rough amounts, payment notes, and receipt senders and subjects are sent to be sorted. Never your full texts.'],
  ['Does it cost anything?', 'No. It’s free.'],
]

export const SHOTS = [
  ['home', 'Home', 'What’s left to pay, on a dial of the month. Drag round it to see any day.'],
  ['calendar', 'Calendar', 'Every charge on the day it lands.'],
  ['insights', 'Insights', 'Where the money went, by category.'],
  ['spend', 'Spending', 'Every payment, sorted, with the fees counted.'],
  ['sub', 'A plan', 'What it has cost so far, and how to cancel it.'],
]

export const RECEIPT = [
  ['DStv Compact', '420.00'],
  ['Telecel Broadband', '250.00'],
  ['MTN 30GB bundle', '150.00'],
  ['Netflix', '140.00'],
  ['YouTube Premium', '75.00'],
  ['Spotify', '59.00'],
  ['Boomplay Premium', '25.00'],
  ['iCloud+ 50GB', '15.00'],
]

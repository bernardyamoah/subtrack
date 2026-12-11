import type { Reminder } from '@/data/store';

const DAY = 86_400_000;

/** The date the nudge fires: the charge date minus the lead time. */
export const remindOn = (nextCharge: string, r: Pick<Reminder, 'daysBefore'>) => new Date(Date.parse(nextCharge) - r.daysBefore * DAY).toISOString().slice(0, 10);

export function remindLabel(r: Reminder) {
  if (!r.on) return 'Off';
  if (r.daysBefore === 0) return 'On the day';
  if (r.daysBefore === 7) return '1 week before';
  return `${r.daysBefore} day${r.daysBefore > 1 ? 's' : ''} before`;
}

export const hourLabel = (h: number) => (h === 12 ? '12:00' : h < 12 ? `${h}:00 am` : `${h - 12}:00 pm`);

/** Settings › Reminder's ruler, earliest first. A saved "3 days" sits on the 2 days stop until it's changed. */
export const RULER = [7, 2, 1, 0] as const;
export const rulerStop = (daysBefore: number) => (daysBefore === 3 ? 2 : daysBefore);

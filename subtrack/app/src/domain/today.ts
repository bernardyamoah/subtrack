import type { Cycle } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

/** The device's local calendar date as YYYY-MM-DD (not UTC: a Ghana evening is still "today"). */
export const todayISO = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const addMonths = (iso: string, months: number, day: number) => {
  const d = new Date(iso + 'T00:00:00Z');
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // keep the 31st on short months' last day
  return new Date(Date.UTC(y, m, Math.min(day, last))).toISOString().slice(0, 10);
};

/**
 * A renewal date that has already passed moves to the next one on or after `today`.
 * Monthly plans keep their day of the month (the 31st falls back to a short month's last day).
 */
export function rollForward(nextCharge: string, cycle: Cycle, today: string) {
  if (nextCharge >= today) return nextCharge;
  const day = new Date(nextCharge + 'T00:00:00Z').getUTCDate();
  let d = nextCharge;
  for (let i = 1; d < today && i < 600; i++) {
    d = cycle === 'weekly' ? new Date(Date.parse(nextCharge) + i * 7 * 86_400_000).toISOString().slice(0, 10) : addMonths(nextCharge, cycle === 'yearly' ? 12 * i : i, day);
  }
  return d;
}

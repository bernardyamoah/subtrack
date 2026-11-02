import type { Reminder } from '@/data/store';
import type { Subscription } from '@/domain/types';

/** One local notification to schedule: when it fires and what it says. */
export type PlannedReminder = { key: string; subId: string; at: Date; title: string; body: string };

const when = (days: number) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : days === 7 ? 'in a week' : `in ${days} days`);

/**
 * The nudges for each tracked plan's next charge. The title says who and when ("Netflix
 * charges in 2 days"); the body says how much, from where, and the day. A plan whose
 * reminder is off gets none; "also on the day" adds a second one on the charge day.
 * Only future times are kept. Pure, so it's tested without a phone.
 */
export function planReminders(subs: Subscription[], reminderOf: (id: string) => Reminder, now: Date, money: (n: number) => string): PlannedReminder[] {
  const out: PlannedReminder[] = [];
  for (const s of subs) {
    const r = reminderOf(s.id);
    if (!r.on) continue;
    const [y, m, d] = s.nextCharge.split('-').map(Number);
    const day = new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    const body = `${money(s.amount)} leaves ${s.sourceLabel} on ${day}.`;
    const leads = r.onTheDay && r.daysBefore > 0 ? [r.daysBefore, 0] : [r.daysBefore];
    for (const lead of leads) {
      const at = new Date(y, m - 1, d - lead, r.hour);
      if (at <= now) continue;
      out.push({ key: `${s.id}-${s.nextCharge}-${lead}`, subId: s.id, at, title: `${s.name} charges ${when(lead)}`, body });
    }
  }
  return out.sort((a, b) => a.at.getTime() - b.at.getTime());
}

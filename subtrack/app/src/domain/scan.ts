import { parseEmail, type Email } from './email-parser';
import { activeKnown, detectSubscriptions } from './recurrence';
import { parseSms } from './sms-parser';
import { couldBePlan } from './spending';
import type { Detection, Transaction } from './types';

export type ScanResult = { checked: number; payments: Transaction[]; detections: Detection[] };
type Active = { known: (merchant: string) => boolean; today: string };

/**
 * Repeats among the payments, plus plans from services we recognise that are active now but
 * haven't repeated cleanly yet. `plans` narrows which payments could be a plan at all.
 */
function sort(checked: number, payments: Transaction[], active?: Active, plans: (t: Transaction) => boolean = () => true): ScanResult {
  const candidates = payments.filter(plans);
  const repeats = detectSubscriptions(candidates);
  const running = active ? activeKnown(candidates, repeats, active.known, active.today) : [];
  return { checked, payments, detections: [...repeats, ...running] };
}

/** Runs every text through the parser, then looks for repeats (`active`: plans running now). Nothing leaves the device. */
export function scanInbox(messages: { sender: string; body: string; receivedAt: string }[], active?: Active): ScanResult {
  // People, gateways, own transfers and everyday places repeat too, but they aren't plans.
  const plan = (t: Transaction) => !!active?.known(t.merchant) || couldBePlan(t.merchant);
  return sort(messages.length, messages.map((m) => parseSms(m.sender, m.body, m.receivedAt)).filter((t): t is Transaction => t !== null), active, plan);
}

/** The same for receipt emails. */
export function scanMail(emails: Email[], active?: Active): ScanResult {
  // As with texts: a known service always can be a plan; game top-ups, food, rides and the like can't.
  const plan = (t: Transaction) => !!active?.known(t.merchant) || couldBePlan(t.merchant);
  return sort(emails.length, emails.map(parseEmail).filter((t): t is Transaction => t !== null), active, plan);
}

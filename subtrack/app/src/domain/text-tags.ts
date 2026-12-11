/**
 * What became of each payment text (Settings › Payment texts): a tracked plan's charge, a payment in the
 * spending log, or nothing (not a payment, or a payment that isn't logged).
 */
import { parseSms } from './sms-parser.ts';
import { idFor, legacyId, type Expense } from './spending.ts';

export type TextTag = 'plan' | 'spending' | 'ignored';
type Sms = { sender: string; body: string; receivedAt: string };

/** Each text with its tag and the entry it became (for its logo and name), in the order given. */
export function tagTexts<T extends Sms>(texts: T[], expenses: Pick<Expense, 'id' | 'subId' | 'brand' | 'name'>[], home?: string) {
  const byId = new Map(expenses.map((e) => [e.id, e]));
  return texts.map((text) => {
    const t = parseSms(text.sender, text.body, text.receivedAt, home);
    // Saved entries may still hold the older id without the message time.
    const e = t ? (byId.get(idFor(t)) ?? byId.get(legacyId(idFor(t)))) : undefined;
    const tag: TextTag = !e ? 'ignored' : e.subId ? 'plan' : 'spending';
    return { text, tag, entry: e };
  });
}

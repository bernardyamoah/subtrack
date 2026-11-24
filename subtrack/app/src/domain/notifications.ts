import type { Sms } from '../data/sample-sms.ts';
import { parseSms } from './sms-parser.ts';

// Payment notifications: the alerts MoMo and bank apps post on the phone, read through
// Android's notification access when texts aren't available (or don't come). An alert is turned
// into the same shape as a text from that sender, so one parser serves both. Pure; tested in node.

/** The apps we listen to: a pattern on the app's name or package, and the text sender it stands in for. */
export const APPS: { pattern: string; sender: string; name: string }[] = [
  { pattern: 'momo|mtn', sender: 'MobileMoney', name: 'MTN MoMo' },
  { pattern: 'telecel', sender: 'T-Cash', name: 'Telecel Cash' },
  { pattern: 'airteltigo|at money|atmoney', sender: 'AT Money', name: 'AT Money' },
  { pattern: 'ecobank', sender: 'Ecobank', name: 'Ecobank' },
  { pattern: 'gcb', sender: 'GCB', name: 'GCB' },
  { pattern: 'stanbic', sender: 'Stanbic', name: 'Stanbic' },
  { pattern: 'absa', sender: 'Absa', name: 'Absa' },
  { pattern: 'fidelity', sender: 'Fidelity', name: 'Fidelity' },
  { pattern: 'cal ?bank', sender: 'CalBank', name: 'CalBank' },
  { pattern: 'stanchart|standard chartered|sc mobile', sender: 'Stanchart', name: 'Standard Chartered' },
];

/** The patterns as the native listener wants them. */
export const appPatterns = APPS.map((a) => a.pattern);

export type Alert = { app: string; packageName: string; title: string; text: string; postedAtMs: number };

/** Which of our apps posted this, by its name or package. */
export function appFor(alert: Pick<Alert, 'app' | 'packageName'>) {
  return APPS.find((a) => {
    const re = new RegExp(a.pattern, 'i');
    return re.test(alert.app) || re.test(alert.packageName);
  });
}

/** An alert as a text from the same sender (title and body together), or null when it isn't one of ours or says nothing. */
export function fromAlert(alert: Alert): Sms | null {
  const app = appFor(alert);
  if (!app || !alert.text.trim()) return null;
  const body = [alert.title.trim(), alert.text.trim()].filter(Boolean).join('. ').replace(/\.\./g, '.');
  return { sender: app.sender, body, receivedAt: new Date(alert.postedAtMs).toISOString() };
}

const TWIN_MS = 15 * 60_000;

/**
 * Most payments arrive twice: as a text and as the app's notification. An alert whose amount and
 * sender match a text within a quarter of an hour is the same payment and isn't kept.
 */
export function withoutTextTwins(alerts: Sms[], texts: Sms[]): Sms[] {
  const parsedTexts = texts.map((t) => ({ t, tx: parseSms(t.sender, t.body, t.receivedAt) })).filter((x) => x.tx);
  return alerts.filter((a) => {
    const tx = parseSms(a.sender, a.body, a.receivedAt);
    if (!tx) return true;
    const at = Date.parse(a.receivedAt);
    return !parsedTexts.some((x) => x.tx!.source === tx.source && Math.abs(x.tx!.amount - tx.amount) < 0.01 && Math.abs(Date.parse(x.t.receivedAt) - at) <= TWIN_MS);
  });
}

/** Texts and alerts together, oldest first, each payment once. */
export function mergeAlerts(texts: Sms[], alerts: Sms[]): Sms[] {
  return [...texts, ...withoutTextTwins(alerts, texts)].sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
}

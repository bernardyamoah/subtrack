// Phone notifications are Android only; the web preview says nothing (see payment-alerts.android.ts).
import type { Expense } from '@/domain/spending';

export async function notify(_title: string, _body: string, _url: string) {}
export async function notifyReview(_before: number) {}
export async function notifyNewPayments(_before: Set<Expense['id']>, _sinceMs: number) {}

/** One notification from a MoMo or bank app, as the listener saw it. `postedAtMs` is epoch milliseconds. */
export type PaymentAlert = { app: string; packageName: string; title: string; text: string; postedAtMs: number };

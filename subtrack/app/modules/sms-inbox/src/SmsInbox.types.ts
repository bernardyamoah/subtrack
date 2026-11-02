/** A payment alert as read from the inbox. `receivedAtMs` is epoch milliseconds. */
export type InboxSms = { sender: string; body: string; receivedAtMs: number };

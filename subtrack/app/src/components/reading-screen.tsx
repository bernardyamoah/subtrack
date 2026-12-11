// The scan screen's shapes (onboarding/scanning). The old Ink ScanView that drew them is gone.

/** The bar: a share filled, Gmail not answering yet (a chunk travels the track), or stopped where it got to. */
export type ScanBar = { share: number } | { waiting: true } | { stopped: number };
/** One find in the list under the stack. */
export type ScanFind = { id: string; brand: string; name: string; amount: string };
/** What the grey card behind shows: the senders we read, the Gmail account being asked, or the message being read. */
export type ScanNear =
  | { kind: 'senders' }
  | { kind: 'account'; email: string }
  | { kind: 'message'; key: string; brand?: string; from: string; when: string; subject?: string; text: string };

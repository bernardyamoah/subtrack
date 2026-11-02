import { NativeModule, requireOptionalNativeModule } from 'expo';

import type { InboxSms } from './SmsInbox.types';

declare class SmsInboxModule extends NativeModule {
  /** Messages since `sinceMs` (newest first, at most `limit`) whose sender matches one of `senderPatterns` (regex sources, case-insensitive). Throws if READ_SMS isn't granted. */
  readInbox(senderPatterns: string[], sinceMs: number, limit: number): Promise<InboxSms[]>;
}

// Optional, so a build without the native module (an older dev client) reads an empty inbox instead of crashing on import.
export default requireOptionalNativeModule<SmsInboxModule>('SmsInbox');

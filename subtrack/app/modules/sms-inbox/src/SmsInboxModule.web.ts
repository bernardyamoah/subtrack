import { NativeModule, registerWebModule } from 'expo';

import type { InboxSms } from './SmsInbox.types';

// There's no SMS inbox on the web; the preview uses the sample inbox instead.
class SmsInboxModule extends NativeModule {
  async readInbox(): Promise<InboxSms[]> {
    return [];
  }
}

export default registerWebModule(SmsInboxModule, 'SmsInbox');

import { NativeModule, registerWebModule } from 'expo';

import type { PaymentAlert } from './PaymentNotifications.types';

// No notifications to listen to on the web.
class PaymentNotificationsModule extends NativeModule {
  isEnabled() {
    return false;
  }
  openSettings() {}
  setApps() {}
  async drain(): Promise<PaymentAlert[]> {
    return [];
  }
}

export default registerWebModule(PaymentNotificationsModule, 'PaymentNotifications');

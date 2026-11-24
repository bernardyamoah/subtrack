import { NativeModule, requireOptionalNativeModule } from 'expo';

import type { PaymentAlert } from './PaymentNotifications.types';

declare class PaymentNotificationsModule extends NativeModule {
  /** True when notification access is granted to subtrack in Android Settings. */
  isEnabled(): boolean;
  /** Opens Android's notification-access screen, where the person allows (or stops) it. */
  openSettings(): void;
  /** Which apps to listen to: regex sources matched against the app's name or package, case-insensitive. */
  setApps(patterns: string[]): void;
  /** Alerts seen while the app wasn't running, oldest first; cleared once read. */
  drain(): Promise<PaymentAlert[]>;
}

// Optional, so a build without the native module reads nothing instead of crashing on import.
export default requireOptionalNativeModule<PaymentNotificationsModule>('PaymentNotifications');

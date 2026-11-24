import { NativeModule, requireOptionalNativeModule } from 'expo';

export type PaymentText = { sender: string; body: string; receivedAtMs: number };

declare class PaymentTextsModule extends NativeModule {
  /**
   * Every text the "Add payment text" Shortcuts action has stored, oldest first. The action runs in the
   * background (iOS 17+ Message automations run without asking) and keeps the last 2000 on the phone.
   */
  readAll(): PaymentText[];
}

// Optional: null on Android, the web and in a build without the module.
export default requireOptionalNativeModule<PaymentTextsModule>('PaymentTexts');

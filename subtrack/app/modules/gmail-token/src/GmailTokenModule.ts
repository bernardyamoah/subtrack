import { NativeModule, requireOptionalNativeModule } from 'expo';

declare class GmailTokenModule extends NativeModule {
  /** An access token for `email` with `scope`. Rejects with code NEED_SIGN_IN when the account has to sign in again. */
  getToken(email: string, scope: string): Promise<string>;
  clearToken(token: string): Promise<null>;
}

// Optional, so a build without the native module reads as signed out instead of crashing on import.
export default requireOptionalNativeModule<GmailTokenModule>('GmailToken');

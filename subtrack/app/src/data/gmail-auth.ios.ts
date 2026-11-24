// iOS has no Google sign-in yet: Android uses the phone's Google account (gmail-auth.android.ts), and the web
// preview fakes accounts (gmail-auth.ts). Until an iOS OAuth client and Google Sign-In are set up, every sign-in
// fails honestly so the app never shows a made-up account on an iPhone.

export type SignInResult = { email: string } | 'cancelled' | 'failed';
export type TokenResult = { token: string } | 'signed-out' | 'error';

export async function signIn(): Promise<SignInResult> {
  return 'failed';
}

export async function accessToken(_email: string): Promise<TokenResult> {
  return 'signed-out';
}

export async function forgetToken(_token: string) {}

export async function signOut(_email: string) {}

// The web preview has no Google sign-in: stand-in accounts connect after a moment, and the
// sample receipts (data/sample-email.ts) stand in for the inbox. The phone uses gmail-auth.android.ts.

export type SignInResult = { email: string } | 'cancelled' | 'failed';
export type TokenResult = { token: string } | 'signed-out' | 'error';

const accounts = ['ama@gmail.com', 'ama.work@gmail.com', 'ama.home@gmail.com'];
let next = 0;

export async function signIn(): Promise<SignInResult> {
  await new Promise((r) => setTimeout(r, 1200));
  return { email: accounts[next++ % accounts.length] };
}

export async function accessToken(_email: string): Promise<TokenResult> {
  return { token: 'preview' };
}

export async function forgetToken(_token: string) {}

export async function signOut(_email: string) {}

import type * as SignInLib from '@react-native-google-signin/google-signin';

import GmailToken from '@/modules/gmail-token';

// Google sign-in on the phone, read-only Gmail. The Android client in Google Cloud
// (project subtrack-513416) is matched by package name and signing key, so no ID goes here.
// The sign-in library holds one account at a time, so it's only used to say yes; tokens for
// each connected account come from Android's account manager (modules/gmail-token).
const SCOPE = 'https://www.googleapis.com/auth/gmail.readonly';

// Loaded on its own: a build without the library's native part (an older dev build) throws on
// import, and that must not take the whole app down. Without it, Gmail just can't connect.
let lib: typeof SignInLib | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  lib = require('@react-native-google-signin/google-signin') as typeof SignInLib;
  lib.GoogleSignin.configure({ scopes: [SCOPE] });
} catch {
  lib = null;
}
const codeOf = (e: unknown) => (lib?.isErrorWithCode(e) ? e.code : '');

export type SignInResult = { email: string } | 'cancelled' | 'failed';
/** A token, or why there isn't one: Google wants a new sign-in, or something else went wrong (try later). */
export type TokenResult = { token: string } | 'signed-out' | 'error';

/** Google's own account picker and consent screen, for a new account or one signing in again. */
export async function signIn(): Promise<SignInResult> {
  if (!lib) return 'failed';
  const { GoogleSignin } = lib;
  try {
    await GoogleSignin.hasPlayServices();
    // Forget the library's last account (not the permission), so the picker always shows.
    await GoogleSignin.signOut().catch(() => null);
    const r = await GoogleSignin.signIn();
    if (r.type !== 'success') return 'cancelled';
    // Someone can untick Gmail on the consent screen: ask once more, or it can't read anything.
    if (!r.data.scopes.includes(SCOPE)) {
      const again = await GoogleSignin.addScopes({ scopes: [SCOPE] });
      if (!again || !again.data?.scopes.includes(SCOPE)) return 'failed';
    }
    return { email: r.data.user.email };
  } catch (e) {
    console.warn('[gmail] sign-in failed', codeOf(e), String(e));
    return 'failed';
  }
}

const pending = new Map<string, Promise<TokenResult>>();

async function fetchToken(email: string): Promise<TokenResult> {
  if (!GmailToken) return 'signed-out';
  try {
    return { token: await GmailToken.getToken(email, SCOPE) };
  } catch (e) {
    const code = codeOf(e);
    console.warn('[gmail] token failed', code, String(e));
    return code === 'NEED_SIGN_IN' ? 'signed-out' : 'error';
  }
}

/** A fresh access token for `email` without showing anything. Overlapping calls for one account share a request. */
export function accessToken(email: string): Promise<TokenResult> {
  let p = pending.get(email);
  if (!p) {
    p = fetchToken(email).finally(() => pending.delete(email));
    pending.set(email, p);
  }
  return p;
}

/** Drops a token Gmail turned down, so the next `accessToken()` gets a new one. */
export async function forgetToken(token: string) {
  await GmailToken?.clearToken(token).catch(() => null);
}

/** Removing an account hands its permission back to Google. */
export async function signOut(email: string) {
  const t = await accessToken(email);
  if (typeof t === 'object') {
    await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(t.token)}`, { method: 'POST' }).catch(() => null);
    await forgetToken(t.token);
  }
  if (lib && lib.GoogleSignin.getCurrentUser()?.user.email === email) await lib.GoogleSignin.signOut().catch(() => null);
}

package app.pasqo.gmailtoken

import android.accounts.Account
import com.google.android.gms.auth.GoogleAuthException
import com.google.android.gms.auth.GoogleAuthUtil
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NeedSignIn(cause: Throwable) : CodedException("NEED_SIGN_IN", "This Google account needs to sign in again", cause)

/**
 * Gmail access tokens for any Google account on the phone that has already said yes to
 * subtrack. The sign-in library only keeps one account; this asks Android's account manager
 * for each one by email, so several Gmail accounts can be read.
 */
class GmailTokenModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("GmailToken")

    // Background queue: getToken goes to the network and must not run on the UI thread.
    AsyncFunction("getToken") { email: String, scope: String ->
      val context = appContext.reactContext ?: throw CodedException("NO_CONTEXT", "No app context", null)
      try {
        GoogleAuthUtil.getToken(context, Account(email, "com.google"), "oauth2:$scope")
      } catch (e: GoogleAuthException) {
        // Includes the recoverable kind: consent was withdrawn, expired (7 days in testing) or never given.
        throw NeedSignIn(e)
      }
    }

    AsyncFunction("clearToken") { token: String ->
      val context = appContext.reactContext ?: return@AsyncFunction null
      GoogleAuthUtil.clearToken(context, token)
      null
    }
  }
}

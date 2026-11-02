package app.pasqo.smsinbox

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.provider.Telephony
import com.facebook.react.HeadlessJsTaskService

/**
 * Android wakes this for every incoming text. Only texts from payment senders (MoMo wallets and
 * banks) go on to the app's background task; personal messages stop here and never reach JS.
 */
class PaymentSmsReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action != Telephony.Sms.Intents.SMS_RECEIVED_ACTION) return
    val parts = Telephony.Sms.Intents.getMessagesFromIntent(intent) ?: return
    if (parts.isEmpty()) return
    val sender = parts[0].displayOriginatingAddress?.trim() ?: return
    if (!SenderPatterns.matches(context, sender)) return
    // One text can arrive in several parts.
    val body = parts.joinToString("") { it.displayMessageBody ?: "" }
    val service = Intent(context, PaymentSmsTask::class.java).apply {
      putExtra("sender", sender)
      putExtra("body", body)
      putExtra("receivedAtMs", parts[0].timestampMillis.toDouble())
    }
    // Receiving SMS_RECEIVED lets the app start a service briefly, even from the background.
    runCatching {
      context.startService(service)
      HeadlessJsTaskService.acquireWakeLockNow(context)
    }
  }
}

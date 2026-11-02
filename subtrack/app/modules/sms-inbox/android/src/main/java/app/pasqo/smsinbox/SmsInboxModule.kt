package app.pasqo.smsinbox

import android.Manifest
import android.content.pm.PackageManager
import android.provider.Telephony
import androidx.core.content.ContextCompat
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MissingPermission : CodedException("READ_SMS has not been granted")

/**
 * Reads payment alerts from the SMS inbox. Only messages whose sender matches one of the
 * given patterns (MoMo wallets and banks) ever leave this function: personal messages are
 * filtered out here, on the native side, and never reach JavaScript.
 */
class SmsInboxModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SmsInbox")

    // Runs on a background queue (AsyncFunction), so a large inbox never blocks the UI.
    AsyncFunction("readInbox") { senderPatterns: List<String>, sinceMs: Double, limit: Int ->
      val context = appContext.reactContext ?: return@AsyncFunction emptyList<Map<String, Any>>()
      if (ContextCompat.checkSelfPermission(context, Manifest.permission.READ_SMS) != PackageManager.PERMISSION_GRANTED) {
        throw MissingPermission()
      }
      // Remembered for the background listener (PaymentSmsReceiver), which runs without the app's code.
      SenderPatterns.save(context, senderPatterns)
      val allowed = senderPatterns.map { Regex(it, RegexOption.IGNORE_CASE) }
      val out = mutableListOf<Map<String, Any>>()
      context.contentResolver.query(
        Telephony.Sms.Inbox.CONTENT_URI,
        arrayOf(Telephony.Sms.ADDRESS, Telephony.Sms.BODY, Telephony.Sms.DATE),
        "${Telephony.Sms.DATE} >= ?",
        arrayOf(sinceMs.toLong().toString()),
        "${Telephony.Sms.DATE} DESC"
      )?.use { cursor ->
        val address = cursor.getColumnIndexOrThrow(Telephony.Sms.ADDRESS)
        val body = cursor.getColumnIndexOrThrow(Telephony.Sms.BODY)
        val date = cursor.getColumnIndexOrThrow(Telephony.Sms.DATE)
        while (cursor.moveToNext() && out.size < limit) {
          val sender = cursor.getString(address)?.trim() ?: continue
          if (allowed.none { it.containsMatchIn(sender) }) continue
          out.add(
            mapOf(
              "sender" to sender,
              "body" to (cursor.getString(body) ?: ""),
              "receivedAtMs" to cursor.getLong(date).toDouble()
            )
          )
        }
      }
      out
    }
  }
}

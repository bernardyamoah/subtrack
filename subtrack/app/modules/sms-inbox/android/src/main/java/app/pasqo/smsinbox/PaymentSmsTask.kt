package app.pasqo.smsinbox

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/** Runs the app's "SubtrackPaymentSms" task (registered in index.js) without opening the app. */
class PaymentSmsTask : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val extras = intent?.extras ?: return null
    // Up to a minute: reading the inbox, filing, the AI pass and the notification.
    return HeadlessJsTaskConfig("SubtrackPaymentSms", Arguments.fromBundle(extras), 60_000, true)
  }
}

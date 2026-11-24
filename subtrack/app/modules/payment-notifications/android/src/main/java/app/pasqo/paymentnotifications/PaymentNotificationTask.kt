package app.pasqo.paymentnotifications

import android.content.Intent
import com.facebook.react.HeadlessJsTaskService
import com.facebook.react.bridge.Arguments
import com.facebook.react.jstasks.HeadlessJsTaskConfig

/** Runs the app's "SubtrackPaymentNotification" task (registered in index.js) without opening the app. */
class PaymentNotificationTask : HeadlessJsTaskService() {
  override fun getTaskConfig(intent: Intent?): HeadlessJsTaskConfig? {
    val extras = intent?.extras ?: return null
    return HeadlessJsTaskConfig("SubtrackPaymentNotification", Arguments.fromBundle(extras), 60_000, true)
  }
}

package app.pasqo.paymentnotifications

import android.app.Notification
import android.content.Intent
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import com.facebook.react.HeadlessJsTaskService
import org.json.JSONObject

/**
 * Android hands this every notification once the person allows it in Settings. Only alerts from
 * the MoMo and bank apps the app listens to go further; everything else is dropped here and never
 * reaches JavaScript. Each alert is queued on the phone and, where Android allows, handed to the
 * app's background task straight away.
 */
class PaymentNotificationListener : NotificationListenerService() {
  override fun onNotificationPosted(sbn: StatusBarNotification) {
    if (sbn.packageName == packageName) return
    val extras = sbn.notification.extras ?: return
    if ((sbn.notification.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return
    val label = runCatching { packageManager.getApplicationLabel(packageManager.getApplicationInfo(sbn.packageName, 0)).toString() }.getOrDefault("")
    if (!AppPatterns.matches(this, label, sbn.packageName)) return
    val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString() ?: ""
    val text = (extras.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: extras.getCharSequence(Notification.EXTRA_TEXT))?.toString() ?: ""
    if (text.isBlank()) return
    val alert = JSONObject().apply {
      put("app", label)
      put("packageName", sbn.packageName)
      put("title", title)
      put("text", text)
      put("postedAtMs", sbn.postTime.toDouble())
    }
    AppPatterns.enqueue(this, alert)
    val service = Intent(this, PaymentNotificationTask::class.java).apply {
      putExtra("app", label)
      putExtra("packageName", sbn.packageName)
      putExtra("title", title)
      putExtra("text", text)
      putExtra("postedAtMs", sbn.postTime.toDouble())
    }
    // A bound listener may start a service from the background on most versions; where it can't,
    // the queued alert is read the next time the app opens or checks.
    runCatching {
      startService(service)
      HeadlessJsTaskService.acquireWakeLockNow(this)
    }
  }
}

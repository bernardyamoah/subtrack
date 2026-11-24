package app.pasqo.paymentnotifications

import android.content.Intent
import android.provider.Settings
import androidx.core.app.NotificationManagerCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Payment notifications: whether the person has allowed notification access, the system screen
 * to allow it on, which apps to listen to, and the alerts queued while the app was closed.
 */
class PaymentNotificationsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PaymentNotifications")

    Function("isEnabled") {
      val context = appContext.reactContext ?: return@Function false
      NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
    }

    Function("openSettings") {
      appContext.reactContext?.let { context ->
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        runCatching { context.startActivity(intent) }
      }
      null
    }

    Function("setApps") { patterns: List<String> ->
      appContext.reactContext?.let { AppPatterns.save(it, patterns) }
      null
    }

    AsyncFunction("drain") {
      val context = appContext.reactContext ?: return@AsyncFunction emptyList<Map<String, Any>>()
      AppPatterns.drain(context)
    }
  }
}

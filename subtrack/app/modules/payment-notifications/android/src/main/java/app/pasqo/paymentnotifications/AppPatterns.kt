package app.pasqo.paymentnotifications

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

/**
 * Which apps' notifications are read (regex sources matched against the app's label and
 * package name), kept on the phone for the listener, which runs without the app's code. Also a
 * small queue of alerts the listener saw while the app wasn't running, drained on the next open.
 */
object AppPatterns {
  private const val PREFS = "subtrack.notifications"
  private const val KEY_PATTERNS = "appPatterns"
  private const val KEY_QUEUE = "queue"
  private const val QUEUE_MAX = 500

  fun save(context: Context, patterns: List<String>) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putStringSet(KEY_PATTERNS, patterns.toSet()).apply()
  }

  fun matches(context: Context, appLabel: String, packageName: String): Boolean {
    val patterns = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getStringSet(KEY_PATTERNS, emptySet()) ?: emptySet()
    return patterns.any { p -> runCatching { Regex(p, RegexOption.IGNORE_CASE) }.getOrNull()?.let { it.containsMatchIn(appLabel) || it.containsMatchIn(packageName) } ?: false }
  }

  @Synchronized
  fun enqueue(context: Context, alert: JSONObject) {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val arr = runCatching { JSONArray(prefs.getString(KEY_QUEUE, "[]")) }.getOrDefault(JSONArray())
    val kept = JSONArray()
    // Oldest first; the newest QUEUE_MAX stay.
    val start = if (arr.length() >= QUEUE_MAX) arr.length() - QUEUE_MAX + 1 else 0
    for (i in start until arr.length()) kept.put(arr.get(i))
    kept.put(alert)
    prefs.edit().putString(KEY_QUEUE, kept.toString()).apply()
  }

  @Synchronized
  fun drain(context: Context): List<Map<String, Any>> {
    val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val arr = runCatching { JSONArray(prefs.getString(KEY_QUEUE, "[]")) }.getOrDefault(JSONArray())
    prefs.edit().remove(KEY_QUEUE).apply()
    val out = mutableListOf<Map<String, Any>>()
    for (i in 0 until arr.length()) {
      val o = arr.optJSONObject(i) ?: continue
      out.add(mapOf("app" to o.optString("app"), "packageName" to o.optString("packageName"), "title" to o.optString("title"), "text" to o.optString("text"), "postedAtMs" to o.optDouble("postedAtMs")))
    }
    return out
  }
}

package app.pasqo.smsinbox

import android.content.Context

/** The payment senders (regex sources) the app reads, kept on the phone for the background listener. */
object SenderPatterns {
  private const val PREFS = "subtrack.sms"
  private const val KEY = "senderPatterns"

  fun save(context: Context, patterns: List<String>) {
    context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putStringSet(KEY, patterns.toSet()).apply()
  }

  fun matches(context: Context, sender: String): Boolean {
    val patterns = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getStringSet(KEY, emptySet()) ?: emptySet()
    return patterns.any { runCatching { Regex(it, RegexOption.IGNORE_CASE).containsMatchIn(sender) }.getOrDefault(false) }
  }
}

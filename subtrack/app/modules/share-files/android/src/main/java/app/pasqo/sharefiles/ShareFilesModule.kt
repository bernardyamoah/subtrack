package app.pasqo.sharefiles

import android.content.ClipData
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

/**
 * Shares several images in one go: a long receipt saved as pages (K64) goes to WhatsApp, Telegram or Gmail in a
 * single ACTION_SEND_MULTIPLE intent instead of one trip per page.
 *
 * The files are handed out through expo-sharing's FileProvider (authority "<applicationId>.SharingFileProvider",
 * paths: cache, files and external storage), which expo-sharing's own manifest already adds to the app.
 */
class ShareFilesModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ShareFiles")

    AsyncFunction("shareImages") { urls: List<String>, title: String ->
      val context = appContext.reactContext ?: throw CodedException("NO_CONTEXT", "No app context", null)
      val activity = appContext.throwingActivity
      val authority = context.applicationInfo.packageName + ".SharingFileProvider"
      val uris = ArrayList<Uri>()
      for (url in urls) {
        val path = Uri.parse(url).path ?: throw CodedException("BAD_FILE", "Not a local file: $url", null)
        val file = File(path)
        if (!file.exists()) throw CodedException("NO_FILE", "No file at $path", null)
        uris.add(FileProvider.getUriForFile(context, authority, file))
      }
      if (uris.isEmpty()) throw CodedException("NO_FILES", "Nothing to share", null)

      val send = Intent(Intent.ACTION_SEND_MULTIPLE).apply {
        type = "image/png"
        putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris)
        // ClipData carries the read grant through the chooser to whichever app is picked.
        clipData = ClipData.newUri(context.contentResolver, "receipt", uris[0]).also { clip ->
          uris.drop(1).forEach { clip.addItem(ClipData.Item(it)) }
        }
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(send, title).apply {
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      activity.startActivity(chooser)
      null
    }
  }
}

package expo.modules.apkinstall

import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

class ApkInstallModule : Module() {
  private val context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("ApkInstall")

    AsyncFunction("check") { uri: String -> ApkVerifier.check(context, file(uri).path) }

    // Checked again right before opening; Android then asks the person to confirm.
    AsyncFunction("install") { uri: String ->
      val apk = file(uri)
      val result = ApkVerifier.check(context, apk.path)
      if (result == ApkVerifier.OK) {
        val content = FileProvider.getUriForFile(context, "${context.packageName}.apkinstall", apk)
        context.startActivity(
          Intent(Intent.ACTION_VIEW)
            .setDataAndType(content, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
      result
    }
  }

  private fun file(uri: String) = File(requireNotNull(Uri.parse(uri).path))
}

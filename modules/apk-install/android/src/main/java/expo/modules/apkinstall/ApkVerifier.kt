package expo.modules.apkinstall

import android.content.Context
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.os.Build
import java.security.MessageDigest

/**
 * Is this APK an update of the running app? Same package, signed with the same key, newer. Plain
 * Android code, also compiled by tools/apk-verify-test where it is checked with throw-away keys.
 */
object ApkVerifier {
  const val OK = "ok"
  const val UNREADABLE = "unreadable"
  const val PACKAGE = "package"
  const val SIGNATURE = "signature"
  const val OLDER = "older"

  fun check(context: Context, path: String): String {
    val packages = context.packageManager
    val update = read(packages) { flags -> packages.getPackageArchiveInfo(path, flags) } ?: return UNREADABLE
    val installed = read(packages) { flags -> packages.getPackageInfo(context.packageName, flags) } ?: return UNREADABLE
    if (update.packageName != installed.packageName) return PACKAGE
    val theirs = signers(update)
    val ours = signers(installed)
    if (theirs.isEmpty() || ours.isEmpty() || theirs != ours) return SIGNATURE
    if (versionCode(update) <= versionCode(installed)) return OLDER
    return OK
  }

  @Suppress("DEPRECATION")
  private fun read(packages: PackageManager, get: (Int) -> PackageInfo?): PackageInfo? {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
      val info = get(PackageManager.GET_SIGNING_CERTIFICATES)
      // Android 9 and 10 may leave this empty for a file that is not installed.
      if (info?.signingInfo != null) return info
    }
    return get(PackageManager.GET_SIGNATURES)
  }

  /** SHA-256 of each certificate that signed the APK. */
  @Suppress("DEPRECATION")
  private fun signers(info: PackageInfo): Set<String> {
    val signing = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.signingInfo else null
    val certificates = signing?.apkContentsSigners ?: info.signatures ?: return emptySet()
    return certificates
      .map { MessageDigest.getInstance("SHA-256").digest(it.toByteArray()).joinToString("") { b -> "%02x".format(b) } }
      .toSet()
  }

  @Suppress("DEPRECATION")
  private fun versionCode(info: PackageInfo): Long =
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode else info.versionCode.toLong()
}

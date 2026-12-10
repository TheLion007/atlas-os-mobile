package expo.modules.apkinstall

import androidx.core.content.FileProvider

/** Its own class, so that it never collides with another library's file provider. */
class ApkFileProvider : FileProvider()

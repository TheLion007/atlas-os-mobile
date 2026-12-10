package io.test.verify

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import expo.modules.apkinstall.ApkVerifier
import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test
import org.junit.runner.RunWith

/** The installed app is this one, versionCode 1, signed with the debug key. */
@RunWith(AndroidJUnit4::class)
class ApkVerifierTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()

  private fun check(name: String): String {
    val file = File(instrumentation.targetContext.cacheDir, name)
    instrumentation.context.assets.open(name).use { input -> file.outputStream().use { input.copyTo(it) } }
    return ApkVerifier.check(instrumentation.targetContext, file.path)
  }

  @Test fun newerWithTheSameKey() = assertEquals(ApkVerifier.OK, check("good.apk"))

  @Test fun anotherKey() = assertEquals(ApkVerifier.SIGNATURE, check("other-key.apk"))

  @Test fun anotherApp() = assertEquals(ApkVerifier.PACKAGE, check("other-package.apk"))

  @Test fun notNewer() = assertEquals(ApkVerifier.OLDER, check("same-version.apk"))

  @Test fun notAnApk() = assertEquals(ApkVerifier.UNREADABLE, check("garbage.apk"))

  @Test fun changedAfterSigning() = assertNotEquals(ApkVerifier.OK, check("tampered.apk"))
}

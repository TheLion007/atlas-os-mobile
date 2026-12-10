# Test of the update's signature check

Runs `modules/apk-install/.../ApkVerifier.kt` on an Android emulator against APKs built and signed
on the spot with throw-away keys (never the release key). In CI: the `Update signature check`
workflow. By hand, with an emulator running: `bash tools/apk-verify-test/run.sh`.

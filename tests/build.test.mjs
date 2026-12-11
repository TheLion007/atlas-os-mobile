import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

// With R8 on, versions 0.4.0 to 0.7.0 died on opening (WorkDatabase_Impl had no constructor left).
// The emulator walk-through checks the real APK; this fails in seconds if the setting is lost.
test("release builds are not minified", () => {
  const { expo } = JSON.parse(fs.readFileSync(new URL("../app.json", import.meta.url), "utf8"));
  const plugin = expo.plugins.find((p) => Array.isArray(p) && p[0] === "expo-build-properties");
  assert.equal(plugin[1].android.enableMinifyInReleaseBuilds, false);
});

#!/usr/bin/env node
// End-to-end test of pairing against Atlas OS's real phone server (electron/phone-server.cjs, over
// real HTTP, in front of its real API routes and a throw-away database). The test lives in the Atlas
// OS repository (tests/api/phone-mobile-e2e.test.ts) and loads THIS app's pairing code.
//
//   npm run e2e:atlas                          Atlas OS checked out next to this repo
//   ATLAS_OS_DIR=D:\src\atlas-os npm run e2e:atlas
//
// Needs Atlas OS 1.3.1 or later with its dependencies installed (npm ci there).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const candidates = [process.env.ATLAS_OS_DIR, resolve(here, "../atlas-os-clean"), resolve(here, "../atlas-os")].filter(Boolean);
const atlas = candidates.find((d) => existsSync(resolve(d, "tests/api/phone-mobile-e2e.test.ts")));
if (!atlas) {
  console.error("Atlas OS (1.3.1+) not found. Set ATLAS_OS_DIR to its checkout. Looked in:\n  " + candidates.join("\n  "));
  process.exit(1);
}
console.log(`Atlas OS: ${atlas}`);
const run = spawnSync("npx", ["vitest", "run", "tests/api/phone-mobile-e2e.test.ts"], {
  cwd: atlas,
  stdio: "inherit",
  shell: true,
  env: { ...process.env, ATLAS_MOBILE_DIR: here },
});
process.exit(run.status ?? 1);

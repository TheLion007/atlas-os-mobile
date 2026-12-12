// Drives the app on a running Android emulator against a fake PC with made-up data, the way a
// person would: pair with the old version, install the new one over it, then use it. Fails as soon
// as Android records a crash. Usage: node tools/emulator/scenario.mjs <old.apk|-> <new.apk> <out>
// BROKEN_APK: a version installed and opened between the two (0.7.0, which crashed on opening).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createFakePc } from "../fake-pc.mjs";

const [oldApk, newApk, out] = process.argv.slice(2);
const APP = "io.github.thelion007.atlasos";
fs.mkdirSync(out, { recursive: true });

const adb = (...args) => execFileSync("adb", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const shell = (cmd) => adb("shell", cmd);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const fake = createFakePc({ hosts: ["10.0.2.2"] });
await fake.listen(47613, "0.0.0.0");

let step = 0;
function nodes() {
  try {
    // A dump can fail while something moves: never read the previous screen's file.
    shell("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml");
    const xml = adb("exec-out", "cat", "/sdcard/ui.xml");
    return [...xml.matchAll(/<node [^>]*>/g)].map(([n]) => {
      const attr = (a) => new RegExp(` ${a}="([^"]*)"`).exec(n)?.[1] ?? "";
      const [x1, y1, x2, y2] = attr("bounds").match(/\d+/g).map(Number);
      return { text: attr("text") || attr("content-desc"), cls: attr("class"), x: (x1 + x2) >> 1, y: (y1 + y2) >> 1 };
    });
  } catch {
    return [];
  }
}

function crashed() {
  const log = adb("logcat", "-b", "crash", "-d");
  return log.includes(APP) ? log : null;
}

async function alive(label) {
  await sleep(1500);
  fs.writeFileSync(`${out}/${String(++step).padStart(2, "0")}-${label}.png`, execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 64 * 1024 * 1024 }));
  const log = crashed();
  if (log) throw new Error(`CRASH at "${label}":\n${log}`);
  console.log(`ok: ${label}`);
}

async function find(pattern, seconds = 40) {
  for (let i = 0; i < seconds; i++) {
    const seen = nodes();
    // Android asks about notifications whenever the first reminder is set.
    // The emulator's own launcher sometimes stops answering: tell Android to wait.
    const allow = seen.find((n) => /^(Allow|Autoriser|Wait|Attendre)$/.test(n.text));
    if (allow) shell(`input tap ${allow.x} ${allow.y}`);
    else {
      const hit = seen.find((n) => pattern.test(n.text));
      if (hit) return hit;
    }
    const log = crashed();
    if (log) throw new Error(`CRASH while waiting for ${pattern}:\n${log}`);
    await sleep(1000);
  }
  throw new Error(`not on screen: ${pattern}. Seen: ${nodes().map((n) => n.text).filter(Boolean).join(" | ")}`);
}
const tap = async (pattern, seconds) => {
  const n = await find(pattern, seconds);
  shell(`input tap ${n.x} ${n.y}`);
  await sleep(800);
};
const tapIfThere = async (pattern) => {
  const n = nodes().find((x) => pattern.test(x.text));
  if (n) shell(`input tap ${n.x} ${n.y}`);
};

const launch = () => shell(`monkey -p ${APP} -c android.intent.category.LAUNCHER 1`);
const restart = async () => {
  shell(`am force-stop ${APP}`);
  await sleep(1000);
  launch();
};

async function pair() {
  fake.offerCode("7K4M9QX2");
  launch();
  await sleep(5000);
  // Straight to the manual screen: the welcome screen's mascot moves, which hides it from uiautomator.
  shell(`am start -W -a android.intent.action.VIEW -d atlasosmobile://manual ${APP}`);
  await find(/Backup code|Code de secours/i, 90);
  const inputs = () => nodes().filter((n) => n.cls === "android.widget.EditText");
  for (const [i, value] of ["10.0.2.2", "7K4M", "9QX2"].entries()) {
    const box = inputs()[i];
    if (i < 2 || box) {
      shell(`input tap ${box.x} ${box.y}`);
      await sleep(500);
      shell(`input text ${value}`);
      await sleep(800);
    }
  }
  // Close the keyboard, or it covers the button.
  if (/mInputShown=true/.test(shell("dumpsys input_method"))) shell("input keyevent 4");
  await sleep(1500);
  // The PC knows when it is paired; the "paired" screen has a moving mascot (0.3.0 cannot hold it still).
  const paired = () => [...fake.phones.values()].some((p) => p.status === "paired");
  for (let i = 0; i < 3 && !paired(); i++) {
    await tapIfThere(/^(Pair|Appairer)$/);
    await sleep(6000);
  }
  if (!paired()) throw new Error(`not paired. Seen: ${nodes().map((n) => n.text).filter(Boolean).join(" | ")}`);
  await alive("paired");
}

async function use() {
  await restart();
  await sleep(4000);
  await tapIfThere(/^(Allow|Autoriser)$/);
  await alive("opened");
  await tap(/^(28 days|28 jours)$/);
  await alive("28-days");
  await tap(/^(Settings|Réglages)$/);
  await sleep(2000);
  await tapIfThere(/^(Allow|Autoriser)$/);
  await alive("settings");
  await tap(/^\+$/);
  await tapIfThere(/^(Allow|Autoriser)$/);
  await alive("reminder-time-changed");
  const alarms = () => shell("dumpsys alarm").split("\n").filter((l) => l.includes(APP)).length;
  if (!alarms()) throw new Error("no alarm set for the morning reminder");
  console.log("ok: reminder alarms are set");
  await sleep(22_000); // the automatic update check
  await alive("after-automatic-update-check");
  shell("input swipe 500 1800 500 300 300");
  await tapIfThere(/Check for updates$|Vérifier les mises à jour$/);
  await sleep(5000);
  await alive("manual-update-check");
  shell("input keyevent 3"); // home
  await sleep(3000);
  launch();
  await alive("back-from-home");
  // The background sync, run now instead of whenever Android likes.
  shell("input keyevent 3");
  // "JOB #u0a190/4: …" or, with a namespace (WorkManager on Android 14+), "JOB androidx.work…:u0a190/4: …".
  // Registered = the app's own scheduler says so. Android's job list, needed to force the run, has not
  // always shown it on the release runner: it is kept in jobscheduler.txt to find out why.
  let registered = false;
  let dump = "";
  const jobs = new Map();
  for (let i = 0; i < 30 && !(registered && jobs.size); i++) {
    await sleep(2000);
    registered = /WM-SystemJobScheduler: Scheduling work|BackgroundTaskScheduler: (Enqueuing worker|Worker is already scheduled)/.test(adb("logcat", "-d"));
    dump = shell("dumpsys jobscheduler");
    for (const m of dump.matchAll(/^\s*JOB (?:#|@)?(?:([\w.]+)[:@])?#?u\w+\/(\d+):(.*)$/gm))
      if (m[3].includes(APP)) jobs.set(m[2], m[1]);
  }
  fs.writeFileSync(`${out}/jobscheduler.txt`, dump);
  if (!registered) throw new Error("the background sync was never scheduled");
  console.log("ok: background sync scheduled");
  for (const [id, space] of jobs) shell(`cmd jobscheduler run -f ${space ? `-n ${space} ` : ""}${APP} ${id}`);
  console.log(jobs.size ? `ok: background jobs run: ${jobs.size}` : "::warning::the job is not in Android's list, so it was not forced to run");
  await sleep(10_000);
  await alive("background-sync");
  await restart();
  await sleep(6000);
  await alive("second-start");
}

try {
  adb("logcat", "-b", "all", "-c");
  if (oldApk !== "-") {
    adb("install", oldApk);
    launch();
    await pair();
    shell(`am force-stop ${APP}`);
    if (process.env.BROKEN_APK) {
      adb("install", "-r", process.env.BROKEN_APK);
      launch();
      await sleep(8000);
      console.log(`the broken version ${crashed() ? "crashed, as reported" : "did not crash"}`);
      shell(`am force-stop ${APP}`);
      adb("logcat", "-b", "all", "-c");
    }
    adb("install", "-r", newApk);
    // What Android does after an update, even before the person opens the app.
    await sleep(8000);
    await alive("updated-not-opened");
    await use();
  } else {
    adb("install", newApk);
    launch();
    await pair();
    await use();
  }
  console.log("NO CRASH");
} catch (e) {
  console.log(String(e.message ?? e));
  process.exitCode = 1;
} finally {
  fs.writeFileSync(`${out}/logcat.txt`, adb("logcat", "-d"));
  fs.writeFileSync(`${out}/crash.txt`, adb("logcat", "-b", "crash", "-d"));
  await fake.close();
}

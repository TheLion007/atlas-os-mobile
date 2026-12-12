// Drives the app on a running Android emulator against a fake PC with made-up data, the way a
// person would: pair with the old version, install the new one over it, then use it. Fails as soon
// as Android records a crash. Usage: node tools/emulator/scenario.mjs <old.apk|-> <new.apk> <out>
// BROKEN_APK: a version installed and opened between the two (0.7.0, which crashed on opening).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createFakePc, sampleBundle } from "../fake-pc.mjs";

const [oldApk, newApk, out] = process.argv.slice(2);
const APP = "io.github.thelion007.atlasos";
fs.mkdirSync(out, { recursive: true });

const adb = (...args) => execFileSync("adb", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const shell = (cmd) => adb("shell", cmd);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// One block going on and two to come whatever the day and hour, so the screens and widgets have
// something to show.
function plan() {
  const bundle = sampleBundle();
  const today = bundle.days[0];
  const now = new Date().getHours() * 60 + new Date().getMinutes();
  const first = Math.max(0, Math.min(now - 30, 21 * 60));
  const at = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  const block = (taskId, title, start, minutes, more) => ({ taskId, title, projectId: "p-shop", start: at(start), minutes, part: 1, due: null, reason: "priority", late: false, ...more });
  today.blocks = [
    block("w-1", "Valider les prix", first, 90, { reason: "overdue", late: true, due: bundle.from }),
    block("w-2", "Site vitrine", first + 125, 30, { part: 2, projectId: "p-home" }),
    block("w-3", "Prototypes", first + 155, 20, { reason: "due", due: today.day }),
  ];
  today.capacity = 240;
  today.minutes = 140;
  return bundle;
}
const fake = createFakePc({ hosts: ["10.0.2.2"], bundle: plan });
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
    // The fields may show a moment after the screen's title (seen on Android 14).
    let box = inputs()[i];
    for (let t = 0; !box && i < 2 && t < 15; t++) {
      await sleep(1000);
      box = inputs()[i];
    }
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

/** Times a little more than a minute on the stopwatch; the PC must receive the session. */
async function stopwatch() {
  await tap(/^(Timer|Minuteur)$/);
  await tap(/^(Stopwatch|Chronomètre)$/);
  // While the figure ticks, Android cannot read the screen: remember where the main button is.
  const main = await find(/^(Start|Démarrer)$/);
  shell(`input tap ${main.x} ${main.y}`);
  await sleep(3000);
  await alive("stopwatch-running");
  await sleep(65_000);
  shell(`input tap ${main.x} ${main.y}`); // the same button, now "Pause"
  await sleep(2000);
  await tap(/^(Finish and save|Terminer et enregistrer)$/);
  for (let i = 0; i < 20 && fake.received.length === 0; i++) await sleep(1000);
  if (fake.received.length === 0) throw new Error("the PC did not receive the session");
  console.log(`ok: the PC received ${fake.received.length} session(s): ${fake.received[0].minutes} min`);
  shell("input swipe 500 1600 500 500 300");
  await sleep(2000);
  await alive("timer-history");
}

/** Puts both widgets on the home screen through Android's own dialog, and reads them there. */
async function widgets() {
  for (const [name, button] of [["next", /Next task|Prochaine tâche/], ["today", /“Today”|« Aujourd’hui »/]]) {
    for (let i = 0; i < 6 && !nodes().some((n) => button.test(n.text)); i++) shell("input swipe 500 1500 500 900 300");
    await tap(button);
    await tap(/^(Add to home screen|Add automatically|Add|Ajouter)$/i);
    await sleep(2000);
    console.log(`ok: ${name} widget added`);
  }
  shell("input keyevent 3");
  await sleep(4000);
  // The new widgets may be on the second page of the home screen.
  const seen = () => nodes().map((n) => n.text).join(" | ");
  let text = seen();
  await alive("home-widgets");
  for (let i = 0; i < 2; i++) {
    shell("input swipe 900 1200 100 1200 200");
    await sleep(2000);
    text += ` | ${seen()}`;
    await alive("home-widgets-next-page");
  }
  if (!/Valider les prix/.test(text)) throw new Error(`the widgets do not show the plan. Seen: ${text}`);
  console.log("ok: the widgets show the plan");
  launch();
  await sleep(3000);
}

async function use() {
  await restart();
  await sleep(4000);
  await tapIfThere(/^(Allow|Autoriser)$/);
  await alive("opened");
  await sleep(3000);
  await alive("today-with-blocks");
  await tap(/^(28 days|28 jours)$/);
  await alive("28-days");
  // Today again, once Android's notification question is out of the way.
  await tap(/^(Today|Aujourd’hui)$/);
  await alive("today");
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
  await stopwatch();
  await tap(/^(Settings|Réglages)$/);
  await widgets();
  await tap(/^(Settings|Réglages)$/);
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

// Drives the app on a running Android emulator against a fake PC with made-up data, the way a
// person would: pair with the old version, install the new one over it, then use it. Fails as soon
// as Android records a crash. Usage: node tools/emulator/scenario.mjs <old.apk|-> <new.apk> <out>
import fs from "node:fs";
import { createFakePc, sampleBundle } from "../fake-pc.mjs";
import { APP, adb, alive, crashed, find, launch, nodes, out, pair, restart, shell, sleep, tap, tapIfThere } from "./device.mjs";

const [oldApk, newApk] = process.argv.slice(2);
// One block going on and two to come whatever the day and hour, so the screens and widgets have
// something to show.
function plan() {
  const bundle = sampleBundle();
  const today = bundle.days[0];
  const now = new Date().getHours() * 60 + new Date().getMinutes();
  // The first block must still be running when the widgets are read: they drop the blocks that have ended.
  const first = Math.max(0, now - 30);
  const at = (start) => { const min = Math.min(start, 23 * 60 + 59); return `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`; };
  const block = (taskId, title, start, minutes, more) => ({ taskId, title, projectId: "p-shop", start: at(start), minutes, part: 1, due: null, reason: "priority", late: false, ...more });
  today.blocks = [
    block("w-1", "Valider les prix", first, 90, { reason: "overdue", late: true, due: bundle.from, intensity: "heavy" }),
    block("w-2", "Site vitrine", first + 125, 30, { part: 2, projectId: "p-home" }),
    block("w-3", "Prototypes", first + 155, 20, { reason: "due", due: today.day }),
  ];
  today.capacity = 240;
  today.minutes = 140;
  return bundle;
}
const fake = createFakePc({ hosts: ["10.0.2.2"], bundle: plan });
await fake.listen(47613, "0.0.0.0");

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
  if (!/heavy|lourd/.test(text)) throw new Error(`the widgets do not show the intensity. Seen: ${text}`);
  console.log("ok: the widgets show the plan and the intensity");
  launch();
  await sleep(3000);
}

const pairWithFake = () => {
  fake.offerCode("7K4M9QX2");
  return pair("7K4M9QX2", () => [...fake.phones.values()].some((p) => p.status === "paired"));
};

async function use() {
  await restart();
  await sleep(4000);
  await tapIfThere(/^(Allow|Autoriser)$/);
  await alive("opened");
  await sleep(3000);
  await alive("today-with-blocks");
  // This PC is older than 1.5.6 (its plan carries no task figures): no button, and the app says why.
  await tap(/^Site vitrine$/);
  await find(/Update Atlas OS to use this feature|Mets à jour Atlas OS pour utiliser cette fonction/);
  if (nodes().some((n) => /^(Not finished|Pas fini)$/.test(n.text))) throw new Error("the button shows with an older PC");
  await alive("older-pc-sheet");
  shell("input keyevent 4");
  await sleep(1000);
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
    await pairWithFake();
    shell(`am force-stop ${APP}`);
    adb("install", "-r", newApk);
    // What Android does after an update, even before the person opens the app.
    await sleep(8000);
    await alive("updated-not-opened");
    await use();
  } else {
    adb("install", newApk);
    launch();
    await pairWithFake();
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

// The update from the published app (1.0.0) and the validation of tasks, on a real Android emulator
// against Atlas OS's real phone server over a throw-away database with made-up data (atlas-os:
// tests/api/phone-live.test.ts with ATLAS_PHONE_CROWD=1: six tasks of two hours, one day holds five).
// Usage: node tools/emulator/validate.mjs <old.apk> <new.apk> <out>
import fs from "node:fs";
import { APP, adb, alive, find, launch, nodes, out, pair, restart, shell, sleep, tap, tapIfThere } from "./device.mjs";

const [oldApk, newApk] = process.argv.slice(2);

const pc = async (path) => {
  const res = await fetch(`http://127.0.0.1:47614${path}`);
  if (!res.ok) throw new Error(`control ${path}: ${res.status} ${await res.text()}`);
  return res.json();
};
function check(ok, what) {
  if (!ok) throw new Error(`failed: ${what}`);
  console.log(`ok: ${what}`);
}
const airplane = async (on) => {
  shell(`cmd connectivity airplane-mode ${on ? "enable" : "disable"}`);
  await sleep(on ? 4000 : 20_000);
};
const screen = () => nodes().map((n) => n.text).filter(Boolean).join(" | ");
const COUNT = /(\d+)\/(\d+) (?:done|faites)/;
const count = () => {
  const m = COUNT.exec(screen());
  return m ? { done: Number(m[1]), total: Number(m[2]) } : null;
};
const unticked = () => nodes().filter((n) => /^(Mark .* as done|Terminer .*)$/.test(n.text) && !/, (done|terminée)$/.test(n.text));

async function waitCount(done, what, total) {
  for (let i = 0; i < 20; i++) {
    const c = count();
    if (c && c.done === done && (total === undefined || c.total === total)) return console.log(`ok: ${what} (${c.done}/${c.total})`);
    await sleep(1000);
  }
  throw new Error(`failed: ${what}. Screen: ${screen()}`);
}

async function synced(expected, what) {
  for (let i = 0; i < 6; i++) {
    await restart();
    for (let t = 0; t < 10; t++) {
      await sleep(2000);
      if (expected(await pc("/state"))) return console.log(`ok: ${what}`);
    }
  }
  throw new Error(`failed: ${what}. PC: ${JSON.stringify(await pc("/state"))}. Screen: ${screen()}`);
}

try {
  adb("logcat", "-b", "all", "-c");
  // The published app first: pair and see the plan.
  adb("install", oldApk);
  launch();
  const { code } = await pc("/offer");
  await pair(code.replace("-", ""), async () => (await pc("/state")).phones === 1);
  await restart();
  await sleep(6000);
  await tapIfThere(/^(Allow|Autoriser)$/);
  await find(/^Fiches produits$/);
  check(!/SECRET/i.test(screen()), "1.0.0 shows nothing of the locked project");
  // Updated in place: still paired, same plan.
  shell(`am force-stop ${APP}`);
  adb("install", "-r", newApk);
  await sleep(5000);
  launch();
  await sleep(6000);
  await find(/^Fiches produits$/);
  await alive("updated");
  const start = count();
  check(start && start.done === 0 && start.total === 5, `the day holds 5 tasks, none done (${JSON.stringify(start)})`);

  // Done, offline: the row stays, ticked, and the ring counts it.
  await airplane(true);
  const first = (await find(/^(Mark .* as done|Terminer .*)$/));
  shell(`input tap ${first.x} ${first.y}`);
  await sleep(1500);
  await alive("ticked-offline");
  await waitCount(1, "one task done, the row stays", 5);
  await find(/^(Done|Terminée)$/);
  await restart();
  await sleep(6000);
  await waitCount(1, "still one done after a restart, offline", 5);
  check((await pc("/state")).done.length === 0, "nothing reached the PC while offline");

  // Back online: the PC closes the task and plans another, which must not take its place.
  await airplane(false);
  await synced((s) => s.done.length === 1 && s.statuses[s.ids[0]] === "done" || s.done.length === 1, "the PC receives Done and closes the task");
  const state = await pc("/state");
  check(Object.values(state.statuses).filter((s) => s === "done").length === 1, "exactly one task is done on the PC");
  await restart();
  await sleep(8000);
  await alive("after-sync");
  await waitCount(1, "after the sync the day still holds the same 5 tasks, nothing replaced the done one", 5);

  // "Not finished" on one of them: it stays in the day, to resume.
  await tap(/(Not finished|Pas fini)$/); // the row's button opens the task sheet
  await sleep(1500);
  // The sheet has its own "Not finished" button, drawn above the row: it is the last one on screen.
  const sheetButton = nodes().filter((n) => /(Not finished|Pas fini)$/.test(n.text)).pop();
  if (!sheetButton) throw new Error("the task sheet did not open");
  shell(`input tap ${sheetButton.x} ${sheetButton.y}`);
  await sleep(1500);
  await tap(/^(Save|Enregistrer)$/);
  await sleep(1500);
  // Saving leaves the task sheet open (the unfinished walk reads it there); close it to see the day.
  await tap(/^(Close|Fermer)$/);
  await find(/^(To resume|À reprendre)$/);
  await alive("to-resume");
  await waitCount(1, "a task to resume is not counted as done", 5);

  // Tick everything else: the day is wrapped up, not finished.
  // Five tasks do not all fit on the screen: scroll down for the ones below before giving up, then
  // come back up to the summary.
  for (let i = 0, scrolls = 0; i < 8 && scrolls < 4; i++) {
    const next = unticked()[0];
    if (!next) {
      shell("input swipe 540 1700 540 800 300");
      scrolls++;
      await sleep(1200);
      continue;
    }
    shell(`input tap ${next.x} ${next.y}`);
    await sleep(2500);
  }
  for (let i = 0; i < 4; i++) shell("input swipe 540 800 540 1700 200");
  await sleep(1500);
  await find(/^(Day wrapped up\.|Journée bouclée\.)$/);
  await alive("day-wrapped-up");
  check(/to resume|à reprendre/i.test(screen()), "the task to resume is recalled under the summary");
  await tap(/^(Give me more|J’en veux plus)$/);
  await alive("give-me-more");

  // Widgets: put three on the home screen from Settings, read them, run the stopwatch from one.
  await restart();
  await sleep(6000);
  await tap(/^(Settings|Réglages)$/);
  const pin = async (label, name) => {
    for (let i = 0; i < 6 && !nodes().some((n) => label.test(n.text)); i++) {
      shell("input swipe 540 1700 540 700 300");
      await sleep(700);
    }
    await tap(label);
    await tap(/^(Add to home screen|Add automatically|Add|Ajouter.*)$/, 20);
    await sleep(2500);
    await alive(`pinned-${name}`);
    launch();
    await sleep(3000);
    await tap(/^(Settings|Réglages)$/);
  };
  await pin(/^(Add “Done today”|Ajouter « Terminé aujourd’hui »)$/, "done");
  await pin(/^(Add “Stopwatch”|Ajouter « Chronomètre »)$/, "chrono");
  await pin(/^(Add “Day progress”|Ajouter « Avancée du jour »)$/, "progress");
  shell("input keyevent KEYCODE_HOME");
  await sleep(4000);
  await alive("home-with-widgets");
  const home = () => nodes().map((n) => n.text).filter(Boolean).join(" | ");
  console.log(`home: ${home()}`);
  check(/Done today|Terminé aujourd’hui/.test(home()), "the Done today widget is on the home screen");
  check(/(\d+)\/(\d+) (done|faites)|\d+ %/.test(home()), "a widget shows the day's counter");
  // The stopwatch runs without the app opening, and its clock moves by itself.
  const startBtn = nodes().find((n) => /^(Start|Démarrer)$/.test(n.text));
  check(!!startBtn, "the stopwatch widget has its Start button");
  shell(`input tap ${startBtn.x} ${startBtn.y}`);
  await sleep(2500);
  const clock = () => /\b\d{2}:\d{2}\b/.exec(home())?.[0] ?? null;
  const t1 = clock();
  await sleep(4000);
  const t2 = clock();
  await alive("stopwatch-running");
  check(t1 !== null && t2 !== null && t1 !== t2, `the widget's Chronometer counts by itself (${t1} then ${t2})`);
  const stop = nodes().find((n) => /^(Stop|Arrêter)$/.test(n.text));
  check(!!stop, "the stopwatch widget has its Stop button");
  shell(`input tap ${stop.x} ${stop.y}`);
  await sleep(2000);
  await alive("stopwatch-stopped");
  console.log("NO CRASH");
} catch (e) {
  console.log(String(e.message ?? e));
  process.exitCode = 1;
} finally {
  fs.writeFileSync(`${out}/logcat.txt`, adb("logcat", "-d"));
  fs.writeFileSync(`${out}/crash.txt`, adb("logcat", "-b", "crash", "-d"));
}

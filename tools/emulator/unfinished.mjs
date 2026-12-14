// The update from the published app and "Not finished", on a real Android emulator against Atlas OS's
// real phone server over a throw-away database (atlas-os: tests/api/phone-live.test.ts).
// Usage: node tools/emulator/unfinished.mjs <old.apk> <new.apk> <out>
import fs from "node:fs";
import { APP, adb, alive, find, launch, nodes, out, pair, restart, shell, sleep, tap, tapIfThere } from "./device.mjs";

const [oldApk, newApk] = process.argv.slice(2);
const TASK = /^Fiches produits$/;
const NOTE = "reste les photos";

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
  await sleep(on ? 4000 : 20_000); // Wi-Fi takes a while to come back
};

const screen = () => nodes().map((n) => n.text).filter(Boolean).join(" | ");
const noSecret = () => check(!/SECRET/i.test(screen()), "nothing of the locked project on screen");

/** Opens the app again until the PC shows what is expected: a sync runs at each opening. */
async function synced(expected, what) {
  for (let i = 0; i < 6; i++) {
    await restart();
    for (let t = 0; t < 10; t++) {
      await sleep(2000);
      const state = await pc("/state");
      if (expected(state)) {
        console.log(`ok: ${what}`);
        return state;
      }
    }
  }
  throw new Error(`failed: ${what}. PC: ${JSON.stringify(await pc("/state"))}. Screen: ${screen()}`);
}

/** Scrolls until something shows, then taps it. */
async function scrollTap(pattern) {
  for (let i = 0; i < 6 && !nodes().some((n) => pattern.test(n.text)); i++) {
    shell("input swipe 500 1700 500 900 300");
    await sleep(800);
  }
  await tap(pattern);
}

const hideKeyboard = async () => {
  if (/mInputShown=true/.test(shell("dumpsys input_method"))) shell("input keyevent 4");
  await sleep(1200);
};

/** In an open task sheet: "Not finished", a note, 15 minutes more, save. */
async function markUnfinished(note) {
  await scrollTap(/^(Not finished|Pas fini)$/);
  let field;
  for (let i = 0; i < 20 && !field; i++) {
    await sleep(1000);
    field = nodes().find((n) => n.cls === "android.widget.EditText");
  }
  if (!field) throw new Error(`no note field. Seen: ${screen()}`);
  shell(`input tap ${field.x} ${field.y}`);
  await sleep(800);
  shell("input keyevent KEYCODE_MOVE_END");
  shell(`input text ${note.replace(/ /g, "%s")}`);
  await sleep(800);
  await hideKeyboard();
  await scrollTap(/^(More time|Plus de temps)$/);
  await alive("unfinished-form");
  await scrollTap(/^(Save for next time|Garder pour la prochaine fois)$/);
  await find(/waiting to sync|en attente de synchro/);
}

try {
  adb("logcat", "-b", "all", "-c");

  // The published app: pair, then time a session the PC cannot receive yet.
  adb("install", oldApk);
  launch();
  const { code } = await pc("/offer");
  await pair(code.replace("-", ""), async () => (await pc("/state")).phones === 1);
  await restart();
  await sleep(6000);
  await tapIfThere(/^(Allow|Autoriser)$/);
  await find(TASK);
  noSecret();
  await airplane(true);
  await tap(/^(Timer|Minuteur)$/);
  await tap(/^(Stopwatch|Chronomètre)$/);
  const main = await find(/^(Start|Démarrer)$/);
  shell(`input tap ${main.x} ${main.y}`);
  await sleep(68_000);
  shell(`input tap ${main.x} ${main.y}`);
  await sleep(2000);
  await tap(/^(Finish and save|Terminer et enregistrer)$/);
  await alive("0.9.0-session-offline");
  check((await pc("/state")).sessions.length === 0, "the session waits on the phone");

  // Updated while still offline: nothing may be lost.
  shell(`am force-stop ${APP}`);
  adb("install", "-r", newApk);
  await sleep(5000);
  launch();
  await sleep(6000);
  await alive("updated-offline");
  await find(TASK);
  await airplane(false);
  await synced((s) => s.sessions.length === 1 && s.phones === 1, "after the update the phone is still paired and hands over its session");

  // "Not finished" in airplane mode: kept through a restart, sent once back.
  await airplane(true);
  await restart();
  await sleep(6000);
  await tap(TASK);
  await alive("task-sheet");
  noSecret();
  await markUnfinished(NOTE);
  await alive("waiting-in-sheet");
  await restart();
  await sleep(6000);
  await find(/waiting to sync|en attente de synchro/);
  await alive("waiting-after-restart");
  check((await pc("/state")).journal.length === 0, "nothing reached the PC while offline");
  await airplane(false);
  let state = await synced((s) => s.journal.length === 1, "the PC receives it");
  check(state.journal[0].outcome === "applied", "applied to the task");
  check(state.task.resumeNote === NOTE && state.task.resumeAfter !== null, "the task holds the note and is to be picked up again");
  check(Math.round(state.task.remainingEffort * 60) === state.journal[0].minutes, "with the time left");
  check(state.sessions.length === 1, "the history is intact");

  // The PC changes the task while the phone is offline: both are kept.
  await restart();
  await sleep(8000);
  await tap(/^(28 days|28 jours)$/);
  await alive("28-days-after");
  noSecret();
  await airplane(true);
  await scrollTap(TASK);
  await alive("sheet-from-28-days");
  await markUnfinished(" et la legende");
  await pc("/edit");
  await airplane(false);
  state = await synced((s) => s.journal.length === 2, "the PC receives the second one");
  check(state.journal[1].outcome === "merged", "merged with the change made on the PC");
  check(state.task.resumeNote.includes("et la legende") && state.task.resumeNote.includes("Note du PC"), "neither note is lost");
  await restart();
  await sleep(8000);
  await alive("today-at-the-end");
  noSecret();
  console.log("NO CRASH");
} catch (e) {
  console.log(String(e.message ?? e));
  process.exitCode = 1;
} finally {
  fs.writeFileSync(`${out}/logcat.txt`, adb("logcat", "-d"));
  fs.writeFileSync(`${out}/crash.txt`, adb("logcat", "-b", "crash", "-d"));
}

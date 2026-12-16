// The update from the published app (1.0.1) and the validation of tasks, on a real Android emulator
// against Atlas OS's real phone server over a throw-away database with made-up data (atlas-os:
// tests/api/phone-live.test.ts with ATLAS_PHONE_CROWD=1: six tasks of two hours, one day holds five).
// Usage: node tools/emulator/validate.mjs <old.apk> <new.apk> <out>
import { execFileSync } from "node:child_process";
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

/** The screen as raw pixels (RGBA after a short header). */
function picture() {
  const raw = execFileSync("adb", ["exec-out", "screencap"], { maxBuffer: 64 * 1024 * 1024 });
  const [w, h] = [raw.readUInt32LE(0), raw.readUInt32LE(4)];
  return { w, h, px: raw.subarray(raw.length - w * h * 4) };
}

/** The rectangle holding every pixel `hit` accepts, below the status bar; null when there is none. */
function box({ w, h }, hit) {
  let found = null;
  for (let y = 160; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!hit((y * w + x) * 4, x, y)) continue;
      found ??= { x1: x, y1: y, x2: x, y2: y };
      found = { x1: Math.min(found.x1, x), y1: found.y1, x2: Math.max(found.x2, x), y2: y };
    }
  }
  return found;
}

/** Every page of the home screen, from the first: what each one says, with a picture of it. */
async function homePages(label) {
  shell("input keyevent KEYCODE_HOME");
  await sleep(1500);
  shell("input keyevent KEYCODE_HOME");
  await sleep(2500);
  const pages = [];
  for (let i = 0; i < 10; i++) {
    // Text and description both: a button that shows "▶" says "Start" in its description.
    const text = nodes().flatMap((n) => [n.text, n.desc === n.text ? "" : n.desc]).filter(Boolean).join(" | ");
    if (pages.at(-1) === text) break;
    pages.push(text);
    await alive(`${label}-${i + 1}`);
    shell("input swipe 950 1200 100 1200 300");
    await sleep(2500);
  }
  return pages;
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
  check(!/SECRET/i.test(screen()), "1.0.1 shows nothing of the locked project");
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

  // Widgets, in the dark theme of the design: three first, to run the stopwatch from one.
  shell("cmd uimode night yes");
  await restart();
  await sleep(6000);
  await tap(/^(Settings|Réglages)$/);
  const pin = async (label, name) => {
    // Clear of the tab bar at the bottom, or the tap changes tab.
    for (let i = 0; i < 10 && !nodes().some((n) => label.test(n.text) && n.y < 2050); i++) {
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
  // A failure of the stopwatch is kept for the end, so that the other widgets are still pinned and read.
  let stopwatch = null;
  try {
    // The stopwatch runs without the app opening, and its clock moves by itself.
    check(/(^|\| )00:00( \||$)/.test(home()), "the stopped stopwatch shows 00:00");
    const startBtn = nodes().find((n) => /^(Start|Démarrer)$/.test(n.desc));
    check(!!startBtn, "the stopwatch widget has its Start button");
    shell(`input tap ${startBtn.x} ${startBtn.y}`);
    await sleep(3000);
    // While it runs the screen is never idle, and uiautomator cannot read it: two pictures 4 s apart
    // must differ, and only inside the stopwatch widget (the status bar left aside).
    const shotA = picture();
    await sleep(4000);
    const shotB = picture();
    await alive("stopwatch-running");
    const moved = box(shotA, (i) => shotA.px.readUInt32LE(i) !== shotB.px.readUInt32LE(i));
    const inside = (b) => b && Math.abs(b.x1 - startBtn.x) < 450 && Math.abs(b.x2 - startBtn.x) < 450 && Math.abs(b.y1 - startBtn.y) < 270 && Math.abs(b.y2 - startBtn.y) < 270;
    check(inside(moved), `the widget's Chronometer counts by itself (what changed: ${JSON.stringify(moved)})`);
    // Pause, found by its colour in that widget; the screen is then still and the time can be read.
    const pause = box(shotB, (i, x, y) => {
      const [r, g, bl] = [shotB.px[i], shotB.px[i + 1], shotB.px[i + 2]];
      return bl > 180 && r < 120 && g < 130 && Math.abs(x - startBtn.x) < 350 && Math.abs(y - startBtn.y) < 150;
    });
    check(!!pause, "the running stopwatch shows its Pause button");
    shell(`input tap ${(pause.x1 + pause.x2) >> 1} ${(pause.y1 + pause.y2) >> 1}`);
    await sleep(2500);
    const clock = () => /\b\d{2}:\d{2}\b/.exec(home())?.[0] ?? null;
    const t1 = clock();
    await sleep(3000);
    const t2 = clock();
    await alive("stopwatch-paused");
    check(t1 !== null && t1 >= "00:06" && t1 === t2, `paused, it keeps the time it counted (${t1} then ${t2})`);
    const stop = nodes().find((n) => /^(Stop|Arrêter)$/.test(n.desc));
    check(!!stop, "the stopwatch widget has its Stop button");
    shell(`input tap ${stop.x} ${stop.y}`);
    await sleep(2000);
    await alive("stopwatch-stopped");
  } catch (e) {
    stopwatch = e;
    console.log(String(e.message ?? e));
  }

  // Then the others, and every widget is read where it sits: its own words, never the locked project.
  launch();
  await sleep(3000);
  await tap(/^(Settings|Réglages)$/);
  await pin(/^(Add “To do now”|Ajouter « À faire maintenant »)$/, "next");
  await pin(/^(Add “Day list”|Ajouter « Liste du jour »)$/, "today");
  await pin(/^(Add “My assistant”|Ajouter « Mon assistant »)$/, "assistant");
  await pin(/^(Add “To resume”|Ajouter « À reprendre »)$/, "resume");
  await pin(/^(Add “My week”|Ajouter « Ma semaine »)$/, "week");
  await pin(/^(Add “Time worked”|Ajouter « Temps travaillé »)$/, "worked");
  await pin(/^(Add “Last sync”|Ajouter « Dernière synchro »)$/, "sync");
  await pin(/^(Add “Next deadline”|Ajouter « Prochaine échéance »)$/, "due");
  await pin(/^(Add “Streak”|Ajouter « Série »)$/, "streak");
  await pin(/^(Add “28 days”|Ajouter « 28 jours »)$/, "month");
  await pin(/^(Add “Shortcuts”|Ajouter « Raccourcis »)$/, "shortcuts");
  const WIDGETS = [
    [/Done today, \d+\/\d+ done/, "Done today"],
    [/(^|\| )Ready( \||$)/, "Stopwatch"],
    [/Day progress, \d+\/\d+ done, \d+ %/, "Day progress"],
    [/To do now, \S/, "To do now"],
    [/Today, \d+\/\d+ done/, "Day list"],
    [/My assistant, [^|]+, \d+\/\d+ done/, "My assistant"],
    [/To resume, \d+/, "To resume"],
    [/(^|\| )My week( \||$)/, "My week"],
    [/Time worked, Today [^|]+, This week \S/, "Time worked"],
    [/Last sync, (just now|\d+ (min|h|d) ago)/, "Last sync"],
    [/Next deadline|No deadline/, "Next deadline"],
    [/Streak, \d+ days in a row/, "Streak"],
    [/(^|\| )28 days( \||$)/, "28 days"],
    [/(^|\| )Sync( \||$)/, "Shortcuts"],
  ];
  const pages = await homePages("widgets-dark");
  console.log(`widgets: ${pages.join("\n--- next page\n")}`);
  const all = pages.join(" | ");
  for (const [words, name] of WIDGETS) check(words.test(all), `the ${name} widget shows its content`);
  check(!/SECRET/i.test(all), "no widget shows anything of the locked project");
  // Screenshots only: the same widgets in the light theme.
  shell("cmd uimode night no");
  await sleep(3000);
  await homePages("widgets-light");
  if (stopwatch) throw stopwatch;
  console.log("NO CRASH");
} catch (e) {
  console.log(String(e.message ?? e));
  process.exitCode = 1;
} finally {
  fs.writeFileSync(`${out}/logcat.txt`, adb("logcat", "-d"));
  fs.writeFileSync(`${out}/crash.txt`, adb("logcat", "-b", "crash", "-d"));
}

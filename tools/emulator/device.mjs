// Driving the app on a running Android emulator, shared by the walks of this folder.
import { execFileSync } from "node:child_process";
import fs from "node:fs";

export const APP = "io.github.thelion007.atlasos";
export const out = process.argv[4];
fs.mkdirSync(out, { recursive: true });

export const adb = (...args) => execFileSync("adb", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
export const shell = (cmd) => adb("shell", cmd);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let step = 0;
export function nodes() {
  try {
    // A dump can fail while something moves: never read the previous screen's file.
    shell("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml");
    const xml = adb("exec-out", "cat", "/sdcard/ui.xml");
    return [...xml.matchAll(/<node [^>]*>/g)].map(([n]) => {
      const attr = (a) => new RegExp(` ${a}="([^"]*)"`).exec(n)?.[1] ?? "";
      const [x1, y1, x2, y2] = attr("bounds").match(/\d+/g).map(Number);
      return { text: attr("text") || attr("content-desc"), desc: attr("content-desc"), cls: attr("class"), x: (x1 + x2) >> 1, y: (y1 + y2) >> 1 };
    });
  } catch {
    return [];
  }
}

export function crashed() {
  const log = adb("logcat", "-b", "crash", "-d");
  return log.includes(APP) ? log : null;
}

export async function alive(label) {
  await sleep(1500);
  fs.writeFileSync(`${out}/${String(++step).padStart(2, "0")}-${label}.png`, execFileSync("adb", ["exec-out", "screencap", "-p"], { maxBuffer: 64 * 1024 * 1024 }));
  const log = crashed();
  if (log) throw new Error(`CRASH at "${label}":\n${log}`);
  console.log(`ok: ${label}`);
}

export async function find(pattern, seconds = 40) {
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
export const tap = async (pattern, seconds) => {
  const n = await find(pattern, seconds);
  shell(`input tap ${n.x} ${n.y}`);
  await sleep(800);
};
export const tapIfThere = async (pattern) => {
  const n = nodes().find((x) => pattern.test(x.text));
  if (n) shell(`input tap ${n.x} ${n.y}`);
};

export const launch = () => shell(`monkey -p ${APP} -c android.intent.category.LAUNCHER 1`);
export const restart = async () => {
  shell(`am force-stop ${APP}`);
  await sleep(1000);
  launch();
};

/** Pairs by the manual code; `paired` asks the PC whether it took. */
export async function pair(code, paired) {
  // The emulator's launcher sometimes stops answering and Android covers the screen with a
  // "not responding" dialog, again and again. The test does not need that dialog: hide them.
  shell("settings put global hide_error_dialogs 1");
  launch();
  await sleep(5000);
  // Straight to the manual screen: the welcome screen's mascot moves, which hides it from uiautomator.
  shell(`am start -W -a android.intent.action.VIEW -d atlasosmobile://manual ${APP}`);
  // The welcome screen may still be there (the link was not taken): go in by its button.
  await tapIfThere(/^(Wait|Attendre)$/);
  await tapIfThere(/^(Enter the code by hand|Saisir le code à la main)$/);
  await find(/Backup code|Code de secours/i, 90);
  const inputs = () => nodes().filter((n) => n.cls === "android.widget.EditText");
  for (const [i, value] of ["10.0.2.2", code.slice(0, 4), code.slice(-4)].entries()) {
    // The fields may show a moment after the screen's title (seen on Android 14).
    let box = inputs()[i];
    for (let t = 0; !box && i < 2 && t < 30; t++) {
      // A "not responding" dialog of the emulator's launcher can cover the screen: wait it out.
      await tapIfThere(/^(Wait|Attendre)$/);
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
  for (let i = 0; i < 5 && !(await paired()); i++) {
    // A "not responding" dialog of the emulator's launcher would take the tap.
    await tapIfThere(/^(Wait|Attendre)$/);
    await sleep(1000);
    await tapIfThere(/^(Pair|Appairer)$/);
    await sleep(6000);
  }
  if (!(await paired())) throw new Error(`not paired. Seen: ${nodes().map((n) => n.text).filter(Boolean).join(" | ")}`);
  await alive("paired");
}

import { Directory, File, Paths } from "expo-file-system";
import { requireNativeModule } from "expo";
import { useEffect, useSyncExternalStore } from "react";
import { AppState } from "react-native";
import app from "../../app.json";
import { CHECK_EVERY_MS, FIRST_CHECK_DELAY_MS, findUpdate, type Update } from "./core";

/**
 * Updates from GitHub, as Atlas OS does them on the PC: checked automatically unless switched off,
 * but nothing is downloaded or installed without a tap. This is the only part of the app that uses
 * the Internet; the sync with the PC never does.
 */
type Verdict = "ok" | "unreadable" | "package" | "signature" | "older";
const native = () =>
  requireNativeModule<{ check(uri: string): Promise<Verdict>; install(uri: string): Promise<Verdict> }>("ApkInstall");

export interface UpdateState {
  auto: boolean;
  status: "idle" | "checking" | "uptodate" | "available" | "downloading" | "ready";
  latest: Update | null;
  error: "check" | "download" | Exclude<Verdict, "ok"> | null;
}

let state: UpdateState = { auto: true, status: "idle", latest: null, error: null };
const listeners = new Set<() => void>();
const set = (next: Partial<UpdateState>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

export function useUpdate(): UpdateState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
  );
}

const settings = () => new File(Paths.document, "update-v1.json");
const folder = () => new Directory(Paths.cache, "updates");
const apk = (version: string) => new File(folder(), `atlas-os-v${version}.apk`);

export async function setAutoCheck(auto: boolean): Promise<void> {
  set({ auto });
  const f = settings();
  if (!f.exists) f.create();
  await f.write(JSON.stringify({ auto }));
}

async function readAuto(): Promise<boolean> {
  try {
    const f = settings();
    return !f.exists || (JSON.parse(await f.text()) as { auto?: unknown }).auto !== false;
  } catch {
    return true;
  }
}

let checkedAt = 0;

export async function check(): Promise<void> {
  if (state.status === "checking" || state.status === "downloading" || state.status === "ready") return;
  set({ status: "checking", error: null });
  checkedAt = Date.now();
  try {
    const latest = await findUpdate((url, init) => fetch(url, init), app.expo.version);
    set(latest ? { status: "available", latest } : { status: "uptodate", latest: null });
  } catch {
    set({ status: "idle", error: "check" });
  }
}

export async function download(): Promise<void> {
  const { latest, status } = state;
  if (status !== "available" || !latest) return;
  set({ status: "downloading", error: null });
  try {
    // Only ever one update file on the phone.
    if (folder().exists) folder().delete();
    folder().create();
    const file = apk(latest.version);
    await File.downloadFileAsync(latest.url, file);
    const verdict = await native().check(file.uri);
    if (verdict === "ok") return set({ status: "ready" });
    file.delete();
    set({ status: "available", error: verdict });
  } catch {
    set({ status: "available", error: "download" });
  }
}

/** Opens Android's installer, after one more check of the file. */
export async function install(): Promise<void> {
  const { latest, status } = state;
  if (status !== "ready" || !latest) return;
  try {
    const verdict = await native().install(apk(latest.version).uri);
    if (verdict !== "ok") set({ status: "available", error: verdict });
  } catch {
    set({ status: "available", error: "download" });
  }
}

/** The automatic check: shortly after the app opens, then every few hours while it is used. */
export function useAutoUpdateCheck(): void {
  useEffect(() => {
    const due = async () => {
      const auto = await readAuto();
      set({ auto });
      if (auto && Date.now() - checkedAt >= CHECK_EVERY_MS) await check();
    };
    void readAuto().then((auto) => set({ auto }));
    const first = setTimeout(() => void due(), FIRST_CHECK_DELAY_MS);
    const timer = setInterval(() => void due(), CHECK_EVERY_MS);
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active" && checkedAt) void due();
    });
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      sub.remove();
    };
  }, []);
}

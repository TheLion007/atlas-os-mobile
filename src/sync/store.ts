import * as Crypto from "expo-crypto";
import * as Network from "expo-network";
import { useSyncExternalStore } from "react";
import { currentPairing, loadPairing, savePairing } from "../pairing/store";
import { reschedule } from "../reminder/schedule";
import { currentDayLog, loadDay, sendDoneEntries } from "../day/store";
import { importWidgetSessions, sendSessions } from "../timer/store";
import { sendUnfinished } from "../unfinished/store";
import { updateWidgets } from "../widget";
import { readCopy, writeCopy } from "./cache";
import { belongsTo, syncOnce, type Copy, type SyncStatus } from "./core";

/** The plan the screens show, and what the last sync said. One sync at a time. */
export interface SyncState {
  loaded: boolean;
  syncing: boolean;
  /** null until a sync has answered since the app started. */
  status: SyncStatus | null;
  copy: Copy | null;
}

let state: SyncState = { loaded: false, syncing: false, status: null, copy: null };
const listeners = new Set<() => void>();
const set = (next: Partial<SyncState>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

export function useSync(): SyncState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => state,
  );
}

async function network() {
  const [net, ip] = await Promise.all([Network.getNetworkStateAsync(), Network.getIpAddressAsync()]);
  const local = net.type === Network.NetworkStateType.WIFI || net.type === Network.NetworkStateType.ETHERNET;
  return { local, ip: ip && ip !== "0.0.0.0" ? ip : null };
}

async function show(): Promise<void> {
  const copy = await readCopy();
  const pairing = currentPairing();
  set({ loaded: true, copy: copy && pairing && belongsTo(copy, pairing) ? copy : null });
}

async function run(): Promise<void> {
  await loadPairing();
  const pairing = currentPairing();
  if (!pairing) return set({ loaded: true, copy: null, status: null });
  // Work the Stopwatch widget timed while the app was closed joins the history first.
  await importWidgetSessions();
  // The last copy first: the plan is on screen before the network answers.
  await show();
  // The widgets get the saved plan now, not once the network has answered (or not): after an update
  // they hold the old format, and the PC may be off.
  await loadDay();
  await updateWidgets(state.copy, state.status, currentDayLog());
  set({ syncing: true });
  try {
    const once = () => syncOnce({
      // As it is now: a first fetch may have found the PC at a new address.
      pairing: currentPairing() ?? pairing,
      network,
      fetch: (url, init) => fetch(url, init),
      now: Date.now,
      randomBytes: (n) => Crypto.getRandomBytes(n),
      readCopy,
      writeCopy,
      savePairing,
      stillPaired: () => currentPairing()?.device === pairing.device,
    });
    const status = await once();
    await show();
    set({ status, syncing: false });
    const found = currentPairing();
    if (status === "ok" && found?.device === pairing.device) {
      await sendSessions(found);
      // The PC has closed or planned them again: fetch the plan that shows it.
      const sentDone = await sendDoneEntries(found);
      if ((await sendUnfinished(found)) + sentDone > 0) {
        await once();
        await show();
      }
    }
  } catch {
    set({ status: "failed", syncing: false });
  }
}

let running: { device: string | undefined; done: Promise<void> } | null = null;

export function sync(): Promise<void> {
  const device = currentPairing()?.device;
  // Paired again while the old pairing was syncing: wait for it, then sync the new one.
  if (running && running.device !== device) return running.done.then(sync);
  if (!running) {
    const done: Promise<void> = run().then(reschedule).then(async () => { await loadDay(); await updateWidgets(state.copy, state.status, currentDayLog()); }).finally(() => {
      running = null;
    });
    running = { device, done };
  }
  return running.done;
}

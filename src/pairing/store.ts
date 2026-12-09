import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import type { Pairing } from "../protocol/pairing.ts";

/**
 * The pairing (PC id, addresses, the phone's id and secret key) lives in expo-secure-store:
 * on Android, encrypted with a key held by the Android Keystore. Nothing about it is kept
 * anywhere else. Uninstalling the app erases it.
 */

const KEY = "atlas.pairing.v1";

type State = { loaded: boolean; pairing: Pairing | null };
let state: State = { loaded: false, pairing: null };
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};

export async function loadPairing(): Promise<void> {
  if (state.loaded) return;
  let pairing: Pairing | null = null;
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    pairing = raw ? (JSON.parse(raw) as Pairing) : null;
  } catch {
    pairing = null;
  }
  set({ loaded: true, pairing });
}

export async function savePairing(pairing: Pairing): Promise<void> {
  await SecureStore.setItemAsync(KEY, JSON.stringify(pairing));
  set({ loaded: true, pairing });
}

export async function forgetPairing(): Promise<void> {
  await SecureStore.deleteItemAsync(KEY);
  set({ loaded: true, pairing: null });
}

export function usePairing(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

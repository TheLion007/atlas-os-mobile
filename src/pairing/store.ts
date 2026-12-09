import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import type { Pairing } from "../protocol/pairing.ts";
import { createPairingStore, type PairingState } from "./store-core.ts";

/**
 * The pairing (PC id, addresses, the phone's id and secret key) lives in expo-secure-store:
 * on Android, encrypted with a key held by the Android Keystore. Nothing about it is kept
 * anywhere else. Uninstalling the app erases it.
 */
const store = createPairingStore({
  get: (key) => SecureStore.getItemAsync(key),
  set: (key, value) => SecureStore.setItemAsync(key, value),
  remove: (key) => SecureStore.deleteItemAsync(key),
});

export const loadPairing = (): Promise<void> => store.load();
export const savePairing = (pairing: Pairing): Promise<void> => store.save(pairing);
export const forgetPairing = (): Promise<void> => store.forget();

export function usePairing(): PairingState {
  return useSyncExternalStore(store.subscribe, store.getState);
}

import type { Pairing } from "../protocol/pairing.ts";

/**
 * The pairing store without any platform: the storage (Android Keystore through expo-secure-store
 * in the app, a map in the tests) and the subscribers are passed in. See ./store.ts.
 */
export interface Storage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export type PairingState = { loaded: boolean; pairing: Pairing | null };

export const PAIRING_KEY = "atlas.pairing.v1";

export function createPairingStore(storage: Storage) {
  let state: PairingState = { loaded: false, pairing: null };
  const listeners = new Set<() => void>();
  const set = (next: PairingState) => {
    state = next;
    listeners.forEach((l) => l());
  };
  return {
    getState: () => state,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    async load(): Promise<void> {
      if (state.loaded) return;
      let pairing: Pairing | null = null;
      try {
        const raw = await storage.get(PAIRING_KEY);
        pairing = raw ? (JSON.parse(raw) as Pairing) : null;
      } catch {
        pairing = null;
      }
      set({ loaded: true, pairing });
    },
    async save(pairing: Pairing): Promise<void> {
      await storage.set(PAIRING_KEY, JSON.stringify(pairing));
      set({ loaded: true, pairing });
    },
    /** "Dissocier ce PC": the phone forgets its key. Nothing is kept. */
    async forget(): Promise<void> {
      await storage.remove(PAIRING_KEY);
      set({ loaded: true, pairing: null });
    },
  };
}

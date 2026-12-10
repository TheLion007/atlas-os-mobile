import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import type { ErrorKind } from "../i18n";
import { toBase64url } from "../protocol/bytes";
import { pairWithCode } from "../protocol/code-pairing";
import { pairWithPc, parsePairingLink } from "../protocol/pairing";
import { removeCopy } from "../sync/cache";
import { savePairing } from "./store";

/** The phone's name, as the PC will show it in Settings › Phone. */
function phoneName(): string {
  const k = Platform.constants as { Brand?: string; Model?: string };
  const name = [k.Brand, k.Model].filter(Boolean).join(" ").trim();
  return name ? name.charAt(0).toUpperCase() + name.slice(1) : "Android";
}

export type PairResult = { ok: true; pc: string } | { ok: false; error: ErrorKind };

/** Pairs from the text of a QR code (or a pasted link) and keeps the pairing on success. */
export async function pairFromLink(text: string): Promise<PairResult> {
  const parsed = parsePairingLink(text);
  if (!parsed.ok) return { ok: false, error: parsed.problem === "not_atlas" ? "not_atlas" : parsed.problem };
  const result = await pairWithPc(parsed.offer, {
    name: phoneName(),
    nonce: toBase64url(Crypto.getRandomBytes(16)),
    now: Date.now,
    fetch: (url, init) => fetch(url, init),
  });
  if (!result.ok) return { ok: false, error: result.error };
  try {
    await removeCopy(); // a plan from an earlier pairing does not belong to this one
    await savePairing(result.pairing);
  } catch {
    return { ok: false, error: "storage" };
  }
  return { ok: true, pc: result.pairing.pcName };
}

/** Pairs from the PC's address and the 8-character backup code (CPace; the code is never sent). */
export async function pairFromCode(address: string, first: string, second: string): Promise<PairResult> {
  const result = await pairWithCode(
    { address, code: first + second },
    {
      name: phoneName(),
      randomBytes: (n) => Crypto.getRandomBytes(n),
      now: Date.now,
      fetch: (url, init) => fetch(url, init),
    },
  );
  if (!result.ok) return { ok: false, error: result.error };
  try {
    await removeCopy(); // a plan from an earlier pairing does not belong to this one
    await savePairing(result.pairing);
  } catch {
    return { ok: false, error: "storage" };
  }
  return { ok: true, pc: result.pairing.pcName };
}

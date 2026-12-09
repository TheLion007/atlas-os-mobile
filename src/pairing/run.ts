import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import type { ErrorKind } from "../i18n";
import { toBase64url } from "../protocol/bytes";
import { parseAddress, isCompleteCode } from "../protocol/manual";
import { pairWithPc, parsePairingLink } from "../protocol/pairing";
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
    await savePairing(result.pairing);
  } catch {
    return { ok: false, error: "storage" };
  }
  return { ok: true, pc: result.pairing.pcName };
}

/**
 * Pairs from the PC's address and the 8-character backup code.
 *
 * NOT CONNECTED YET: Atlas OS has no backup-code pairing (its QR code is the only way, see
 * CLAUDE.md "Open decisions"). The address and code are checked, then the PC is reported as
 * refusing, until that endpoint exists. No request is sent to a made-up URL.
 */
export async function pairFromCode(address: string, first: string, second: string): Promise<PairResult> {
  if (!parseAddress(address)) return { ok: false, error: "unreachable" };
  if (!isCompleteCode(first, second)) return { ok: false, error: "invalid" };
  return { ok: false, error: "refused" };
}

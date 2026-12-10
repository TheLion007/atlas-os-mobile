import { File, Paths } from "expo-file-system";
import { isBundle } from "../protocol/bundle.ts";
import type { Copy } from "./core.ts";

/**
 * The last plan received, in the app's private storage (never backed up: see app.json
 * `allowBackup`). It holds no locked project: the PC never sends one. Unpairing deletes it.
 */
const file = () => new File(Paths.document, "plan-v1.json");

export async function readCopy(): Promise<Copy | null> {
  try {
    const f = file();
    if (!f.exists) return null;
    const copy = JSON.parse(await f.text()) as Copy;
    return copy && typeof copy.syncedAt === "number" && isBundle(copy.bundle) ? copy : null;
  } catch {
    return null; // damaged: the next sync writes it again
  }
}

export async function writeCopy(copy: Copy): Promise<void> {
  const f = file();
  if (!f.exists) f.create();
  await f.write(JSON.stringify(copy));
}

export async function removeCopy(): Promise<void> {
  const f = file();
  if (f.exists) f.delete();
}

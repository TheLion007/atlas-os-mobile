/**
 * Manual pairing input: the PC's address and the 8-character backup code, as the design shows
 * them ("7K4M — 9QX2"). Pure, so it runs in the tests.
 *
 * The code avoids what is easily confused: no 0, O, 1, I or L. Letters are upper case.
 * NOTE: Atlas OS does not issue such a code yet (its QR code is the only way to pair). This only
 * checks what the person typed; see CLAUDE.md for the open decision.
 */

export const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const CODE_LENGTH = 8;
export const DEFAULT_PORT = 47613;

/** Upper-cases and drops spaces and dashes. Returns null if a character cannot be in a code. */
export function normalizeCode(input: string): string | null {
  const cleaned = input.toUpperCase().replace(/[\s-]/g, "");
  for (const ch of cleaned) if (!CODE_ALPHABET.includes(ch)) return null;
  return cleaned.slice(0, CODE_LENGTH);
}

/** Keeps what can be typed in one group: allowed characters only, at most 4. */
export function cleanGroup(input: string): string {
  let out = "";
  for (const ch of input.toUpperCase()) if (CODE_ALPHABET.includes(ch)) out += ch;
  return out.slice(0, 4);
}

export function isCompleteCode(first: string, second: string): boolean {
  return first.length === 4 && second.length === 4;
}

const IPV4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;

/** "192.168.0.138" or "192.168.0.138:47613" → host and port (47613 when left out). */
export function parseAddress(input: string): { host: string; port: number } | null {
  const text = input.trim();
  const i = text.lastIndexOf(":");
  const host = i < 0 ? text : text.slice(0, i);
  const portText = i < 0 ? "" : text.slice(i + 1);
  if (!IPV4.test(host)) return null;
  if (portText === "") return { host, port: DEFAULT_PORT };
  if (!/^\d{1,5}$/.test(portText)) return null;
  const port = Number(portText);
  return port >= 1 && port <= 65535 ? { host, port } : null;
}

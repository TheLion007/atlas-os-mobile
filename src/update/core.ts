/**
 * Which release is an update, from the answer of GitHub's releases API. Pure. Like Atlas OS on the
 * PC: published releases only (no draft, no pre-release), never an older version.
 */
export const REPO = "TheLion007/atlas-os-mobile";
export const RELEASES_URL = `https://api.github.com/repos/${REPO}/releases?per_page=20`;
export const FIRST_CHECK_DELAY_MS = 15_000;
export const CHECK_EVERY_MS = 4 * 3_600_000;

export interface Update {
  version: string;
  url: string;
}

const parse = (v: string): number[] | null => /^(\d+)\.(\d+)\.(\d+)$/.exec(v)?.slice(1).map(Number) ?? null;

export function isNewer(candidate: string, current: string): boolean {
  const a = parse(candidate);
  const b = parse(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i]! > b[i]!;
  return false;
}

export function pickUpdate(releases: unknown, current: string): Update | null {
  if (!Array.isArray(releases)) return null;
  let best: Update | null = null;
  for (const r of releases as Record<string, unknown>[]) {
    if (!r || r.draft !== false || r.prerelease !== false || typeof r.tag_name !== "string") continue;
    const tag = r.tag_name;
    const version = tag.replace(/^v/, "");
    if (tag !== `v${version}` || !isNewer(version, best?.version ?? current)) continue;
    const assets = Array.isArray(r.assets) ? (r.assets as Record<string, unknown>[]) : [];
    // Only the file of this release, from this repository, over HTTPS.
    const url = `https://github.com/${REPO}/releases/download/${tag}/atlas-os-${tag}.apk`;
    if (assets.some((a) => a?.browser_download_url === url)) best = { version, url };
  }
  return best;
}

export type Fetch = (url: string, init: { headers: Record<string, string> }) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

export async function findUpdate(fetch: Fetch, current: string): Promise<Update | null> {
  const res = await fetch(RELEASES_URL, { headers: { accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error("releases");
  return pickUpdate(await res.json(), current);
}

#!/usr/bin/env node
// A stand-in for Atlas OS on the PC, to develop and test the phone app without it.
// It speaks the same protocol as Atlas OS (spec/README.md): pairing by QR code, signed bundle
// requests, sealed answers. It is written from the specifications, and its tests check it against
// the test vectors published by Atlas OS (spec/vectors-v1.json).
//
//   npm run fake-pc              loopback only (127.0.0.1), for tests and the Android emulator
//   npm run fake-pc -- --lan     on the local network, for a real phone on the same Wi-Fi
//                                (Windows asks once to allow Node on private networks)
//
// It prints a pairing link and its QR code in the terminal; scan it with the app.
import crypto from "node:crypto";
import http from "node:http";
import os from "node:os";
import {
  CI,
  confirmation,
  deviceKeyFrom,
  generator,
  publicShare,
  same as sameBytes,
  sessionKey,
  sharedPoint,
} from "../src/protocol/cpace.ts";

export const PORT = 47613;
const TTL_MS = 5 * 60 * 1000;
const MAX_SKEW_MS = 5 * 60 * 1000;

const b64 = (b) => Buffer.from(b).toString("base64url");
const sub = (key, use) =>
  Buffer.from(crypto.hkdfSync("sha256", key, Buffer.alloc(0), `atlas-phone/1 ${use}`, 32));
const hmac = (k, text) => crypto.createHmac("sha256", k).update(text, "utf8").digest();
const same = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Canonical JSON (PHONE-BUNDLE.md): sorted keys, no spaces, absent keys left out. */
export function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v)
      .filter((k) => v[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`)
      .join(",")}}`;
  return JSON.stringify(v ?? null);
}

export function revisionOf(key, bundle) {
  return b64(hmac(sub(key, "rev"), canonical({ ...bundle, generatedAt: undefined })).subarray(0, 16));
}

export function seal(bundle, device, key, nonce = crypto.randomBytes(12)) {
  const rev = revisionOf(key, bundle);
  const c = crypto.createCipheriv("chacha20-poly1305", sub(key, "enc"), nonce, { authTagLength: 16 });
  c.setAAD(Buffer.from(`atlas-phone-envelope/1|${device}|${rev}`, "utf8"), { plaintextLength: 0 });
  const body = Buffer.concat([c.update(JSON.stringify(bundle), "utf8"), c.final()]);
  return {
    format: "atlas-phone-envelope/1",
    alg: "chacha20-poly1305",
    device,
    rev,
    nonce: b64(nonce),
    ciphertext: b64(Buffer.concat([body, c.getAuthTag()])),
  };
}

const pad = (n) => String(n).padStart(2, "0");
const dayOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** A small, believable plan starting today: two projects, a few blocks, one deadline. */
export function sampleBundle(now = new Date()) {
  const days = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const work = d.getDay() !== 0 && d.getDay() !== 6;
    const blocks =
      work && i < 5
        ? [
            { taskId: `t-${i}-a`, title: i === 0 ? "Photos produits" : `Fiches produits (${i})`, projectId: "p-shop", start: "09:00", minutes: 90, part: 1, due: null, reason: "priority", late: false },
            { taskId: `t-${i}-b`, title: "Devis peintre", projectId: "p-home", start: "10:30", minutes: 30, part: 1, due: null, reason: "priority", late: false },
          ]
        : [];
    days.push({ day: dayOf(d), capacity: work ? 240 : 0, minutes: blocks.reduce((n, b) => n + b.minutes, 0), blocks });
  }
  return {
    format: "atlas-phone-bundle/1",
    generatedAt: now.toISOString(),
    today: days[0].day,
    from: days[0].day,
    to: days.at(-1).day,
    settings: { dailyMinutes: 240, dayStart: "09:00", workDays: [0, 1, 2, 3, 4] },
    projects: [
      { id: "p-home", title: "Rénovation maison", color: "#E8590C" },
      { id: "p-shop", title: "Lancement boutique", color: "#5B6CF0" },
    ],
    days,
    items: [{ id: "m-1", kind: "due", title: "Mise en ligne", day: days[4].day, time: null, projectId: "p-shop" }],
  };
}

function lanAddresses() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === "IPv4" && !i.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address))
    .map((i) => i.address);
}

/** A fake PC. `bundle()` returns what to serve; `offer()` shows a new pairing code. */
export function createFakePc({ name = "PC de démo", hosts, bundle = () => sampleBundle() } = {}) {
  const pc = { id: crypto.randomUUID(), name };
  const phones = new Map(); // device -> { key, name, status, expires }
  const seen = new Set();
  let port = PORT;

  let code = null; // the backup code on screen, if any
  const exchanges = new Map(); // sid -> { isk }
  const received = []; // work sessions handed over by phones

  /** Shows a backup code (8 characters), as Atlas OS does next to the QR code. */
  function offerCode(typed) {
    code = typed;
  }

  /** The two requests of pairing by hand (CPace). No limit on tries: this PC is for tests. */
  async function pairByCode(res, step, b) {
    if (!code) return send(res, 404, { error: { code: "unknown_code" } });
    const sid = Buffer.from(String(b.sid), "base64url");
    const ya = Buffer.from(String(b.ya), "base64url");
    if (step === "start") {
      const secret = crypto.randomBytes(64);
      const yb = publicShare(generator(new TextEncoder().encode(code), CI, sid), secret);
      const empty = new Uint8Array(0);
      exchanges.set(b.sid, sessionKey(sharedPoint(secret, ya), sid, ya, empty, yb, empty));
      return send(res, 200, { yb: b64(yb) });
    }
    const isk = exchanges.get(b.sid);
    if (!isk || !sameBytes(Buffer.from(String(b.confirm), "base64url"), confirmation(isk, "phone", sid)))
      return send(res, 403, { error: { code: "bad_proof" } });
    const device = b64(crypto.randomBytes(18));
    phones.set(device, { key: Buffer.from(deviceKeyFrom(isk)), status: "paired", name: String(b.name) });
    code = null;
    return send(res, 201, { pc, device, confirm: b64(confirmation(isk, "pc", sid)) });
  }

  function offer(now = Date.now()) {
    for (const [d, p] of phones) if (p.status === "pending") phones.delete(d);
    const device = b64(crypto.randomBytes(18));
    const key = crypto.randomBytes(32);
    const expires = now + TTL_MS;
    phones.set(device, { key, status: "pending", expires });
    const q = new URLSearchParams({
      v: "1",
      pc: pc.id,
      name: pc.name,
      hosts: (hosts ?? ["127.0.0.1"]).join(","),
      port: String(port),
      device,
      key: b64(key),
      exp: String(Math.floor(expires / 1000)),
    });
    return `atlas-os://pair?${q}`;
  }

  const send = (res, status, body, headers = {}) => {
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", ...headers });
    res.end(body === undefined ? "" : JSON.stringify(body));
  };

  // Like Atlas OS: anything not from a paired phone gets this same answer.
  const notFound = (res) => send(res, 404, { error: { code: "not_found" } });

  /** A paired phone's signed request ("get" or "hello"); returns an error code or null. */
  function check(h, what) {
    const device = String(h["x-atlas-device"] ?? "");
    const p = phones.get(device);
    if (!p || p.status !== "paired") return "not_found";
    const time = String(h["x-atlas-time"] ?? "");
    const nonce = String(h["x-atlas-nonce"] ?? "");
    const sig = b64(hmac(sub(p.key, "auth"), `atlas-${what}/1|${device}|${time}|${nonce}`));
    if (!same(sig, h["x-atlas-sig"])) return "not_found";
    if (Math.abs(Date.now() - Number(time)) > MAX_SKEW_MS) return "stale_request";
    if (seen.has(`${device}|${nonce}`)) return "replayed";
    seen.add(`${device}|${nonce}`);
    return null;
  }

  /** Like Atlas OS: a signed request whose body is sealed with the key of this direction. */
  async function takeSessions(req, res) {
    const bad = check(req.headers, "sessions");
    if (bad === "not_found") return notFound(res);
    if (bad) return send(res, 401, { error: { code: bad } });
    const device = req.headers["x-atlas-device"];
    const nonce = req.headers["x-atlas-nonce"];
    const up = sub(phones.get(device).key, "up");
    let text = "";
    for await (const c of req) text += c;
    let sessions;
    try {
      const body = JSON.parse(text);
      const sealed = Buffer.from(body.ciphertext, "base64url");
      const d = crypto.createDecipheriv("chacha20-poly1305", up, Buffer.from(body.nonce, "base64url"), { authTagLength: 16 });
      d.setAAD(Buffer.from(`atlas-phone-sessions/1|${device}|${req.headers["x-atlas-time"]}|${nonce}`), { plaintextLength: sealed.length - 16 });
      d.setAuthTag(sealed.subarray(-16));
      ({ sessions } = JSON.parse(Buffer.concat([d.update(sealed.subarray(0, -16)), d.final()]).toString("utf8")));
    } catch {
      return send(res, 400, { error: { code: "validation" } });
    }
    for (const s of sessions) if (!received.some((r) => r.id === s.id)) received.push(s);
    const ids = sessions.map((s) => s.id);
    return send(res, 200, { ids, proof: b64(hmac(up, `atlas-ack/1|${nonce}|${ids.join(",")}`)) });
  }

  async function handle(req, res) {
    const url = new URL(req.url, "http://fake");
    if (req.method === "POST" && url.pathname === "/phone/v1/sessions") return takeSessions(req, res);
    if (req.method === "GET" && url.pathname === "/phone/v1/hello") {
      const bad = check(req.headers, "hello");
      if (bad === "not_found") return notFound(res);
      if (bad) return send(res, 401, { error: { code: bad } });
      return send(res, 200, { format: "atlas-phone-server/1", pc: { id: pc.id } });
    }
    const step = /^\/phone\/v1\/pair-code\/(start|finish)$/.exec(url.pathname)?.[1];
    if (req.method === "POST" && step) {
      let text = "";
      for await (const c of req) text += c;
      try {
        return await pairByCode(res, step, JSON.parse(text));
      } catch {
        return send(res, 400, { error: { code: "validation" } });
      }
    }
    if (req.method === "POST" && url.pathname === "/phone/v1/pair") {
      const showing = [...phones.values()].some((p) => p.status === "pending" && p.expires > Date.now());
      if (!showing) return notFound(res);
      let text = "";
      for await (const c of req) text += c;
      let b;
      try {
        b = JSON.parse(text);
      } catch {
        return send(res, 400, { error: { code: "validation" } });
      }
      const p = phones.get(b.device);
      if (!p || p.status !== "pending") return send(res, 404, { error: { code: "unknown_code" } });
      if (p.expires < Date.now()) return send(res, 410, { error: { code: "expired_code" } });
      const proof = b64(hmac(sub(p.key, "auth"), `atlas-pair/1|${b.device}|${b.nonce}`));
      if (!same(proof, b.proof)) return send(res, 403, { error: { code: "bad_proof" } });
      Object.assign(p, { status: "paired", name: String(b.name).slice(0, 60), pairedAt: new Date().toISOString() });
      return send(res, 201, { pc, phone: { id: b.device, name: p.name, pairedAt: p.pairedAt, lastSeenAt: p.pairedAt } });
    }
    if (req.method === "GET" && url.pathname === "/phone/v1/bundle") {
      const h = req.headers;
      const bad = check(h, "get");
      if (bad === "not_found") return notFound(res);
      if (bad) return send(res, 401, { error: { code: bad } });
      const device = String(h["x-atlas-device"]);
      const env = seal(bundle(), device, phones.get(device).key);
      if (h["x-atlas-rev"] === env.rev) return send(res, 304, undefined, { etag: env.rev });
      return send(res, 200, env, { etag: env.rev });
    }
    return notFound(res);
  }

  const server = http.createServer((req, res) => void handle(req, res));
  return {
    pc,
    phones,
    received,
    offer,
    offerCode,
    listen(p = PORT, host = "127.0.0.1") {
      return new Promise((resolve) =>
        server.listen(p, host, () => {
          port = server.address().port;
          resolve(port);
        }),
      );
    },
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}

// Run from the command line.
if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/").replace(/^(?!\/)/, "/")}`) {
  const lan = process.argv.includes("--lan");
  const hosts = lan ? lanAddresses() : ["127.0.0.1"];
  const fake = createFakePc({ hosts });
  await fake.listen(PORT, lan ? "0.0.0.0" : "127.0.0.1");
  const link = fake.offer();
  const QRCode = (await import("qrcode")).default;
  console.log(await QRCode.toString(link, { type: "terminal", small: true }));
  console.log(`Fake PC "${fake.pc.name}" on ${hosts.join(", ")}:${PORT}. Pairing link (5 minutes):\n${link}`);
}

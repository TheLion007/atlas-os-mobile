#!/usr/bin/env node
// Draws the app's icons from Atlas OS's own icon (src/app/icon.svg in the desktop app: a ring, a bar
// and an arc, #e7e5e0 on #08090b), so the phone and the PC show the same mark.
//   npm i --no-save sharp && node tools/make-icons.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";

const sharp = createRequire(import.meta.url)("sharp");
const BG = "#08090b";
const INK = "#e7e5e0";
// The mark, in the 32×32 grid of icon.svg (without its rounded square).
const mark = (stroke, width = 2) => `<g fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round">
  <circle cx="16" cy="16" r="9"/><path d="M7 19h18"/><path d="M11 23.4c1.4-1.2 3-1.8 5-1.8s3.6.6 5 1.8"/></g>`;
/** The mark centred and scaled by `s` around (16,16), on a 32×32 canvas. */
const scaled = (stroke, s, width) => `<g transform="translate(16 16) scale(${s}) translate(-16 -16)">${mark(stroke, width)}</g>`;
const svg = (body, bg) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32">${bg ? `<rect width="32" height="32" fill="${bg}"/>` : ""}${body}</svg>`;

const out = async (file, size, markup) => {
  const png = await sharp(Buffer.from(markup), { density: 72 * (size / 32) }).resize(size, size).png().toBuffer();
  await writeFile(`assets/${file}`, png);
  console.log(file, size);
};

await mkdir("assets", { recursive: true });
// iOS-style / store icon: full bleed.
await out("icon.png", 1024, svg(scaled(INK, 1.1), BG));
// Android adaptive icon: the system masks 66 % of the canvas, so the mark stays well inside it.
await out("android-icon-background.png", 1024, svg("", BG));
await out("android-icon-foreground.png", 1024, svg(scaled(INK, 0.92)));
// Themed icon: one flat colour on transparent, Android tints it.
await out("android-icon-monochrome.png", 1024, svg(scaled("#ffffff", 0.92)));
// Splash: the mark on the app's dark background (colour set in app.json).
await out("splash-icon.png", 1024, svg(scaled(INK, 1.0)));
// Notification small icon: white on transparent (Android uses only the shape), thicker stroke.
await out("notification-icon.png", 96, svg(scaled("#ffffff", 1.15, 2.6)));
await out("favicon.png", 48, svg(scaled(INK, 1.1), BG));

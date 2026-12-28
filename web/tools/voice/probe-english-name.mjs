// Checks, in a real browser against a production build, that the English
// voice model speaks a line with a name in it and that the result is audio.
//   node tools/voice/probe-english-name.mjs ["Well done, Po!"]
//   node tools/voice/probe-english-name.mjs --electron <exe> ["Well done, Po!"]   (the packaged app)
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, _electron as electron } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const web = join(here, "../..");
const args = process.argv.slice(2);
const exe = args.includes("--electron") ? args.splice(args.indexOf("--electron"), 2)[1] : null;
const text = args[0] ?? "Well done, Po!";
const port = 4192;
const log = [];
const outside = [];
let server = null;
let page;
let shut;
let inside;
if (exe) {
  const app = await electron.launch({ executablePath: exe, args: [`--user-data-dir=${mkdtempSync(join(tmpdir(), "covua-voice-"))}`] });
  page = await app.firstWindow();
  shut = () => app.close();
  inside = "app://covua/";
} else {
  const up = async () => { try { return (await fetch(`http://localhost:${port}/`)).ok; } catch { return false; } };
  if (!(await up())) {
    server = spawn("bunx", ["vite", "preview", "--port", String(port), "--strictPort"], { cwd: web, stdio: "ignore" });
    for (let i = 0; i < 40 && !(await up()); i += 1) await new Promise((r) => setTimeout(r, 250));
  }
  const cached = `${homedir()}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
  const browser = await chromium.launch({ executablePath: existsSync(cached) ? cached : undefined });
  page = await browser.newPage();
  shut = () => browser.close();
  inside = `http://localhost:${port}/`;
}
page.on("console", (message) => log.push(`${message.type()}: ${message.text().slice(0, 300)}`));
page.on("pageerror", (error) => log.push(`pageerror: ${String(error).slice(0, 300)}`));
// Requests made by the page and by its workers: none may leave the app.
page.context().on("request", (request) => { const url = request.url(); if (!url.startsWith(inside) && !/^(data|blob|devtools|chrome-extension):/.test(url)) outside.push(url); });
if (!exe) await page.goto(`${inside}?probe=1&quality=low`);
await page.waitForFunction(() => Boolean(window.__covuaNameVoice), null, { timeout: 60000 });
const started = Date.now();
const result = await page.evaluate(async (line) => {
  const bytes = await window.__covuaNameVoice.ensure("en", line);
  if (!bytes) return null;
  const again = await window.__covuaNameVoice.clip("en", line);
  const ctx = new AudioContext();
  const audio = await ctx.decodeAudioData(bytes.slice(0));
  const data = audio.getChannelData(0);
  let sum = 0;
  for (const sample of data) sum += sample * sample;
  return { bytes: bytes.byteLength, seconds: audio.duration, rms: Math.sqrt(sum / data.length), stored: Boolean(again), wav: Array.from(new Uint8Array(bytes)) };
}, text);
const took = ((Date.now() - started) / 1000).toFixed(1);
if (result) {
  mkdirSync(join(web, "reports/voice"), { recursive: true });
  writeFileSync(join(web, "reports/voice/probe-en.wav"), Buffer.from(result.wav));
  console.log(`spoken "${text}": ${result.seconds.toFixed(2)}s of audio, rms ${result.rms.toFixed(3)}, ${result.bytes} bytes, stored=${result.stored}, took ${took}s`);
} else {
  console.log(`NOT SPOKEN after ${took}s`);
  console.log(log.slice(-15).join("\n"));
}
console.log(`requests outside the app: ${outside.length}${outside.length ? " :: " + outside.slice(0, 5).join(", ") : ""}`);
await shut();
server?.kill();
process.exit(result && result.seconds > 0.4 && result.stored && outside.length === 0 ? 0 : 1);

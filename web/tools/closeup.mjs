// Close-up of the chess set for judging the piece models.  node tools/closeup.mjs <out.png> [x y z tx ty tz]
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
const [out, ...cam] = process.argv.slice(2);
const [x = 1.2, y = 1.5, z = 6.3, tx = 0.3, ty = 0.45, tz = 3.6] = cam.map(Number);
const port = 4183;
const up = async () => { try { return (await fetch(`http://localhost:${port}/`)).ok; } catch { return false; } };
let server = null;
if (!(await up())) {
  server = spawn("bunx", ["vite", "preview", "--outDir", "dist-lead", "--port", String(port), "--strictPort"], { stdio: "ignore" });
  for (let i = 0; i < 40 && !(await up()); i += 1) await new Promise((r) => setTimeout(r, 250));
}
const cached = `${homedir()}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const browser = await chromium.launch({ executablePath: existsSync(cached) ? cached : undefined, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
await page.goto(`http://localhost:${port}/?review=1&probe=1&quality=ultra`, { waitUntil: "load" });
await page.waitForFunction(() => window.__kg?.__engine?.pieces?.size > 0, null, { timeout: 60000 });
await page.waitForTimeout(2500);
await page.evaluate(([x, y, z, tx, ty, tz]) => {
  const e = window.__kg.__engine;
  e.controls.minDistance = 0.5;
  e.camera.position.set(x, y, z);
  e.controls.target.set(tx, ty, tz);
}, [x, y, z, tx, ty, tz]);
await page.waitForTimeout(1200);
await page.screenshot({ path: out });
await browser.close();
server?.kill();

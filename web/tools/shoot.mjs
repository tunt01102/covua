// Visual harness: serves dist/ on a local port, opens a URL in headless Chromium
// and saves a burst of screenshots. Usage:
//   node tools/shoot.mjs <outPrefix> "<query string>" <firstMs> <everyMs> <count> [width height]
// Optional environment:
//   SHOOT_LANG=vi|en    preselect the UI language (written to localStorage before load)
//   SHOOT_STEPS='[...]' JSON list of steps run after load and before the first shot:
//                       {"waitFor":"css"} {"click":"css"} {"wait":ms} {"eval":"js"} {"key":"Escape"}
//                       ("optional":true on a step ignores a selector that never shows up)
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";

const [prefix, query = "", first = "8000", every = "700", count = "1", w = "1440", h = "900"] = process.argv.slice(2);
const port = 4179;
const up = async () => { try { return (await fetch(`http://localhost:${port}/`)).ok; } catch { return false; } };
let server = null;
if (!(await up())) {
  server = spawn("bunx", ["vite", "preview", "--port", String(port), "--strictPort"], { stdio: "ignore" });
  for (let i = 0; i < 40 && !(await up()); i += 1) await new Promise((r) => setTimeout(r, 250));
}
const cached = `${homedir()}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const browser = await chromium.launch({
  executablePath: existsSync(cached) ? cached : undefined,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 2 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`[${m.type()}] ${m.text().slice(0, 300)}`); });
const lang = process.env.SHOOT_LANG;
if (lang) await page.addInitScript((value) => { try { localStorage.setItem("covua.lang", value); } catch {} }, lang);
await page.goto(`http://localhost:${port}/?${query}`, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
for (const step of JSON.parse(process.env.SHOOT_STEPS ?? "[]")) {
  try {
    if (step.waitFor) await page.waitForSelector(step.waitFor, { timeout: step.timeout ?? 60000 });
    if (step.click) await page.click(step.click, { timeout: step.timeout ?? 60000 });
    if (step.key) await page.keyboard.press(step.key);
    if (step.eval) console.log("EVAL", JSON.stringify(await page.evaluate(step.eval)));
    if (step.wait) await page.waitForTimeout(step.wait);
  } catch (error) {
    if (!step.optional) throw error;
  }
}
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(Number(first));
for (let i = 0; i < Number(count); i += 1) {
  await page.screenshot({ path: `${prefix}-${String(i).padStart(2, "0")}.png` });
  if (i < Number(count) - 1) await page.waitForTimeout(Number(every));
}
const probe = await page.evaluate(() => {
  const kg = window.__kg;
  return kg?.combat ? kg.combat() : null;
});
console.log("PROBE", JSON.stringify(probe));
console.log("ERRORS", JSON.stringify(errors.slice(0, 12), null, 1));
await browser.close();
server?.kill();

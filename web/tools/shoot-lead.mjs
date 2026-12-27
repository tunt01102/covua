// Lead's visual harness: own build dir + port so it never races other builds.
//   node tools/shoot-lead.mjs <outPrefix> "<query>" <from><to> <firstMs> <everyMs> <count> [w h]
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
const [prefix, query = "", move = "", first = "1500", every = "600", count = "1", w = "1280", h = "800"] = process.argv.slice(2);
const port = 4183;
const up = async () => { try { return (await fetch(`http://localhost:${port}/`)).ok; } catch { return false; } };
let server = null;
if (!(await up())) {
  server = spawn("bunx", ["vite", "preview", "--outDir", "dist-lead", "--port", String(port), "--strictPort"], { stdio: "ignore" });
  for (let i = 0; i < 40 && !(await up()); i += 1) await new Promise((r) => setTimeout(r, 250));
}
const cached = `${homedir()}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const browser = await chromium.launch({ executablePath: existsSync(cached) ? cached : undefined, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(`[${m.type()}] ${m.text().slice(0, 300)}`); });
await page.goto(`http://localhost:${port}/?${query}`, { waitUntil: "load" });
await page.waitForFunction(() => window.__kg?.__engine?.pieces?.size > 0, null, { timeout: 60000 });
await page.waitForTimeout(1800);
if (move) {
  const ok = await page.evaluate(([f, t]) => { void window.__kg.__engine.controller.tryMove(f, t); return true; }, [move.slice(0, 2), move.slice(2, 4)]);
  console.log("MOVE", move, ok);
}
await page.waitForTimeout(Number(first));
for (let i = 0; i < Number(count); i += 1) {
  await page.screenshot({ path: `${prefix}-${String(i).padStart(2, "0")}.png` });
  if (i < Number(count) - 1) await page.waitForTimeout(Number(every));
}
await page.waitForFunction(() => window.__kg.combat().combatPhase === "done", null, { timeout: 40000 }).catch(() => {});
console.log("PROBE", JSON.stringify(await page.evaluate(() => window.__kg.combat())));
console.log("ERRORS", JSON.stringify(errors.slice(0, 10)));
await browser.close();
server?.kill();

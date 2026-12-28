// Which square a press lands on, seen from the player's default view, where a
// figure stands in front of the squares behind it.
//   node tools/pick-check.mjs      (Chromium against the production build in dist/)
// Checks, through the engine's own picker and with real mouse clicks:
//   - with the b1 knight in hand, a3 / c3 / d2 answer over (nearly) their whole
//     area, although the a2 and c2 pawns stand in front of them;
//   - pressing the body of the piece in hand still puts it down, even where a
//     square it may go to lies behind that body on screen;
//   - a figure that can be captured still answers to a press on its body.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed += 1; console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${detail ? " :: " + detail : ""}`); };

const port = 4194;
const up = async () => { try { return (await fetch(`http://localhost:${port}/`)).ok; } catch { return false; } };
let server = null;
if (!(await up())) {
  server = spawn("bunx", ["vite", "preview", "--port", String(port), "--strictPort"], { cwd: join(here, ".."), stdio: "ignore" });
  for (let i = 0; i < 40 && !(await up()); i += 1) await new Promise((r) => setTimeout(r, 250));
}
const cached = `${homedir()}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const browser = await chromium.launch({ executablePath: existsSync(cached) ? cached : undefined, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));

await page.goto(`http://localhost:${port}/?probe=1&quality=medium`);
await page.waitForFunction(() => window.__kg?.__engine?.pieces?.size > 0, null, { timeout: 90000 });
for (let i = 0; i < 20 && !(await page.locator('[data-testid="main-menu"]').isVisible().catch(() => false)); i += 1) {
  await page.mouse.click(700, 450);
  await page.waitForTimeout(700);
}
await page.locator(".mc-chip", { hasText: /hai người/i }).first().click();
await page.locator('[data-testid="menu-start"]').click();
await page.waitForFunction(() => window.__kg.__engine.controller.getSnapshot().status === "playing");
await page.evaluate(() => window.__kg.__engine.setRotateBoard(false));

const stage = async (fen) => {
  await page.evaluate((f) => window.__kg.__engine.controller.start({ mode: "hotseat", difficulty: "medium", playerColor: "w", clockMinutes: null, fen: f }), fen);
  await page.waitForFunction((n) => { const e = window.__kg.__engine; return e.pieces.size === n && !e.controller.getSnapshot().busy; }, fen.split(" ")[0].replace(/[^a-zA-Z]/g, "").length, { timeout: 20000 });
  await page.waitForTimeout(2200);
};
/** Screen position of a point on the board, in tiles from the centre and height above the squares. */
const screen = (x, y, z) => page.evaluate(([px, py, pz]) => {
  const e = window.__kg.__engine;
  const p = new e.camera.position.constructor(px, py, pz).project(e.camera);
  const r = e.canvas.getBoundingClientRect();
  return { x: r.left + ((p.x + 1) / 2) * r.width, y: r.top + ((1 - p.y) / 2) * r.height };
}, [x, y, z]);
const centre = (square, height = 0) => screen("abcdefgh".indexOf(square[0]) - 3.5, height, 3.5 - (Number(square[1]) - 1));
/** What the engine's picker answers at a screen point, moving the real mouse there first. */
const under = async (point) => {
  await page.mouse.move(point.x, point.y);
  return page.evaluate(([x, y]) => {
    const e = window.__kg.__engine; const r = e.canvas.getBoundingClientRect();
    e.pointer.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    e.raycaster.setFromCamera(e.pointer, e.camera);
    return e.pickTarget().square;
  }, [point.x, point.y]);
};
/** Share (0-100) of a 7x7 grid over the middle 80% of a square that answers as that square. */
const coverage = async (square) => {
  const file = "abcdefgh".indexOf(square[0]) - 3.5; const rank = 3.5 - (Number(square[1]) - 1);
  let hit = 0;
  for (let i = 0; i < 7; i += 1) for (let j = 0; j < 7; j += 1) {
    if ((await under(await screen(file + (i / 6 - 0.5) * 0.8, 0, rank + (j / 6 - 0.5) * 0.8))) === square) hit += 1;
  }
  return Math.round((hit / 49) * 100);
};
const click = async (point) => { await page.mouse.move(point.x, point.y); await page.mouse.click(point.x, point.y); await page.waitForTimeout(500); };
const selected = () => page.evaluate(() => window.__kg.selection().selected);
const fen = () => page.evaluate(() => window.__kg.__engine.controller.chess.fen());

// ---- the knight lesson's position: pawns on a2 b2 c2 in front of where the knight lands.
await stage("4k3/p7/8/8/8/8/PPP5/1N2K3 w - - 0 1");
const idle = { a3: await coverage("a3"), c3: await coverage("c3") };
await click(await centre("b1", 0.3));
check("a press on the knight picks it up", (await selected()) === "b1", `selected=${await selected()}`);
const held = { a3: await coverage("a3"), c3: await coverage("c3"), d2: await coverage("d2") };
check("with the knight in hand, a3, c3 and d2 answer over nearly their whole area", held.a3 >= 90 && held.c3 >= 90 && held.d2 >= 90, `in hand ${JSON.stringify(held)}; with nothing in hand the pawns in front leave ${JSON.stringify(idle)}`);
await click(await centre("c3"));
await page.waitForTimeout(2000);
check("a click in the middle of c3 jumps the knight there, over the c2 pawn", (await fen()).startsWith("4k3/p7/8/8/8/2N5/PPP5/4K3 b"), await fen());

// ---- a rook in hand, with the square it may go to lying behind its own body on screen.
await stage("4k3/8/8/8/8/8/8/R3K3 w - - 0 1");
await click(await centre("a1", 0.3));
check("a press on the rook picks it up", (await selected()) === "a1", `selected=${await selected()}`);
const heights = [0.15, 0.3, 0.45, 0.6, 0.72];
const answers = [];
for (const h of heights) answers.push(await under(await centre("a1", h)));
check("every part of the rook's own body still answers as the rook, not as a2 behind it", answers.every((square) => square === "a1"), `${heights.map((h, i) => `${h}:${answers[i]}`).join(" ")}`);
await click(await centre("a1", 0.6));
check("pressing the body of the piece in hand puts it down, it does not move", (await selected()) === null && (await fen()).startsWith("4k3/8/8/8/8/8/8/R3K3 w"), `selected=${await selected()} fen=${await fen()}`);

// ---- a piece that can be captured: pressing its body captures it, not the square behind it.
await stage("4k3/8/8/8/8/8/r7/R3K3 w - - 0 1");
await click(await centre("a1", 0.3));
check("the black rook's body answers as its own square while it can be captured", (await under(await centre("a2", 0.6))) === "a2", `${await under(await centre("a2", 0.6))}`);

check("no errors on the page", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
server?.kill();
console.log(failed === 0 ? "ALL PASS" : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);

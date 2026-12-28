// Packaged-app check for the parts the LAN gate does not cover: a capture duel
// plays to completion inside the real .app, the Stockfish engine starts over
// app://, and the UI is Vietnamese. Saves screenshots to evidence/.
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const require = createRequire(join(dirname(fileURLToPath(import.meta.url)), "../../web/package.json"));
const { _electron: electron } = require("playwright");

const here = dirname(fileURLToPath(import.meta.url));
const exe = process.argv[2] ?? join(here, "../dist/mac-universal/Co Vua Chien Binh.app/Contents/MacOS/Co Vua Chien Binh");
const evidence = join(here, "../evidence");
let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed += 1; console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${detail ? " :: " + detail : ""}`); };

const app = await electron.launch({ executablePath: exe });
const page = await app.firstWindow();
await page.waitForLoadState("load");
await page.waitForTimeout(6000);
await page.mouse.click(640, 400); // skip the intro
await page.waitForTimeout(2500);
await page.screenshot({ path: join(evidence, "10-menu-vi.png") });
const menuText = await page.evaluate(() => document.body.innerText);
check("menu is in Vietnamese by default", /ĐẤU VỚI MÁY|Đấu với máy/i.test(menuText) && /CHUYÊN GIA|Chuyên gia/i.test(menuText), menuText.replace(/\s+/g, " ").slice(0, 160));
check("all five computer levels are offered", ["mới bắt đầu", "dễ", "trung bình", "khó", "chuyên gia"].every((l) => menuText.toLowerCase().includes(l)));

const stockfish = await page.evaluate(() => new Promise((resolve) => {
  const worker = new Worker(new URL("engine/stockfish-19-lite-single.js", document.baseURI));
  const timer = setTimeout(() => resolve("timeout"), 15000);
  worker.onerror = (e) => { clearTimeout(timer); resolve("error: " + e.message); };
  worker.onmessage = (e) => {
    const line = String(e.data);
    if (line === "uciok") { worker.postMessage("position startpos"); worker.postMessage("go movetime 300"); }
    if (line.startsWith("bestmove")) { clearTimeout(timer); worker.terminate(); resolve(line); }
  };
  worker.postMessage("uci");
}));
check("Stockfish (Hard/Expert engine) starts and answers inside the app", /^bestmove [a-h][1-8][a-h][1-8]/.test(stockfish), stockfish);

const rafRate = () => page.evaluate(() => new Promise((resolve) => {
  let frames = 0; let worst = 0; let last = performance.now(); const start = last;
  const tick = (now) => { frames += 1; worst = Math.max(worst, now - last); last = now;
    if (now - start < 1500) requestAnimationFrame(tick); else resolve({ fps: Math.round(frames / ((now - start) / 1000)), worstFrameMs: Math.round(worst) }); };
  requestAnimationFrame(tick);
}));
console.log("[info] real frame rate at the menu:", JSON.stringify(await rafRate()));
const base = page.url().split("?")[0];

// --- Expert through the game's own path: menu -> Chuyên gia -> play a move -> engine replies.
const warnings = [];
page.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") warnings.push(m.text()); });
await page.goto(`${base}?probe=1`);
await page.waitForTimeout(6000);
await page.mouse.click(640, 400);
await page.waitForTimeout(2000);
await page.locator(".mc-chip", { hasText: /chuyên gia/i }).first().click();
await page.locator('[data-testid="menu-start"]').first().click();
await page.waitForFunction(() => window.__kg?.__engine?.controller?.getSnapshot?.().status === "playing", null, { timeout: 30000 });
await page.waitForTimeout(1500);
await page.evaluate(() => { void window.__kg.__engine.controller.tryMove("e2", "e4"); });
await page.waitForFunction(() => window.__kg.__engine.controller.chess.history().length >= 2, null, { timeout: 40000 }).catch(() => {});
const expert = await page.evaluate(() => { const c = window.__kg.__engine.controller; return { history: c.chess.history(), difficulty: c.options.difficulty, stockfishAvailable: c.ai.stockfish.available, stockfishWorker: c.ai.stockfish.worker !== null, builtinWorker: c.ai.worker !== null }; });
check("Expert, started from the menu, answers a move with Stockfish (not the fallback)", expert.difficulty === "expert" && expert.history.length >= 2 && expert.stockfishAvailable && expert.stockfishWorker && !expert.builtinWorker && !warnings.some((w) => /stockfish unavailable/i.test(w)), JSON.stringify(expert));

// --- A capture that also promotes, seen through to the end.
await page.goto(`${base}?review=1&probe=1&quality=high&scenario=promote`);
await page.waitForFunction(() => window.__kg?.combat && window.__kg.combat().lastBeatMs > 0, null, { timeout: 60000 });
await page.waitForTimeout(2500);
const promo = await page.evaluate(() => { const k = window.__kg.combat(); const e = window.__kg.__engine; const q = e.pieces.get("a8"); return { beatTimeouts: k.beatTimeouts, frameErrors: k.frameErrors, lastBeatMs: k.lastBeatMs, a8: q ? `${q.color}${q.kind}` : null, statue: q?.isStatue ?? null, fen: e.controller.chess.fen() }; });
check("pawn takes rook and promotes: duel completes and a queen chess piece stands on a8", promo.beatTimeouts === 0 && promo.frameErrors === 0 && promo.a8 === "wq" && promo.statue === true, JSON.stringify(promo));
await page.screenshot({ path: join(evidence, "13-after-promotion.png") });

await page.goto(`${base}?review=1&probe=1&quality=high&scenario=capture`);
await page.waitForFunction(() => window.__kg?.combat, null, { timeout: 60000 });
await page.waitForFunction(() => window.__kg.combat().ply >= 1, null, { timeout: 60000 });
const banners = [];
// One screenshot only: capturing the window stalls the renderer for a moment,
// and a burst of them stretches the very cutscene being timed.
const fpsSamples = [];
for (let i = 0; i < 6; i += 1) {
  if (i === 1 || i === 3) console.log("[info] real frame rate during the duel:", JSON.stringify(await rafRate()));
  else await page.waitForTimeout(1100);
  if (i === 2) await page.screenshot({ path: join(evidence, "11-duel.png") });
  banners.push(await page.evaluate(() => document.body.innerText.replace(/\s+/g, " ")));
  fpsSamples.push((banners[banners.length - 1].match(/(\d+) FPS/) ?? [])[1]);
}
console.log("[info] FPS readouts during the duel:", fpsSamples.join(", "), "| visible:", await page.evaluate(() => document.visibilityState));
check("the versus banner names both fighters during the duel", banners.some((t) => /HẬU TRẮNG/i.test(t) && /TỐT ĐEN/i.test(t)));
await page.waitForFunction(() => window.__kg.combat().lastBeatMs > 0, null, { timeout: 40000 });
await page.waitForTimeout(1500);
const combat = await page.evaluate(() => window.__kg.combat());
check("the capture duel ran to completion with no watchdog cut", combat.contactsResolved === 1 && combat.beatTimeouts === 0 && combat.animationTimeouts === 0 && combat.frameErrors === 0, JSON.stringify(combat));
check("the duel fits the cutscene budget", combat.lastBeatMs > 2500 && combat.lastBeatMs < 12000, `${combat.lastBeatMs} ms`);
const forms = await page.evaluate(() => [...window.__kg.__engine.pieces.values()].map((p) => p.isStatue));
check("every figure on the board is a chess piece again after the duel", forms.length > 0 && forms.every(Boolean), `${forms.length} pieces`);
await page.screenshot({ path: join(evidence, "12-after-duel.png") });
await app.close();
console.log(failed === 0 ? "ALL PASS" : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);

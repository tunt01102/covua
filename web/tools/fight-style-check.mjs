// The "warhost" fighting style on the real board: each of the five ranks it
// changes is sent to capture, and the duel is checked and photographed.
//   node tools/fight-style-check.mjs            (Chromium against the production build in dist/)
//   node tools/fight-style-check.mjs warriors   (the same captures in the original style: the body checks must then fail)
//   node tools/fight-style-check.mjs ui         (switching the style in Settings, both ways)
// Screenshots land in reports/fight/ for a human to look at - whether a horse
// built from boxes reads as a horse is not something an assertion can judge.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const style = process.argv[2] ?? "warhost";
/** Optional: only the cases whose id starts with this (e.g. "bishop"). */
const only = process.argv[3] ?? "";
/** FIGHT_ERA=rome stages another era; FIGHT_DENSE=1 photographs the fight five times a second. */
const era = process.env.FIGHT_ERA ?? "";
const dense = Boolean(process.env.FIGHT_DENSE);
const tag = `${style}${era ? "-" + era : ""}`;
const shots = join(here, "../reports/fight");
mkdirSync(shots, { recursive: true });
let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed += 1; console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${detail ? " :: " + detail : ""}`); };

const CASES = [
  { id: "rook-w", fen: "4k3/8/8/8/R2r4/8/8/4K3 w - - 0 1", from: "a4", to: "d4", body: "chariot" },
  { id: "knight-w", fen: "4k3/8/8/3n4/8/2N5/8/4K3 w - - 0 1", from: "c3", to: "d5", body: "horse" },
  { id: "bishop-w", fen: "4k3/p7/8/8/5b2/8/P7/2B1K3 w - - 0 1", from: "c1", to: "f4", body: "elephant" },
  { id: "queen-w", fen: "4k3/8/3q4/8/8/8/8/3QK3 w - - 0 1", from: "d1", to: "d6", body: null, gilded: false },
  { id: "king-w", fen: "4k3/8/8/8/8/8/4q3/4K3 w - - 0 1", from: "e1", to: "e2", body: null, gilded: true },
  { id: "rook-b", fen: "4k3/8/8/r2R4/8/8/8/4K3 b - - 0 1", from: "a5", to: "d5", body: "chariot" },
  { id: "knight-b", fen: "4k3/8/2n5/8/3N4/8/8/4K3 b - - 0 1", from: "c6", to: "d4", body: "horse" },
  { id: "bishop-b", fen: "2b1k3/p7/8/5B2/8/8/P7/4K3 b - - 0 1", from: "c8", to: "f5", body: "elephant" },
  { id: "king-b", fen: "4k3/4Q3/8/8/8/8/8/4K3 b - - 0 1", from: "e8", to: "e7", body: null, gilded: true },
];

const port = 4193;
const up = async () => { try { return (await fetch(`http://localhost:${port}/`)).ok; } catch { return false; } };
let server = null;
if (!(await up())) {
  server = spawn("bunx", ["vite", "preview", "--port", String(port), "--strictPort"], { cwd: join(here, ".."), stdio: "ignore" });
  for (let i = 0; i < 40 && !(await up()); i += 1) await new Promise((r) => setTimeout(r, 250));
}
const cached = `${homedir()}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const browser = await chromium.launch({ executablePath: existsSync(cached) ? cached : undefined, args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (error) => errors.push(String(error).slice(0, 200)));
page.on("console", (message) => { if (message.type() === "error") errors.push(message.text().slice(0, 200)); });

await page.goto(`http://localhost:${port}/?probe=1&quality=medium${style === "ui" ? "" : `&fight=${style}`}${era ? `&era=${era}` : ""}`);
await page.waitForFunction(() => window.__kg?.__engine?.pieces?.size > 0, null, { timeout: 90000 });
for (let i = 0; i < 20 && !(await page.locator('[data-testid="main-menu"]').isVisible().catch(() => false)); i += 1) {
  await page.mouse.click(700, 450);
  await page.waitForTimeout(700);
}
if (style === "ui") {
  // The player's own route: Settings -> Fighting style, with no page reload.
  const rook = () => page.evaluate(() => { const e = window.__kg.__engine; const view = [...e.pieces.values()].find((piece) => piece.kind === "r"); return { style: e.currentFightStyle, body: view?.beastBody ?? null, pieces: e.pieces.size }; });
  const first = await rook();
  check("the game starts in the original style", first.style === "warriors" && first.body === null, JSON.stringify(first));
  await page.locator('[data-testid="menu-settings"]').click();
  await page.locator('[data-testid="fight-warhost"]').click();
  await page.waitForFunction(() => window.__kg.__engine.currentFightStyle === "warhost", null, { timeout: 10000 }).catch(() => {});
  const chosen = await rook();
  check("choosing Warhost in Settings rebuilds the army: the rook now carries a chariot", chosen.style === "warhost" && chosen.body === "chariot" && chosen.pieces === first.pieces, JSON.stringify(chosen));
  check("the choice is shown as selected", (await page.locator('[data-testid="fight-warhost"]').getAttribute("data-active")) === "true");
  await page.screenshot({ path: join(shots, "settings-fight-style.png") });
  // Changing the era rebuilds the whole scene: the chosen style must come through it.
  await page.locator('[data-testid="settings-panel"] .mc-arena-card', { hasText: /La Mã|Rome/i }).first().click();
  const restaged = await page
    .waitForFunction(() => { const e = window.__kg?.__engine; return e && e.era === "rome" && e.pieces.size === 32; }, null, { timeout: 90000 })
    .then(() => true, () => false);
  const inRome = restaged ? await rook() : null;
  check("the style survives a change of era", restaged && inRome.style === "warhost" && inRome.body === "chariot", JSON.stringify(inRome));
  await page.locator('[data-testid="fight-warriors"]').click();
  await page.waitForFunction(() => window.__kg.__engine.currentFightStyle === "warriors", null, { timeout: 10000 }).catch(() => {});
  const back = await rook();
  check("choosing Warriors again brings the soldiers back", back.style === "warriors" && back.body === null && back.pieces === first.pieces, JSON.stringify(back));
  check("no errors on the page", errors.length === 0, errors.slice(0, 3).join(" | "));
  await browser.close();
  server?.kill();
  console.log(failed === 0 ? "ALL PASS" : `${failed} FAILED`);
  process.exit(failed === 0 ? 0 : 1);
}
check(`the engine is running the "${style}" style`, (await page.evaluate(() => window.__kg.__engine.currentFightStyle)) === style);
// A two-player game on the real board; each case then restarts it from its own position.
await page.locator(".mc-chip", { hasText: /hai người/i }).first().click();
await page.locator('[data-testid="menu-start"]').click();
await page.waitForFunction(() => window.__kg.__engine.controller.getSnapshot().status === "playing");
await page.evaluate(() => window.__kg.__engine.setRotateBoard(false));

for (const test of CASES.filter((entry) => entry.id.startsWith(only))) {
  await page.evaluate((fen) => {
    const e = window.__kg.__engine;
    e.controller.start({ mode: "hotseat", difficulty: "medium", playerColor: "w", clockMinutes: null, fen });
  }, test.fen);
  await page.waitForFunction((n) => { const e = window.__kg.__engine; return e.pieces.size === n && !e.controller.getSnapshot().busy; }, test.fen.split(" ")[0].replace(/[^a-zA-Z]/g, "").length, { timeout: 20000 });
  await page.waitForTimeout(900);
  const before = await page.evaluate(([from, to]) => {
    const e = window.__kg.__engine;
    window.__attacker = e.pieces.get(from);
    window.__victim = e.pieces.get(to);
    const a = window.__attacker;
    const contacts = window.__kg.combat().contactsResolved;
    void e.controller.tryMove(from, to);
    return { statue: a.isStatue, body: a.beastBody, gilded: a.isGilded, contacts };
  }, [test.from, test.to]);
  check(`${test.id}: rests on the board as a chess piece`, before.statue === true);
  if (test.body) check(`${test.id}: carries a ${test.body} to fight as`, before.body === test.body, `body=${before.body}`);
  if (test.gilded !== undefined) check(`${test.id}: ${test.gilded ? "is" : "is not"} in golden armour`, before.gilded === test.gilded, `gilded=${before.gilded}`);

  const staged = await page.locator('[data-testid="duel-letterbox"][data-on="true"]').waitFor({ timeout: 20000 }).then(() => true, () => false);
  if (!staged) {
    check(`${test.id}: the capture is staged as a duel`, false, JSON.stringify(await page.evaluate(() => { const s = window.__kg.__engine.controller.getSnapshot(); return { busy: s.busy, moves: s.moves.length, fen: s.fen, phase: window.__kg.combat().combatPhase }; })) + " " + errors.join(" | "));
    continue;
  }
  // Sample the fight: what is standing there, and a picture of it.
  const seen = [];
  for (let i = 0; i < (dense ? 60 : 9); i += 1) {
    await page.waitForTimeout(dense ? 200 : 650);
    const now = await page.evaluate(() => {
      const a = window.__attacker;
      const v = window.__victim;
      return { on: document.querySelector('[data-testid="duel-letterbox"]')?.getAttribute("data-on") === "true", statue: a.isStatue, beast: a.beastOnShow, victimBeast: v.beastOnShow, victimBody: v.beastBody };
    });
    if (!now.on) break;
    seen.push(now);
    if (dense || i < 7) await page.screenshot({ path: join(shots, `${tag}-${test.id}-${String(i + 1).padStart(2, "0")}.png`) });
  }
  const fighting = seen.filter((s) => !s.statue);
  check(`${test.id}: turns from a chess piece into a fighter for the duel`, fighting.length >= 2, `${fighting.length}/${seen.length} samples`);
  if (test.body) {
    check(`${test.id}: fights as the ${test.body}, the soldier nowhere to be seen`, fighting.length > 0 && fighting.every((s) => s.beast), JSON.stringify(seen.map((s) => (s.statue ? "piece" : s.beast ? "beast" : "soldier"))));
  } else {
    check(`${test.id}: stays a figure of its own (no beast)`, fighting.every((s) => !s.beast));
  }
  await page.waitForFunction(() => !window.__kg.__engine.controller.getSnapshot().busy && document.querySelector('[data-testid="duel-letterbox"]')?.getAttribute("data-on") !== "true", null, { timeout: 60000 });
  await page.waitForTimeout(500);
  const after = await page.evaluate(([to, contacts]) => {
    const e = window.__kg.__engine;
    const c = window.__kg.combat();
    return { statue: window.__attacker.isStatue, landed: e.pieces.get(to) === window.__attacker, one: c.contactsResolved - contacts, timeouts: c.beatTimeouts, fen: e.controller.chess.fen() };
  }, [test.to, before.contacts]);
  check(`${test.id}: the capture stands, struck exactly once, and the winner is a chess piece again`, after.statue && after.landed && after.one === 1 && after.timeouts === 0, JSON.stringify(after));
}
check("no errors on the page", errors.length === 0, errors.slice(0, 3).join(" | "));
await browser.close();
server?.kill();
console.log(failed === 0 ? "ALL PASS" : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);

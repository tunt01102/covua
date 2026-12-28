// End-to-end flow for the chess school and ranked play, in a real browser or
// in the packaged app:
//   node tools/flow-school-ranked.mjs                      (Chromium against a production build)
//   node tools/flow-school-ranked.mjs --electron <exe>     (the packaged .app's executable)
// Progress is written to a throwaway profile directory, never to a real player's.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, _electron as electron } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const exe = args.includes("--electron") ? args[args.indexOf("--electron") + 1] : null;
const shots = join(here, "../reports/school");
mkdirSync(shots, { recursive: true });
const userData = mkdtempSync(join(tmpdir(), "covua-flow-"));
let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed += 1; console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${detail ? " :: " + detail : ""}`); };

let server = null;
let close = async () => {};
async function open() {
  if (exe) {
    const app = await electron.launch({ executablePath: exe, args: [`--user-data-dir=${userData}`] });
    const page = await app.firstWindow();
    await page.waitForLoadState("load");
    close = () => app.close();
    return { page, base: page.url().split("?")[0] };
  }
  const port = 4191;
  const up = async () => { try { return (await fetch(`http://localhost:${port}/`)).ok; } catch { return false; } };
  if (!(await up())) {
    server = spawn("bunx", ["vite", "preview", "--outDir", process.env.DIST ?? "dist", "--port", String(port), "--strictPort"], { cwd: join(here, ".."), stdio: "ignore" });
    for (let i = 0; i < 40 && !(await up()); i += 1) await new Promise((r) => setTimeout(r, 250));
  }
  const cached = `${homedir()}/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
  const context = await chromium.launchPersistentContext(userData, {
    executablePath: existsSync(cached) ? cached : undefined,
    viewport: { width: 1440, height: 900 },
    args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"],
  });
  const page = context.pages()[0] ?? (await context.newPage());
  close = () => context.close();
  return { page, base: `http://localhost:${port}/` };
}

const errors = [];
async function toMenu(page, base) {
  await page.goto(`${base}?probe=1&quality=medium`);
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  await page.waitForFunction(() => window.__kg?.__engine?.pieces?.size > 0, null, { timeout: 90000 });
  for (let i = 0; i < 20 && !(await page.locator('[data-testid="main-menu"]').isVisible().catch(() => false)); i += 1) {
    await page.mouse.click(700, 450);
    await page.waitForTimeout(700);
  }
  await page.locator('[data-testid="main-menu"]').waitFor({ timeout: 20000 });
}
const move = (page, from, to) => page.evaluate(([f, t]) => { void window.__kg.__engine.controller.tryMove(f, t); }, [from, to]);
const stage = (page, want, timeout = 40000) => page.locator(`[data-testid="lesson-panel"][data-stage="${want}"]`).waitFor({ timeout });
const stored = (page) => page.evaluate(() => { const b = JSON.parse(localStorage.getItem("covua.profiles.v1") ?? "null"); return b ? b.profiles.find((p) => p.id === b.active) : null; });

let { page, base } = await open();
await toMenu(page, base);
const fresh = await page.locator('[data-testid="menu-player"]').innerText();
check("a new player starts as a Recruit with no points", /Tân binh/i.test(fresh) && /\b0 điểm/.test(fresh), fresh);

// ---------------------------------------------------------------- the school
await page.locator('[data-testid="menu-school"]').click();
await page.locator('[data-testid="school"]').waitFor();
await page.waitForTimeout(400);
await page.screenshot({ path: join(shots, "01-school.png") });
check("the school lists every lesson", (await page.locator('[data-testid^="lesson-"]').count()) >= 15, `${await page.locator('[data-testid^="lesson-"]').count()} lessons`);
await page.locator('[data-testid="lesson-rook"]').click();
await stage(page, "playing");
await page.waitForTimeout(1200);
check("the lesson puts its own position on the board", (await page.evaluate(() => window.__kg.__engine.controller.chess.fen())).startsWith("4k3/8/8/8/8/8/8/R3K3 w"));
await page.screenshot({ path: join(shots, "02-lesson-step.png") });

// A wrong (but legal) move is caught and the step resets.
await move(page, "a1", "b1");
await stage(page, "wrong");
await stage(page, "playing");
check("a wrong move resets the step", (await page.evaluate(() => window.__kg.__engine.controller.chess.fen())).startsWith("4k3/8/8/8/8/8/8/R3K3 w"));

// The hint lights the two squares.
await page.locator('[data-testid="lesson-hint"]').click();
await page.waitForTimeout(500);
await page.screenshot({ path: join(shots, "03-lesson-hint.png") });

await move(page, "a1", "a8");
await stage(page, "correct");
await page.locator('[data-testid="lesson-continue"]').click();
await stage(page, "playing");
// Step 2 is a capture: the duel cutscene plays, then the move is judged.
await move(page, "a4", "d4");
await page.locator('[data-testid="duel-letterbox"][data-on="true"]').waitFor({ timeout: 15000 });
await page.screenshot({ path: join(shots, "04-lesson-duel.png") });
await stage(page, "correct", 60000);
await page.locator('[data-testid="lesson-continue"]').click();
await page.locator('[data-testid="lesson-done"]').waitFor({ timeout: 15000 });
await page.waitForTimeout(600);
await page.screenshot({ path: join(shots, "05-lesson-done.png") });
const afterLesson = await stored(page);
check("one mistake and one hint earn two stars, saved to the profile", afterLesson?.lessons?.rook === 2, JSON.stringify(afterLesson?.lessons));
check("the lesson pays points and the first school badge", afterLesson?.points === 6 && Boolean(afterLesson?.badges?.["school-first"]), `points=${afterLesson?.points} badges=${Object.keys(afterLesson?.badges ?? {})}`);
check("the reward card names the new badge", /Bài học đầu tiên/.test(await page.locator('[data-testid="lesson-done"]').innerText()));

// A lesson with a scripted reply: the fork.
await page.locator('[data-testid="lesson-back"]').click();
await page.locator('[data-testid="lesson-fork"]').click();
await stage(page, "playing");
await page.waitForTimeout(800);
await move(page, "d5", "c7");
await stage(page, "correct");
await page.locator('[data-testid="lesson-continue"]:not([disabled])').click({ timeout: 30000 });
await stage(page, "playing");
check("the opponent's scripted reply was played", (await page.evaluate(() => window.__kg.__engine.controller.chess.fen())).startsWith("r7/2Nk4/"), await page.evaluate(() => window.__kg.__engine.controller.chess.fen()));
await move(page, "c7", "a8");
await stage(page, "correct", 60000);
await page.locator('[data-testid="lesson-continue"]').click();
await page.locator('[data-testid="lesson-done"]').waitFor({ timeout: 15000 });
check("a clean lesson earns three stars", (await stored(page))?.lessons?.fork === 3, JSON.stringify((await stored(page))?.lessons));
await page.locator('[data-testid="lesson-exit"]').click();
await page.locator('[data-testid="school-close"]').click();

// -------------------------------------------------------------- ranked play
// The player takes Black; the computer is made to walk into Fool's Mate so the
// win is deterministic. Everything else is the real game path.
await page.locator('[data-testid="main-menu"]').waitFor();
await page.locator(".mc-chip", { hasText: /mới bắt đầu/i }).first().click();
await page.locator(".mc-chip", { hasText: /^\s*đen\s*$/i }).first().click();
await page.evaluate(() => {
  const script = [["f2", "f3"], ["g2", "g4"]];
  window.__kg.__engine.controller.ai.bestMove = async () => { const [from, to] = script.shift() ?? ["a2", "a3"]; return { from, to, promotion: null, score: 0, depth: 1 }; };
});
await page.locator('[data-testid="menu-start"]').click();
const plies = (n) => page.waitForFunction((n) => { const s = window.__kg.__engine.controller.getSnapshot(); return s.moves.length >= n && !s.busy && !s.thinking; }, n, { timeout: 60000 });
await plies(1);
await move(page, "e7", "e5");
await plies(3);
await move(page, "d8", "h4");
await page.locator('[data-testid="game-over"]').waitFor({ timeout: 60000 });
await page.locator('[data-testid="reward-card"]').waitFor({ timeout: 15000 });
await page.waitForTimeout(600);
await page.screenshot({ path: join(shots, "06-victory-reward.png") });
const modal = await page.locator('[data-testid="game-over"]').innerText();
const afterWin = await stored(page);
const expected = ["wins-1", "beat-beginner", "swift-30", "swift-20", "swift-10", "mate-q", "keep-queen", "black-win"];
check("winning as Black by a queen checkmate in two moves earns the matching badges", expected.every((id) => afterWin?.badges?.[id]), Object.keys(afterWin?.badges ?? {}).join(","));
check("badges that need a stronger opponent are not handed out", !afterWin?.badges?.["quick-thinker"] && !afterWin?.badges?.["beat-easy"] && !afterWin?.badges?.["iron-army"]);
check("the win is recorded once with its points", afterWin?.wins === 1 && afterWin?.games === 1 && afterWin?.points === 6 + 9 + 10, `wins=${afterWin?.wins} games=${afterWin?.games} points=${afterWin?.points}`);
check("the victory screen shows the points and the new badges", /\+10 điểm/.test(modal) && /Chiến thắng đầu tiên/.test(modal) && /Hậu ra tay/.test(modal), modal.replace(/\s+/g, " ").slice(0, 200));
check("crossing 30 points is not claimed early", !/Danh hiệu mới/.test(modal) === (afterWin.points < 30));

// A two-player game must never be ranked.
await page.locator('[data-testid="game-over"] button', { hasText: /sảnh|menu|trang/i }).first().click().catch(async () => { await page.locator('[data-testid="game-over"] .mc-btn').nth(1).click(); });
await page.locator('[data-testid="main-menu"]').waitFor();
await page.locator(".mc-chip", { hasText: /hai người/i }).first().click();
await page.locator('[data-testid="menu-start"]').click();
await page.waitForFunction(() => window.__kg.__engine.controller.getSnapshot().mode === "hotseat" && window.__kg.__engine.controller.getSnapshot().status === "playing");
for (const [f, t] of [["f2", "f3"], ["e7", "e5"], ["g2", "g4"], ["d8", "h4"]]) {
  await move(page, f, t);
  await page.waitForFunction(([f]) => { const s = window.__kg.__engine.controller.getSnapshot(); return !s.busy && s.moves.length > 0 && s.moves[s.moves.length - 1].from === f; }, [f], { timeout: 30000 });
}
await page.locator('[data-testid="game-over"]').waitFor({ timeout: 30000 });
await page.waitForTimeout(800);
check("a two-player game earns nothing", (await page.locator('[data-testid="reward-card"]').count()) === 0 && (await stored(page))?.games === 1);

// ----------------------------------------------------- quit, relaunch, check
await close();
({ page, base } = await open());
await toMenu(page, base);
const back = await page.locator('[data-testid="menu-player"]').innerText();
const kept = await stored(page);
check("progress survives quitting and relaunching", kept?.points === 25 && kept?.wins === 1 && kept?.lessons?.fork === 3 && /25 điểm/.test(back), `${back} | points=${kept?.points}`);
await page.locator('[data-testid="menu-achievements"]').click();
await page.locator('[data-testid="achievements"]').waitFor();
await page.waitForTimeout(500);
await page.screenshot({ path: join(shots, "07-achievements.png") });
const earnedShown = await page.locator('[data-testid="badge"][data-earned="true"]').count();
check("the trophy room shows exactly the badges earned", earnedShown === Object.keys(kept.badges).length && earnedShown >= 9, `${earnedShown} shown, ${Object.keys(kept.badges).length} stored`);

// A second child gets a clean sheet, and the first keeps theirs.
await page.locator('[data-testid="profile-add"]').click();
await page.locator('[data-testid="profile-name-input"]').fill("Bé Na");
await page.locator('[data-testid="profile-name-save"]').click();
await page.waitForTimeout(300);
const second = await stored(page);
check("a second player starts from zero without touching the first", second?.name === "Bé Na" && second?.points === 0 && (await page.locator('[data-testid="badge"][data-earned="true"]').count()) === 0);
const all = await page.evaluate(() => JSON.parse(localStorage.getItem("covua.profiles.v1")).profiles.map((p) => [p.name, p.points]));
check("both players are stored", all.length === 2 && all[0][1] === 25 && all[1][1] === 0, JSON.stringify(all));
check("no page errors during the whole flow", errors.length === 0, errors.join(" | "));

await close();
server?.kill();
console.log(failed === 0 ? "ALL PASS" : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);

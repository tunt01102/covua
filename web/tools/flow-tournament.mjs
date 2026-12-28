// End-to-end flow for tournaments, in a real browser or in the packaged app:
//   node tools/flow-tournament.mjs                      (Chromium against a production build)
//   node tools/flow-tournament.mjs --electron <exe>     (the packaged .app's executable)
// Progress is written to a throwaway profile directory, never to a real player's.
//
// Games are won the way a player who adjourned would win them: an adjourned
// game one move from mate is written into the stored event, the app is
// reloaded, the game is resumed and the mating move is played with the mouse.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, _electron as electron } from "playwright";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const exe = args.includes("--electron") ? args[args.indexOf("--electron") + 1] : null;
const shots = join(here, "../reports/tournament");
mkdirSync(shots, { recursive: true });
const userData = mkdtempSync(join(tmpdir(), "covua-tour-"));
let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed += 1; console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${detail ? " :: " + detail : ""}`); };

let server = null;
let close = async () => {};
async function open() {
  if (exe) {
    const app = await electron.launch({ executablePath: exe, args: [`--user-data-dir=${userData}`], env: { ...process.env, COVUA_VOICE_URL: "http://127.0.0.1:9" } });
    const page = await app.firstWindow();
    await page.waitForLoadState("load");
    close = () => app.close();
    return { page, base: page.url().split("?")[0] };
  }
  const port = 4192;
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
const { page, base } = await open();
page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
page.on("dialog", (dialog) => void dialog.accept());
const T = (id) => page.locator(`[data-testid="${id}"]`);

async function toMenu() {
  await page.goto(`${base}?probe=1&quality=medium`);
  await page.waitForFunction(() => window.__kg?.__engine?.pieces?.size > 0, null, { timeout: 90000 });
  for (let i = 0; i < 20 && !(await T("main-menu").isVisible().catch(() => false)); i += 1) {
    await page.mouse.click(700, 450);
    await page.waitForTimeout(700);
  }
  await T("main-menu").waitFor({ timeout: 20000 });
}
const toHall = async () => { await T("menu-tournament").click(); await T("tournament").waitFor(); };
const snap = () => page.evaluate(() => { const s = window.__kg.__engine.controller.getSnapshot(); return { status: s.status, turn: s.turn, me: s.playerColor, sans: s.sanList, rules: s.rules, v: s.violations, clock: s.clock, canUndo: s.canUndo, busy: s.busy, thinking: s.thinking, result: s.result }; });
const myTurn = (timeout = 60000) => page.waitForFunction(() => { const c = window.__kg.__engine.controller; const s = c.getSnapshot(); return s.status === "playing" && s.turn === s.playerColor && !s.busy && !s.thinking; }, null, { timeout });
async function clickSquare(square) {
  // The camera may still be swinging round after a move: wait until the square stops moving on screen.
  let point = null;
  for (let i = 0; i < 40; i += 1) {
    const next = await page.evaluate((sq) => window.__kg.pickPointFor(sq), square);
    if (point && next?.ok && Math.hypot(next.x - point.x, next.y - point.y) < 0.5) break;
    point = next;
    await page.waitForTimeout(150);
  }
  if (!point?.ok) throw new Error(`square ${square} is not clickable`);
  await page.mouse.move(point.x, point.y);
  await page.mouse.click(point.x, point.y);
  await page.waitForTimeout(400);
}
const book = () => page.evaluate(() => { const p = JSON.parse(localStorage.getItem("covua.profiles.v1")); return { profile: p.profiles.find((x) => x.id === p.active), events: JSON.parse(localStorage.getItem(`covua.tournaments.v1.${p.active}`) ?? "null") }; });

/** Writes an adjourned game, one move from mate for the player, into the running event. Returns the mating move. */
async function stageMate() {
  return page.evaluate(() => {
    const p = JSON.parse(localStorage.getItem("covua.profiles.v1"));
    const key = `covua.tournaments.v1.${p.active}`;
    const data = JSON.parse(localStorage.getItem(key));
    const t = data.active;
    const mine = t.rounds[t.rounds.length - 1].pairings.find((x) => x.white === "you" || x.black === "you");
    const white = mine.white === "you";
    t.saved = {
      round: t.rounds.length,
      sans: white ? ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6"] : ["f3", "e5", "g4"],
      whiteMs: 600000,
      blackMs: 600000,
      violations: { illegal: 0, touch: 0 },
      log: [],
      thinkSeconds: 0,
    };
    localStorage.setItem(key, JSON.stringify(data));
    return white ? ["h5", "f7"] : ["d8", "h4"];
  });
}
/** Wins the current round: resume a staged game and mate with the mouse. */
async function winRound() {
  const [from, to] = await stageMate();
  await toMenu();
  await toHall();
  await T("tournament-play").first().click();
  await myTurn();
  await clickSquare(from);
  await clickSquare(to);
  await T("tournament-over").waitFor({ timeout: 60000 }).catch(async (error) => {
    console.log("stuck:", JSON.stringify(await snap()), JSON.stringify(await page.evaluate(() => window.__kg.selection())));
    await page.screenshot({ path: join(shots, "stuck.png") });
    throw error;
  });
}

// ------------------------------------------------------------------ the hall
await toMenu();
check("the menu offers tournaments", await T("menu-tournament").isVisible());
await toHall();
await page.waitForTimeout(500);
await page.screenshot({ path: join(shots, "01-hall.png") });
const cards = await page.locator('[data-testid="tier-card"]').evaluateAll((list) => list.map((el) => ({ tier: el.dataset.tier, open: el.dataset.open })));
check("six competitions, lowest first", cards.map((c) => c.tier).join(",") === "class,school,city,national,asia,world", JSON.stringify(cards));
check("only the class tournament is open to a newcomer", cards.filter((c) => c.open === "true").map((c) => c.tier).join(",") === "class");
check("a locked tier says what must be won first", /Cần vô địch Giải lớp/.test(await page.locator('[data-tier="school"] [data-testid="tier-locked"]').innerText()));
check("a locked tier cannot be entered", (await page.locator('[data-tier="world"] [data-testid="tier-enter"]').count()) === 0);
check("the history starts empty", await T("history-empty").isVisible());
check("each tier shows a grander trophy than the one below", (await page.locator('[data-testid="tier-card"] [data-trophy-tier]').evaluateAll((list) => list.map((el) => el.dataset.trophyTier).join(""))) === "012345");
await T("tournament-rules").locator("summary").click();
check("the rules of play are written out", /Chạm quân phải đi/.test(await T("tournament-rules").innerText()) && /Buchholz/.test(await T("tournament-rules").innerText()));
const ruleStored = () => page.evaluate(() => localStorage.getItem("kg.rules.touchMove"));
check("the rules say touch-move is off to begin with", /đang tắt/.test(await T("tournament-rules").innerText()) && (await T("tournament-touch-move").getAttribute("aria-checked")) === "false");
await T("tournament-touch-move").click();
check("the switch in the rules turns touch-move on", /đang bật/.test(await T("tournament-rules").innerText()) && (await ruleStored()) === "on" && (await page.evaluate(() => window.__kg.__engine.touchMove)) === true);
await page.screenshot({ path: join(shots, "01a-rules-switch.png") });
await T("tournament-touch-move").click();
check("and off again", /đang tắt/.test(await T("tournament-rules").innerText()) && (await ruleStored()) === "off" && (await page.evaluate(() => window.__kg.__engine.touchMove)) === false);

// -------------------------------------------------------- entering an event
await page.locator('[data-tier="class"] [data-testid="tier-enter"]').click();
await T("tournament-event").waitFor();
check("the class tournament has eleven opponents and the player", (await T("standing-row").count()) === 12, `${await T("standing-row").count()} rows`);
check("the player is in the table", (await page.locator('[data-testid="standing-row"][data-me="true"]').count()) === 1);
check("it starts at round 1 of 5", /Vòng 1\/5/.test(await T("tournament-round").innerText()), await T("tournament-round").innerText());
await page.screenshot({ path: join(shots, "02-event.png") });
let state = await book();
check("the event is stored as soon as it is entered", state.events?.active?.tier === "class" && state.events.active.rounds.length === 1 && state.events.active.rounds[0].pairings.length === 6);
const levels = state.events.active.entrants.filter((e) => e.grade).map((e) => e.grade);
check("the field is a few beginners, mostly easy, a few medium", levels.filter((g) => g === "beginner").length === 2 && levels.filter((g) => g === "easy").length === 7 && levels.filter((g) => g === "medium").length === 2, levels.join(","));

// ------------------------------------------------------------ rules at the board
await T("tournament-play").click();
await T("tournament-banner").waitFor();
await myTurn();
let s = await snap();
check("a tournament game runs under tournament rules", s.rules === "tournament");
check("the clock is 15 minutes with a 10 second increment", s.clock.enabled && s.clock.initialMs === 900000 && s.clock.incrementMs === 10000, JSON.stringify(s.clock));
check("there is no take-back", s.canUndo === false && (await page.locator('button[title="Đi lại"]').count()) === 0);
const white = s.me === "w";
const [pawn, other, bad, good] = white ? ["e2", "d2", "e6", "e4"] : ["e7", "d7", "e3", "e5"];
const rivalClock = () => snap().then((x) => (white ? x.clock.blackMs : x.clock.whiteMs));
const held = () => page.evaluate(() => window.__kg.selection().selected);
// Touch-move is a switch and it starts off: a piece in hand may be swapped or put down.
check("the touch-move rule starts switched off", (await page.evaluate(() => localStorage.getItem("kg.rules.touchMove"))) !== "on");
await clickSquare(pawn);
check("a piece is picked up", (await held()) === pawn);
await clickSquare(other);
check("with touch-move off, another piece can be picked up instead", (await held()) === other, String(await held()));
await clickSquare(other);
s = await snap();
check("and it can be put back down, with no breach written", (await held()) === null && s.v.touch === 0 && s.v.illegal === 0, JSON.stringify(s.v));
check("no move was played by all that", s.sans.length === (white ? 0 : 1));
// Switched on in the settings, during the game: from here the strict rule applies.
await page.locator('button[title="Cài đặt"]').first().click();
await T("setting-touch-move").click();
check("the switch shows touch-move on", (await T("setting-touch-move").getAttribute("aria-checked")) === "true");
await page.screenshot({ path: join(shots, "03a-touch-move-switch.png") });
await page.locator('[data-testid="settings-panel"] button[title="Đóng cài đặt"]').click();
await T("settings-panel").waitFor({ state: "detached" });
await clickSquare(pawn);
check("a piece is picked up under touch-move", (await held()) === pawn);
await clickSquare(other);
s = await snap();
check("reaching for another piece is a touch-move breach and the piece stays in hand", s.v.touch === 1 && (await page.evaluate(() => window.__kg.selection().selected)) === pawn, JSON.stringify(s.v));
await clickSquare(pawn);
s = await snap();
check("putting the piece back down is refused too", s.v.touch === 2 && (await page.evaluate(() => window.__kg.selection().selected)) === pawn);
const before = await rivalClock();
await clickSquare(bad);
s = await snap();
const after = await rivalClock();
check("an illegal move is a warning, not the end of the game", s.v.illegal === 1 && s.status === "playing" && s.sans.length === (white ? 0 : 1), JSON.stringify(s.v));
check("the opponent gets two extra minutes for it", after - before > 115000 && after - before <= 120000, `${after - before} ms`);
check("the breaches are shown to the player", (await T("tournament-breaches").getAttribute("data-illegal")) === "1" && (await T("tournament-breaches").getAttribute("data-touch")) === "2");
await page.screenshot({ path: join(shots, "03-breach.png") });
await clickSquare(good);
await page.waitForFunction((n) => window.__kg.__engine.controller.getSnapshot().sanList.length > n, white ? 0 : 1, { timeout: 15000 });
check("the touched piece can then be moved", (await snap()).sans[white ? 0 : 1] === good);
await myTurn();
const mid = await snap();

// ------------------------------------------------------- reload mid-game
await toMenu();
await toHall();
check("after a reload the event is still running", await T("tournament-active").isVisible());
check("the game is offered as adjourned", /Tiếp tục ván đang hoãn/i.test(await T("tournament-play").first().innerText()), await T("tournament-play").first().innerText());
await T("tournament-play").first().click();
await T("tournament-banner").waitFor();
await myTurn();
s = await snap();
check("the reloaded game has the same moves", s.sans.join(" ") === mid.sans.join(" "), `${s.sans.join(" ")} vs ${mid.sans.join(" ")}`);
check("and the same breaches", s.v.illegal === 1 && s.v.touch === 2, JSON.stringify(s.v));
check("the touch-move choice survives the reload", (await page.evaluate(() => localStorage.getItem("kg.rules.touchMove"))) === "on");
check("and is in force on the reloaded board", (await page.evaluate(() => window.__kg.__engine.touchMove)) === true);
check("and clocks that did not reset", s.clock.whiteMs !== 900000 && s.clock.blackMs !== 900000 && Math.abs((white ? s.clock.blackMs : s.clock.whiteMs) - (white ? mid.clock.blackMs : mid.clock.whiteMs)) < 30000, JSON.stringify(s.clock));

// --------------------------------------------------------------- adjourning
await page.locator('button[title="Rời ván đấu"]').click();
await T("tournament-leave").waitFor();
await page.screenshot({ path: join(shots, "04-leave.png") });
await T("tournament-stay").click();
check("\"keep playing\" returns to the board", (await T("tournament-leave").count()) === 0 && (await snap()).status === "playing");
await page.locator('button[title="Rời ván đấu"]').click();
await T("tournament-adjourn").click();
await T("tournament-event").waitFor();
state = await book();
check("adjourning stores the game with its moves, clocks and breaches", state.events.active.saved?.sans.join(" ") === mid.sans.join(" ") && state.events.active.saved.violations.illegal === 1 && state.events.active.saved.log.length === 3, JSON.stringify(state.events.active.saved).slice(0, 200));
check("no result is entered for an adjourned game", state.events.active.games.length === 0 && state.events.active.rounds.length === 1);

// ------------------------------------------------------------ winning a game
await winRound();
await page.screenshot({ path: join(shots, "05-won.png") });
check("checkmate wins the game", (await T("tournament-over").getAttribute("data-outcome")) === "win" && (await T("tournament-over").getAttribute("data-reason")) === "checkmate");
check("the event goes on after round 1", (await T("tournament-over").getAttribute("data-finished")) === "false" && /1 điểm/.test(await T("over-standing").innerText()), await T("over-standing").innerText());
check("the game earns ranking points like any ranked game", /\+\d+ điểm/.test(await T("reward-points").innerText()), await T("reward-points").innerText());
state = await book();
check("round 2 is drawn with every board of round 1 decided", state.events.active.rounds.length === 2 && state.events.active.rounds[0].pairings.every((x) => x.result !== null) && state.events.active.saved === null);
const r2 = state.events.active.rounds[1].pairings.find((x) => x.white === "you" || x.black === "you");
const r1 = state.events.active.rounds[0].pairings.find((x) => x.white === "you" || x.black === "you");
check("round 2 is against somebody new", [r2.white, r2.black].sort().join() !== [r1.white, r1.black].sort().join());

// ------------------------------------------------------------- the analysis
await T("over-review").click();
await T("review").waitFor();
await page.locator('[data-testid="review"][data-analysed="true"]').waitFor({ timeout: 120000 }).catch(() => {});
check("the game is analysed move by move", (await T("review").getAttribute("data-analysed")) === "true");
const labels = await T("review-move").evaluateAll((list) => list.map((el) => el.dataset.label));
check("every move has a verdict", labels.length >= 4 && labels.every((l) => ["brilliant", "best", "good", "inaccuracy", "mistake", "blunder"].includes(l)), labels.join(","));
check("the mating move is graded as the best move", labels[labels.length - 1] === "best", labels[labels.length - 1]);
check("walking into a mate in one is graded a blunder", labels[labels.length - 2] === "blunder", labels[labels.length - 2]);
check("the analysis was done by Stockfish, not the small stand-in engine", /Stockfish/.test(await T("review-engine").innerText()) && !/bộ máy nhỏ/.test(await T("review-engine").innerText()), await T("review-engine").innerText());
check("both sides get an accuracy score", /\d+(\.\d)?%/.test(await T("review-accuracy").innerText()));
await page.locator('[data-testid="review-move"]').nth(labels.length - 2).click();
check("a bad move comes with the better one", /Nên đi/.test(await T("review-note").innerText()) && (await T("review-note").getAttribute("data-label")) === "blunder", await T("review-note").innerText());
const fenA = await T("review-board").getAttribute("data-fen");
await T("review-next").click();
check("the review board steps through the game", (await T("review-board").getAttribute("data-fen")) !== fenA);
await page.screenshot({ path: join(shots, "06-review.png") });
state = await book();
check("the analysis is stored with the game", Array.isArray(state.events.active.games[0].analysis) && state.events.active.games[0].analysis.length === state.events.active.games[0].sans.length);
await T("tournament-back").click();
await page.locator('[data-tab="games"]').click();
check("the game is in the list of my games", (await T("game-row").count()) === 1 && (await T("game-row").getAttribute("data-outcome")) === "win");
await page.locator('[data-tab="table"]').click();
check("the standings show one point", (await page.locator('[data-testid="standing-row"][data-me="true"] td').nth(3).innerText()).trim() === "1");

// -------------------------------------------- two illegal moves lose the game
await T("tournament-play").click();
await T("tournament-banner").waitFor();
await myTurn();
s = await snap();
const w2 = s.me === "w";
await clickSquare(w2 ? "e2" : "e7");
await clickSquare(w2 ? "e6" : "e3");
check("a new game starts with a clean sheet", (await snap()).v.illegal === 1);
await clickSquare(w2 ? "e7" : "e2");
await T("tournament-over").waitFor({ timeout: 20000 });
check("the second illegal move loses the game", (await T("tournament-over").getAttribute("data-outcome")) === "loss" && (await T("tournament-over").getAttribute("data-reason")) === "illegal", await T("tournament-over").getAttribute("data-reason"));
check("the result screen names the breaches", /Lỗi vi phạm trong ván: 2/.test(await T("over-violations").innerText()));
await page.screenshot({ path: join(shots, "07-illegal-loss.png") });

// ----------------------------------------------- resigning, then withdrawing
await T("over-next").click();
await T("tournament-banner").waitFor();
await myTurn();
await page.locator('button[title="Rời ván đấu"]').click();
await T("tournament-resign").click();
await T("tournament-over").waitFor({ timeout: 20000 });
check("resigning is a loss", (await T("tournament-over").getAttribute("data-reason")) === "resignation" && (await T("tournament-over").getAttribute("data-outcome")) === "loss");
await T("over-standings").click();
await T("tournament-event").waitFor();
await T("tournament-withdraw").click();
await page.locator('[data-testid="tournament-event"][data-status="abandoned"]').waitFor({ timeout: 10000 });
check("withdrawing closes the event as abandoned", /Đã rút khỏi giải/.test(await T("tournament-verdict").innerText()));
await page.locator('[data-tab="games"]').click();
const reasons = await T("game-row").evaluateAll((list) => list.map((el) => el.dataset.reason));
check("the games not played are forfeits", reasons.join(",") === "checkmate,illegal,resignation,forfeit,forfeit", reasons.join(","));
await page.screenshot({ path: join(shots, "08-abandoned.png") });
await T("tournament-back").click();
check("the abandoned event is kept in the history", (await T("history-row").count()) === 1 && (await T("history-row").getAttribute("data-status")) === "abandoned");
check("nothing is running any more", (await T("tournament-active").count()) === 0);
check("an abandoned event opens no new tier", (await page.locator('[data-tier="school"]').getAttribute("data-open")) === "false");
state = await book();
check("an abandoned event gives no trophy", state.profile.trophies.class === 0 && !state.profile.badges["cup-class"] && !state.profile.badges["tour-first"]);

// ------------------------------------- a new event replaces the running one
await page.locator('[data-tier="class"] [data-testid="tier-enter"]').click();
await T("tournament-event").waitFor();
const firstId = (await book()).events.active.id;
await T("tournament-back").click();
await page.locator('[data-tier="class"] [data-testid="tier-enter"]').click();
await T("tournament-event").waitFor();
state = await book();
check("entering a new event withdraws from the running one", state.events.active.id !== firstId && state.events.history[0].id === firstId && state.events.history[0].status === "abandoned" && state.events.history[0].games.every((g) => g.reason === "forfeit") && state.events.history[0].games.length === 5);

// ------------------------------------------------------- winning the event
for (let round = 1; round <= 5; round += 1) {
  await winRound();
  if (round < 5) check(`round ${round} won`, (await T("tournament-over").getAttribute("data-outcome")) === "win" && (await T("tournament-over").getAttribute("data-finished")) === "false");
}
await page.waitForTimeout(800);
await page.screenshot({ path: join(shots, "09-champion.png") });
check("five wins out of five finish the event", (await T("tournament-over").getAttribute("data-finished")) === "true");
check("the player is champion", (await T("over-final").getAttribute("data-place")) === "1" && /Vô địch lớp/.test(await T("over-final").innerText()), await T("over-final").innerText());
const won = await T("reward-badge").allInnerTexts();
check("the champion's cup and medal are awarded", won.some((x) => /Cúp Vô địch lớp/.test(x)) && won.some((x) => /Huy chương giải lớp/.test(x)), won.join(" | ").replace(/\n/g, " "));
check("so is the clean sweep", won.some((x) => /Toàn thắng/.test(x)));
state = await book();
check("the trophy is in the profile", state.profile.trophies.class === 1 && Boolean(state.profile.badges["cup-class"]) && state.profile.events === 1);
check("the finished event moved to the history", state.events.active === null && state.events.history[0].status === "finished" && state.events.history[0].place === 1 && state.events.history.length === 3);
await T("over-standings").click();
await T("tournament-final").waitFor();
check("the final table has the player first", (await page.locator('[data-testid="standing-row"][data-me="true"]').getAttribute("data-place")) === "1");
await T("tournament-back").click();
check("winning the class tournament opens the school tournament", (await page.locator('[data-tier="school"]').getAttribute("data-open")) === "true" && (await page.locator('[data-tier="city"]').getAttribute("data-open")) === "false");
await page.screenshot({ path: join(shots, "10-unlocked.png") });
await T("tournament-close").click();
check("the menu shows the champion's title", /Vô địch lớp/.test(await T("menu-player").innerText()), await T("menu-player").innerText());
await T("menu-achievements").click();
await T("achievements").waitFor();
check("the trophy room shows the cup as earned", (await page.locator('[data-testid="badge"][data-earned="true"] [data-trophy-kind="cup"][data-trophy-tier="0"]').count()) === 1);
await page.screenshot({ path: join(shots, "11-trophies.png"), fullPage: false });

// --------------------------------------------- the school event, one level up
await T("achievements-close").click();
await toHall();
await page.locator('[data-tier="school"] [data-testid="tier-enter"]').click();
await T("tournament-event").waitFor();
state = await book();
const school = state.events.active.entrants.filter((e) => e.grade).map((e) => e.grade);
check("the school tournament is one level up: easy, medium and hard", state.events.active.tier === "school" && school.length === 13 && !school.includes("beginner") && school.filter((g) => g === "medium").length === 7 && school.includes("hard"), school.join(","));

// ------------------------------- the strongest opponent really plays in here
// The world-championship opponent is Stockfish at full strength; the events above only met the built-in engine.
await page.evaluate(() => {
  window.__kg.__engine.controller.start({
    mode: "ai",
    difficulty: "expert",
    level: { engine: "stockfish", skill: 20, moveTimeMs: 3000, fallback: { engine: "builtin", depth: 5, budgetMs: 3200, quiescence: true, blunder: 0 } },
    playerColor: "b",
    clockMinutes: 45,
    incrementSeconds: 15,
    rules: "tournament",
  });
});
const replied = await page.waitForFunction(() => window.__kg.__engine.controller.getSnapshot().sanList.length === 1, null, { timeout: 30000 }).then(() => true, () => false);
const elite = await page.evaluate(() => { const c = window.__kg.__engine.controller; const s = c.getSnapshot(); return { broken: c.ai.stockfish.broken, clock: s.clock, sans: s.sanList, rules: s.rules }; });
check("the world-championship opponent (Stockfish, full strength) makes its move", replied && elite.broken === false && elite.rules === "tournament", JSON.stringify(elite).slice(0, 200));
check("its thinking ran on its own clock and it got the increment", elite.clock.whiteMs > 45 * 60000 + 9000 && elite.clock.whiteMs < 45 * 60000 + 15000 && elite.clock.blackMs <= 45 * 60000, JSON.stringify(elite.clock));
await page.evaluate(() => window.__kg.__engine.controller.stop());

check("no page errors", errors.length === 0, errors.join(" | "));
console.log(failed === 0 ? "\nALL PASS" : `\n${failed} FAILED`);
await close();
server?.kill();
process.exit(failed === 0 ? 0 : 1);

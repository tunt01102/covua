/**
 * THE CUBE SCHOOL, AS A CHILD WOULD USE IT
 *
 * Starts the app at the cube school and goes through all of it:
 *   - a lesson done with the keyboard, the buttons and by dragging the cube;
 *   - a wrong turn is taken back and costs a star;
 *   - a hint lights the next turn, and following the hints finishes a lesson;
 *   - a 2x2 is mixed and solved in the practice room, with hints and without;
 *   - an examination is passed (a certificate is drawn and kept) and another given up;
 *   - badges, points, records and the certificate show in the trophy room and survive a restart;
 *   - the teacher's recorded lines are there, in both languages.
 *
 *   node test/cube.mjs                       # the packaged app in dist/
 *   node test/cube.mjs --app "<path to .app or .exe>"
 *   node test/cube.mjs --dev                 # electron . (needs web/dist-cube)
 *   --software-gl                            # a machine without a graphics card
 *   --no-voice                               # the lines are not recorded yet
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.resolve(HERE, "..");
const { _electron } = createRequire(path.resolve(DESKTOP, "../web/package.json"))("playwright");

const argv = process.argv.slice(2);
const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
const DEV = argv.includes("--dev");
const WINDOWS = process.platform === "win32";
const NAME = "Co Vua Chien Binh";
const packagedApp = option("--app") ?? path.join(DESKTOP, "dist", WINDOWS ? `win-unpacked/${NAME}.exe` : `mac-universal/${NAME}.app`);
const devElectron = path.join(DESKTOP, "node_modules/electron/dist", WINDOWS ? "electron.exe" : "Electron.app/Contents/MacOS/Electron");
const EXECUTABLE = DEV ? devElectron : packagedApp.endsWith(".app") ? path.join(packagedApp, "Contents/MacOS", NAME) : packagedApp;
const EVIDENCE = path.join(DESKTOP, "evidence", `cube-${process.platform}${DEV ? "-dev" : ""}`);
mkdirSync(EVIDENCE, { recursive: true });

const report = { executable: EXECUTABLE, platform: `${process.platform} ${process.arch}`, checks: [], errors: [] };
let failures = 0;
function check(name, pass, detail = "") {
  report.checks.push({ name, pass: Boolean(pass), detail: String(detail) });
  if (!pass) failures += 1;
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name}${detail !== "" ? ` :: ${detail}` : ""}`);
}

const userData = mkdtempSync(path.join(os.tmpdir(), "covua-cube-"));
const env = { ...process.env, COVUA_GAME: "cube" };
delete env.ELECTRON_RUN_AS_NODE;
const WAYS = argv.includes("--software-gl")
  ? [[], ["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"], ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"], ["--use-angle=d3d11-warp", "--ignore-gpu-blocklist"]]
  : [[]];
let drawing = [];
let app;
let page;

async function launch() {
  app = await _electron.launch({ executablePath: EXECUTABLE, args: [...(DEV ? [DESKTOP] : []), ...drawing, `--user-data-dir=${userData}`], env, timeout: 120_000 });
  page = await app.firstWindow({ timeout: 120_000 });
  page.setDefaultTimeout(90_000);
  page.on("pageerror", (error) => report.errors.push(String(error.stack ?? error)));
  // Before the teacher is recorded, her clips are missing: that alone is no fault of the page.
  page.on("console", (message) => message.type() === "error" && !(argv.includes("--no-voice") && /404/.test(message.text())) && report.errors.push(message.text()));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1280, 800));
  await page.waitForURL(/^app:/, { waitUntil: "commit" });
  await page.goto(`${new URL("/", page.url()).href}?probe=1`);
  await page.getByTestId("cube-home").waitFor();
}
async function quit() {
  const child = app.process();
  await Promise.race([app.close().catch(() => {}), delay(15_000).then(() => child.kill("SIGKILL"))]);
}

/** The levels of the school, in the order of its tabs. */
const LEVELS = ["meet", "two", "three", "four", "advanced", "five", "megaminx", "expert"];
const get = (id) => page.getByTestId(id);
const shot = (name) => page.screenshot({ path: path.join(EVIDENCE, `${name}.png`), timeout: 120_000 }).catch(() => {});
const state = () => page.evaluate(() => window.__cube.state());
const stored = (key) => page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? "null"), key);
const profile = async () => (await stored("cube.profiles.v1")).profiles[0];
const record = async () => Object.values((await stored("cube.records.v1")) ?? {})[0] ?? { sizes: {}, certificates: {}, attempts: 0 };
/** Waits until every turn asked for has been drawn. */
const settled = () => page.evaluate(() => window.__cube.board.settled());

/** Types a quarter turn the way a player does: its letter, with Shift for the other way. */
async function type(move) {
  const letter = move.replace(/^\d/, "").replace(/[w']/g, "");
  await page.keyboard.press(`${move.endsWith("'") ? "Shift+" : ""}Key${letter.toUpperCase()}`);
}
/** Presses the button of a quarter turn. */
const press = (move) => page.locator(`[data-testid="cube-pad"] [data-move="${move}"]`).click();
/** The turn that is lit on the buttons, or null. */
const lit = () => page.evaluate(() => document.querySelector('[data-testid="cube-pad"] [data-lit]:not(:disabled)')?.dataset.move ?? null);
/** Follows the lit turn until the step on screen changes or the lesson ends. */
async function followLights(limit = 200) {
  for (let i = 0; i < limit; i += 1) {
    if (await get("lesson-done").isVisible()) return;
    const move = await lit();
    if (!move) {
      await delay(250);
      continue;
    }
    await press(move);
    await delay(60);
  }
}
const openLesson = async (id) => {
  await page.evaluate((lesson) => window.__cubeApp.lesson(lesson), id);
  await page.locator(`[data-testid="cube-lesson"][data-lesson="${id}"]`).waitFor();
  await delay(300);
};
const step = () => page.getByTestId("cube-lesson").getAttribute("data-step");

try {
  for (drawing of WAYS) {
    await launch();
    const renderer = await page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : null;
    });
    console.log(`    drawing with [${drawing.join(" ")}]: ${renderer}`);
    if (renderer || drawing === WAYS.at(-1)) break;
    await quit();
  }

  // ------------------------------------------------------------- front page
  const title = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle());
  check("the app opens at the cube school when asked to", new URL(page.url()).host === "cube" && title === "Khối Vuông Chiến Binh", `${page.url()} "${title}"`);
  const rooms = await page.locator("[data-room]").evaluateAll((buttons) => buttons.map((button) => button.dataset.room));
  check("the front page has its four rooms", rooms.join() === "school,practice,exams,trophies", rooms.join());
  await shot("01-home");

  // ---------------------------------------------------------------- school
  await page.locator('[data-room="school"]').click();
  await get("cube-school").waitFor();
  const levels = await page.locator("[data-level]").evaluateAll((tabs) => tabs.map((tab) => tab.dataset.level));
  check("the school has its eight levels", levels.join() === LEVELS.join(), levels.join());
  let lessons = 0;
  for (const level of levels) {
    await page.locator(`[data-level="${level}"]`).click();
    lessons += await page.locator("[data-lesson]").count();
    check(`level ${level} leads to its examination`, (await page.locator("[data-exam]").count()) === 1);
  }
  const known = (await page.evaluate(() => window.__cubeApp.lessons)).length;
  check(`every lesson is on offer (${known})`, lessons === known && known >= 68, lessons);
  await shot("02-school");
  await page.locator('[data-level="meet"]').click();
  await page.locator('[data-lesson="pieces"]').click();
  await page.locator('[data-testid="cube-lesson"][data-lesson="pieces"]').waitFor();
  await delay(500);
  await shot("03-lesson");

  // A lesson with the keyboard: U R R' U'.
  const solvedState = await state();
  check("the first turn of the lesson is lit, on its button", (await lit()) === "U");
  for (const move of ["U", "R", "R'", "U'"]) {
    const before = await step();
    await type(move);
    if (move !== "U'") await page.waitForFunction((was) => document.querySelector('[data-testid="cube-lesson"]').dataset.step !== was, before);
  }
  await get("lesson-done").waitFor();
  check("a lesson done with the keyboard ends with the cube as it began", (await state()) === solvedState);
  check("with no slips it earns three stars", (await page.locator('[data-testid="lesson-done"] [data-stars]').first().getAttribute("data-stars")) === "3");
  let me = await profile();
  check("the stars, points and the first badge are kept", me.lessons.pieces === 3 && me.points === 9 && Boolean(me.badges["school-first"]), JSON.stringify({ lessons: me.lessons, points: me.points, badges: Object.keys(me.badges) }));
  await shot("04-lesson-done");

  // A wrong turn is taken back and costs a star.
  await get("lesson-next").click();
  await page.locator('[data-testid="cube-lesson"][data-lesson="letters"]').waitFor();
  await delay(400);
  const beforeWrong = await state();
  await type("F");
  await settled();
  check("a wrong turn is taken back", (await state()) === beforeWrong && (await step()) === "1");
  await followLights();
  await get("lesson-done").waitFor();
  check("... and costs a star", (await page.locator('[data-testid="lesson-done"] [data-stars]').first().getAttribute("data-stars")) === "2");

  // Dragging the cube: in "magic" the first turn is R, the right side going up.
  await openLesson("magic");
  await settled();
  const from = await page.evaluate(() => window.__cube.screenOf(2 * 9 + 5)); // front side, middle row, right column
  const to = await page.evaluate(() => window.__cube.screenOf(2 * 9 + 2));
  const beforeDrag = await state();
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 });
  await page.mouse.move(to.x, to.y, { steps: 4 });
  await page.mouse.up();
  await settled();
  check("dragging a sticker of the right column upwards turns the right side up", (await state()) !== beforeDrag && (await lit()) === "U", await lit());
  await followLights();
  await get("lesson-done").waitFor();
  check("the magic four, six times over, leaves the cube solved", await page.evaluate(() => window.__cube.solved()));

  // A hint lights the way in a lesson where nothing is lit.
  await openLesson("undo");
  check("where the learner must find the way, nothing is lit", (await lit()) === null);
  for (let i = 0; i < 40 && !(await get("lesson-done").isVisible()); i += 1) {
    if (!(await lit())) {
      if (await get("lesson-hint").isEnabled()) await get("lesson-hint").click();
      await delay(300);
      continue;
    }
    await press(await lit());
    await delay(1300);
  }
  await get("lesson-done").waitFor();
  check("following the hints finishes the lesson, for one star", (await page.locator('[data-testid="lesson-done"] [data-stars]').first().getAttribute("data-stars")) === "1");

  // The teacher shows a step and hands the cube back as it was.
  await openLesson("two-place");
  const beforeDemo = await state();
  await get("lesson-demo").click();
  await page.waitForFunction(() => document.querySelector('[data-testid="cube-pad"]').dataset.locked === "true");
  await page.waitForFunction(() => !document.querySelector('[data-testid="cube-pad"]').dataset.locked, null, { timeout: 60_000 });
  check("the teacher shows the step and puts the cube back", (await state()) === beforeDemo);
  await shot("05-lesson-2x2");

  // A 4x4 lesson: turns of two layers have their own buttons.
  await openLesson("four-meet");
  check("a turn of two layers is lit on the two-layer buttons", (await lit()) === "Rw", await lit());
  await followLights();
  await get("lesson-done").waitFor();
  await shot("06-lesson-4x4");

  // ------------------------------------------------------------- practice
  await page.evaluate(() => window.__cubeApp.room("practice"));
  await get("cube-practice").waitFor();
  await page.locator('[data-size="2"]').click();
  await get("practice-mix").click();
  await page.waitForFunction(() => !window.__cube.solved());
  check("mixing gives a cube that is not solved, with the clock at rest", (await get("practice-clock").textContent()) === "0:00.0");
  for (let i = 0; i < 400 && (await get("cube-practice").getAttribute("data-status")) !== "done"; i += 1) {
    const move = await lit();
    if (!move) {
      await get("practice-hint").click();
      await delay(120);
      continue;
    }
    await press(move);
    await delay(40);
  }
  await get("practice-done").waitFor();
  let mine = await record();
  check("a 2x2 solved by following the coach counts, but sets no record", mine.sizes[2]?.solves === 1 && mine.sizes[2]?.clean === 0 && mine.sizes[2]?.best === null, JSON.stringify(mine.sizes));
  await shot("07-practice-helped");

  await get("practice-mix").click();
  await page.waitForFunction(() => !window.__cube.solved());
  const way = await page.evaluate(() => window.__cube.plan());
  for (const move of way) {
    await page.evaluate((turn) => window.__cube.input(turn), move);
  }
  await get("practice-done").waitFor();
  mine = await record();
  me = await profile();
  check("a 2x2 solved without hints sets a best time", mine.sizes[2]?.solves === 2 && mine.sizes[2]?.clean === 1 && mine.sizes[2]?.best > 0, JSON.stringify(mine.sizes));
  check("... and earns the badges for it", ["solve-2", "clean-2", "fast-2-60"].every((id) => me.badges[id]), Object.keys(me.badges).join(","));

  await page.locator('[data-size="4"]').click();
  await get("practice-mix").click();
  await page.waitForFunction(() => !window.__cube.solved());
  await get("practice-hint").click();
  check("on a mixed 4x4 the coach names the stage and pretends nothing", (await get("practice-tip").getAttribute("data-stage")) === "build");
  await shot("08-practice-4x4");

  // The big cubes and the puzzles that are not plain cubes: each can be put on the table, turned with its buttons, and mixed.
  const offered = await page.locator("[data-testid=practice-sizes] [data-size]").evaluateAll((buttons) => buttons.map((button) => button.dataset.size));
  check("the practice room offers every puzzle", offered.join() === "2,3,4,5,6,7,megaminx,square1,mirror", offered.join());
  for (const [id, moves] of [["7", ["2-3R", "3Uw", "4R"]], ["megaminx", ["R", "U", "DR"]], ["square1", ["T1", "/", "B1"]], ["mirror", ["R", "U"]]]) {
    await page.locator(`[data-size="${id}"]`).click();
    await page.waitForFunction(() => window.__cube.solved());
    const before = await state();
    for (const move of moves) {
      // The pad that has this button is chosen first, as a child would look for it.
      for (const tab of await page.locator('[data-testid="cube-pad"] [data-depth]').all()) {
        if (await page.locator(`[data-testid="cube-pad"] [data-move="${move}"]`).count()) break;
        await tab.click();
      }
      await press(move);
    }
    await settled();
    check(`${id}: its buttons turn it`, (await state()) !== before && !(await page.evaluate(() => window.__cube.solved())), (await state()).slice(0, 60));
    await get("practice-mix").click();
    await page.waitForFunction(() => !window.__cube.solved());
    await delay(600);
    // A picture of an empty canvas is a few hundred bytes; one with a puzzle on it is many thousands.
    const picture = await get("cube-canvas").screenshot({ timeout: 120_000 }).catch(() => Buffer.alloc(0));
    check(`${id}: it is drawn`, picture.length > 8000, `${picture.length} bytes`);
    await shot(`08-practice-${id}`);
  }
  await page.locator('[data-size="square1"]').click();
  await page.waitForFunction(() => window.__cube.solved());
  await press("T-1");
  const held = await state();
  await press("/");
  await settled();
  check("a Square-1 slash that would cut a corner is refused", (await state()) === held);

  // ---------------------------------------------------------------- exams
  await page.evaluate(() => window.__cubeApp.room("exams"));
  await get("cube-exams").waitFor();
  check("an examination for every level is on offer", (await page.locator("[data-exam]").count()) === LEVELS.length);
  await shot("09-exams");
  await page.locator('[data-exam="novice"]').click();
  check("a new player is asked for the name to put on the certificate", (await get("exam-name").inputValue()) === "");
  await get("exam-name").fill("Bé Na");
  await get("exam-begin").click();
  for (let task = 1; task <= 3; task += 1) {
    await page.locator(`[data-testid="cube-exam"][data-task="${task}"]`).waitFor();
    await delay(300);
    check(`examination task ${task}: nothing is lit`, (await lit()) === null);
    const written = await page.locator('[data-testid="cube-alg"] span').allTextContents();
    for (const move of written) {
      const quarter = move.replace("2", "");
      for (let n = 0; n < (move.includes("2") ? 2 : 1); n += 1) await type(quarter);
    }
  }
  await page.locator('[data-testid="cube-exam"][data-task="4"]').waitFor();
  await delay(300);
  for (const move of ["U'", "F'", "R'"]) await type(move);
  await page.locator('[data-testid="cube-exam"][data-phase="solve"]').waitFor();
  await delay(400);
  for (let i = 0; i < 6 && !(await page.evaluate(() => window.__cube.solved())); i += 1) {
    for (const move of ["R", "U", "R'", "U'"]) await type(move);
  }
  await get("exam-result").waitFor();
  check("the examination is passed", (await get("exam-result").getAttribute("data-passed")) === "yes");
  const grade = await get("cube-certificate").getAttribute("data-grade");
  const inked = await page.locator('[data-testid="cube-certificate"] canvas').evaluate((canvas) => {
    const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
    const seen = new Set();
    for (let i = 0; i < data.length; i += 4 * 997) seen.add(`${data[i] >> 4},${data[i + 1] >> 4},${data[i + 2] >> 4}`);
    return seen.size;
  });
  check("a certificate is drawn, with the player's grade", grade === "gold" && inked > 12, `${grade}, ${inked} shades`);
  await shot("10-certificate");
  mine = await record();
  me = await profile();
  check("the certificate, its badge and its points are kept", mine.certificates.novice?.grade === "gold" && mine.certificates.novice?.name === "Bé Na" && mine.attempts === 1 && Boolean(me.badges["cert-novice"]) && Boolean(me.badges["cert-gold"]), JSON.stringify(mine.certificates));

  // Saving the picture hands a PNG to the system.
  const saved = await Promise.all([
    app.evaluate(({ session }) => new Promise((resolve) => session.defaultSession.once("will-download", (event, item) => { const name = item.getFilename(); event.preventDefault(); resolve(name); }))),
    get("certificate-save").click(),
  ]).then(([name]) => name, () => null);
  check("the certificate can be saved as a picture", /^chung-chi-novice-gold\.png$/.test(saved ?? ""), saved);

  // Giving up is an attempt, and no certificate.
  await page.evaluate(() => window.__cubeApp.exam("two"));
  await get("exam-begin").click();
  await page.locator('[data-testid="cube-exam"][data-task="1"]').waitFor();
  // Too many turns without reaching the goal is a slip, and the task starts again.
  const taskStart = await state();
  for (let i = 0; i < 60; i += 1) await type(i % 2 ? "U'" : "U");
  await settled();
  check("a task that runs out of turns is a slip, and starts again", (await get("exam-slips").textContent()).includes("1/3") && (await state()) === taskStart, await get("exam-slips").textContent());
  await get("exam-exit").click();
  await get("exam-result").waitFor();
  mine = await record();
  check("giving up counts as an attempt and gives no certificate", (await get("exam-result").getAttribute("data-why")) === "left" && mine.attempts === 2 && !mine.certificates.two);

  // -------------------------------------------------------------- trophies
  await page.evaluate(() => window.__cubeApp.room("trophies"));
  await get("cube-trophies").waitFor();
  const earned = await page.locator("[data-badge][data-earned]").evaluateAll((badges) => badges.map((badge) => badge.dataset.badge));
  me = await profile();
  check("the trophy room shows every badge held, and the rest as still to earn", earned.length === Object.keys(me.badges).length && (await page.locator("[data-badge]").count()) > earned.length + 10, `${earned.length} of ${await page.locator("[data-badge]").count()}`);
  await page.locator('[data-certificate="novice"]').click();
  await get("cube-certificate").waitFor();
  check("the certificate can be looked at again", (await get("cube-certificate").getAttribute("data-exam")) === "novice");
  await get("trophies-name-input").fill("Na Na");
  await get("trophies-rename").click();
  check("the player can change their name", (await get("trophies-name").textContent()) === "Na Na");
  await shot("11-trophies");

  // ------------------------------------------------- the whole school
  // Every lesson can be finished with nothing but the buttons: the lit turn where one is lit, the hint where none is.
  if (!argv.includes("--quick")) {
    const only = option("--lessons")?.split(",");
    const all = (await page.evaluate(() => window.__cubeApp.lessons)).filter((id) => !only || only.includes(id));
    const stuck = [];
    for (const id of all) {
      await openLesson(id);
      const until = Date.now() + 240_000;
      let waited = 0;
      while (Date.now() < until && !(await get("lesson-done").isVisible())) {
        const move = await lit();
        if (move) {
          await press(move);
          waited = 0;
          continue;
        }
        const hint = get("lesson-hint");
        if (waited > 2 && (await hint.isEnabled().catch(() => false))) {
          await hint.click();
          waited = 0;
        }
        waited += 1;
        await delay(150);
      }
      if (!(await get("lesson-done").isVisible())) stuck.push(`${id} at step ${await step()}, waiting for ${await page.locator('[data-testid="cube-alg"] [data-next]').textContent().catch(() => "?")}`);
    }
    check(`all ${all.length} lessons can be finished with the buttons alone`, stuck.length === 0, stuck.join("; "));
    if (!only) {
      me = await profile();
      check("finishing them all earns the school's badges", all.every((id) => me.lessons[id] > 0) && ["school-all", ...LEVELS.map((level) => `level-${level}`)].every((id) => me.badges[id]), Object.keys(me.badges).join(","));
    }
  }

  // ------------------------------------------------- languages and voice
  await page.evaluate(() => window.__cubeApp.room("home"));
  await get("cube-home").waitFor();
  const vietnamese = await page.locator('[data-room="school"]').textContent();
  await get("cube-lang").click();
  const english = await page.locator('[data-room="school"]').textContent();
  check("the school speaks Vietnamese and English", /Học/.test(vietnamese) && /Learn/.test(english), `${vietnamese} / ${english}`);
  await shot("12-home-en");
  await get("cube-lang").click();

  if (!argv.includes("--no-voice")) {
    const clips = await page.evaluate(async () => {
      const out = [];
      for (const lang of ["vi", "en"]) {
        for (const id of ["lesson.pieces.intro", "lesson.pieces.s1", "lesson.pll-edges.s4", "say.hall", "say.done"]) {
          const response = await fetch(new URL(`voice/${lang}/${id}.mp3`, document.baseURI)).catch(() => null);
          const bytes = response?.ok ? (await response.arrayBuffer()).byteLength : 0;
          out.push(`${lang}/${id} ${bytes > 2000 ? "ok" : `missing (${response?.status})`}`);
        }
      }
      return out;
    });
    check("the teacher's recorded lines are in the app, in both languages", clips.every((line) => line.endsWith(" ok")), clips.filter((line) => !line.endsWith(" ok")).join(", "));
  }

  // --------------------------------------------------------------- restart
  await quit();
  await launch();
  me = await profile();
  mine = await record();
  check("everything is still there after the app is closed and opened again", me.name === "Na Na" && me.lessons.pieces === 3 && mine.certificates.novice?.grade === "gold" && mine.sizes[2]?.solves === 2, JSON.stringify({ name: me.name, points: me.points }));
  check("no page of the school threw an error", report.errors.length === 0, report.errors.slice(0, 3).join(" | "));
} catch (error) {
  check("the run reached its end", false, String(error.stack ?? error));
  await shot("failure");
} finally {
  await quit();
  report.summary = `${report.checks.filter((entry) => entry.pass).length}/${report.checks.length}`;
  writeFileSync(path.join(EVIDENCE, "report.json"), JSON.stringify(report, null, 2));
}
console.log(`\nThe cube school on ${report.platform}: ${report.summary}`);
process.exit(failures === 0 ? 0 : 1);

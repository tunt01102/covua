/**
 * Makes the pictures and short films of the README and the user guides.
 *
 *   node docs/media/make.mjs --app "<path to the installed .app or .exe>"
 *
 * Stills are taken from what the gates saw (desktop/evidence, so run the gates
 * first); the films are recorded from the app itself, driven as a player would.
 * Needs ffmpeg. Playwright comes from web/node_modules.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../..");
const EVIDENCE = path.join(ROOT, "desktop/evidence");
const { _electron } = createRequire(path.join(ROOT, "web/package.json"))("playwright");

const argv = process.argv.slice(2);
const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
const appPath = option("--app") ?? path.join(ROOT, "desktop/dist/mac-universal/Co Vua Chien Binh.app");
const EXECUTABLE = appPath.endsWith(".app") ? path.join(appPath, "Contents/MacOS", path.basename(appPath, ".app")) : appPath;
const only = option("--only")?.split(",");

const ffmpeg = (...args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });

// ---------------------------------------------------------------- stills
const STILLS = {
  "chess-menu": "suite-chess-menu.png",
  "chess-duel": "11-duel.png",
  "chess-lan": "04-host-in-game.png",
  "xiangqi-game": "xiangqi-darwin/02-game.png",
  "xiangqi-lesson": "xiangqi-darwin/06-lesson.png",
  "go-game": "go-darwin/02-game.png",
  "go-counting": "go-darwin/03-counting.png",
  "cube-home": "cube-darwin/01-home.png",
  "cube-school": "cube-darwin/02-school.png",
  "cube-lesson": "cube-darwin/03-lesson.png",
  "cube-practice": "cube-darwin/08-practice-4x4.png",
  "cube-exams": "cube-darwin/09-exams.png",
  "cube-certificate": "cube-darwin/10-certificate.png",
  "cube-trophies": "cube-darwin/11-trophies.png",
};
if (!only || only.includes("stills")) {
  for (const [name, source] of Object.entries(STILLS)) {
    const from = path.join(EVIDENCE, source);
    if (!existsSync(from)) {
      console.log(`missing ${source}: run the gates first`);
      continue;
    }
    ffmpeg("-i", from, "-vf", "scale=1280:-2:flags=lanczos", "-q:v", "4", path.join(HERE, `${name}.jpg`));
    console.log(`still ${name}.jpg`);
  }
}

// ----------------------------------------------------------------- films
/** Starts the app with a film running; `film(page, app)` plays the scene, and the film is cut and saved under `name`. */
async function record(name, game, film, { from = 0, seconds = 20 } = {}) {
  if (only && !only.includes(name)) return;
  const dir = mkdtempSync(path.join(os.tmpdir(), "covua-film-"));
  const env = { ...process.env, COVUA_GAME: game };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await _electron.launch({
    executablePath: EXECUTABLE,
    args: [`--user-data-dir=${mkdtempSync(path.join(os.tmpdir(), "covua-film-data-"))}`],
    env,
    recordVideo: { dir, size: { width: 1280, height: 800 } },
    timeout: 120_000,
  });
  const page = await app.firstWindow({ timeout: 120_000 });
  page.setDefaultTimeout(120_000);
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1280, 800));
  await page.waitForURL(/^app:/, { waitUntil: "commit" });
  const started = Date.now();
  let cut = from;
  try {
    // The scene may say where the part worth showing begins (seconds since the film started).
    cut = (await film(page, app, () => (Date.now() - started) / 1000)) ?? from;
  } finally {
    await app.close().catch(() => {});
  }
  const raw = readdirSync(dir).find((file) => file.endsWith(".webm"));
  if (!raw) throw new Error(`${name}: no film was written`);
  const source = path.join(dir, raw);
  const mp4 = path.join(HERE, `${name}.mp4`);
  ffmpeg("-ss", String(Math.max(0, cut)), "-t", String(seconds), "-i", source, "-vf", "scale=1280:-2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "27", "-preset", "slow", "-an", "-movflags", "+faststart", mp4);
  // A small animated picture as well: a README shows it in place, where a film is only a link.
  const palette = path.join(dir, "palette.png");
  const look = "fps=8,scale=640:-2:flags=lanczos";
  ffmpeg("-i", mp4, "-vf", `${look},palettegen=max_colors=96`, palette);
  ffmpeg("-i", mp4, "-i", palette, "-lavfi", `${look}[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=4`, path.join(HERE, `${name}.gif`));
  rmSync(dir, { recursive: true, force: true });
  console.log(`film ${name}.mp4 and ${name}.gif`);
}

/** Clicks past the opening until the menu of a board game is there. */
async function menu(page) {
  const ready = page.locator('[data-testid="menu-start"], [data-testid="cube-home"]').first();
  for (let i = 0; i < 80 && !(await ready.isVisible().catch(() => false)); i += 1) {
    await page.mouse.click(20, 400);
    await delay(700);
  }
  await ready.waitFor();
}
const litMove = (page) => page.evaluate(() => document.querySelector('[data-testid="cube-pad"] [data-lit]:not(:disabled)')?.dataset.move ?? null);

// One app, four games: from the chess menu to each of the others and back.
await record(
  "switch-games",
  "",
  async (page, app, clock) => {
    await menu(page);
    const begin = clock();
    await delay(1800);
    for (const id of ["xiangqi", "go", "cube"]) {
      await page.locator(`[data-testid="other-games"] [data-game="${id}"]`).hover();
      await delay(600);
      await page.locator(`[data-testid="other-games"] [data-game="${id}"]`).click();
      await page.waitForURL((url) => url.host !== "covua", { waitUntil: "commit" });
      await menu(page);
      await delay(2600);
      await page.locator('[data-testid="other-games"] [data-game="chess"]').click();
      await page.waitForURL((url) => url.host === "covua", { waitUntil: "commit" });
      await menu(page);
      await delay(1500);
    }
    return begin;
  },
  { seconds: 34 },
);

// Chess: a capture becomes a duel between two warriors.
await record(
  "chess-duel",
  "",
  async (page, app, clock) => {
    await page.goto(`${new URL("/", page.url()).href}?review=1&probe=1&quality=high&scenario=capture`);
    await page.waitForFunction(() => window.__kg?.combat && window.__kg.combat().ply >= 1, null, { timeout: 90_000 });
    const begin = clock() - 1.5;
    await page.waitForFunction(() => window.__kg.combat().lastBeatMs > 0, null, { timeout: 60_000 });
    await delay(2500);
    return begin;
  },
  { seconds: 14 },
);

// The cube school: a lesson with the lit turns, then a mixed 2x2 solved with the coach's hints.
await record(
  "cube-lesson",
  "cube",
  async (page, app, clock) => {
    await page.goto(`${new URL("/", page.url()).href}?probe=1`);
    await page.getByTestId("cube-home").waitFor();
    await page.evaluate(() => window.__cubeApp.lesson("magic"));
    await page.getByTestId("cube-lesson").waitFor();
    await delay(1200);
    const begin = clock();
    await delay(1500);
    for (let i = 0; i < 80 && !(await page.getByTestId("lesson-done").isVisible()); i += 1) {
      const move = await litMove(page);
      if (!move) {
        await delay(300);
        continue;
      }
      await page.locator(`[data-testid="cube-pad"] [data-move="${move}"]`).click();
      await delay(520);
    }
    await delay(2500);
    return begin;
  },
  { seconds: 24 },
);

await record(
  "cube-practice",
  "cube",
  async (page, app, clock) => {
    await page.goto(`${new URL("/", page.url()).href}?probe=1`);
    await page.getByTestId("cube-home").waitFor();
    await page.evaluate(() => window.__cubeApp.room("practice"));
    await page.getByTestId("cube-practice").waitFor();
    await page.locator('[data-size="2"]').click();
    await delay(800);
    const begin = clock();
    await delay(1000);
    await page.getByTestId("practice-mix").click();
    await delay(1500);
    for (let i = 0; i < 500 && (await page.getByTestId("cube-practice").getAttribute("data-status")) !== "done"; i += 1) {
      const move = await litMove(page);
      if (!move) {
        await page.getByTestId("practice-hint").click();
        await delay(500);
        continue;
      }
      await page.locator(`[data-testid="cube-pad"] [data-move="${move}"]`).click();
      await delay(230);
    }
    await delay(3000);
    // Show the end of it: the last turns and the reward.
    return Math.max(begin, clock() - 26);
  },
  { seconds: 26 },
);

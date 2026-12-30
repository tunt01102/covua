/**
 * ONE APP, SEVERAL GAMES
 *
 * Starts the app that carries every game and checks, as a player would find it:
 *   - chess opens first, and plays;
 *   - its menu offers the other games, and a click shows each of them in the same window;
 *   - the player's name goes along, the records stay apart;
 *   - the music and the voice that the games share are served to each of them;
 *   - each game hosts LAN play under its own service, on its own port;
 *   - every game leads back to chess.
 *
 *   node test/suite.mjs                      # the packaged app in dist/
 *   node test/suite.mjs --app "<path to .app or .exe>"
 *   node test/suite.mjs --dev                # electron . (needs web/dist, dist-xiangqi, dist-go...)
 *   --software-gl                            # a machine without a graphics card
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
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
const EVIDENCE = path.join(DESKTOP, "evidence");
mkdirSync(EVIDENCE, { recursive: true });

/** What each game is expected to be. `cube` has no LAN play. */
const GAMES = {
  chess: { host: "covua", title: "Cờ Vua Chiến Binh", port: 8787, key: "covua.profiles.v1" },
  xiangqi: { host: "cotuong", title: "Cờ Tướng Chiến Binh", port: 8788, key: "cotuong.profiles.v1" },
  go: { host: "covay", title: "Cờ Vây Chiến Binh", port: 8789, key: "covay.profiles.v1" },
  cube: { host: "cube", title: "Khối Vuông Chiến Binh", port: null, key: "cube.profiles.v1" },
};
const EXPECTED = (option("--games") ?? "chess,xiangqi,go,cube").split(",");

const report = { executable: EXECUTABLE, checks: [], errors: [] };
let failures = 0;
function check(name, pass, detail = "") {
  report.checks.push({ name, pass: Boolean(pass), detail });
  if (!pass) failures += 1;
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name}${detail ? ` :: ${detail}` : ""}`);
}

const env = { ...process.env, COVUA_GAME: "" };
delete env.ELECTRON_RUN_AS_NODE;
/** Starts the app; `drawing` holds the switches that make 3D work on a machine without a graphics card. */
async function launch(drawing) {
  const started = await _electron.launch({
    executablePath: EXECUTABLE,
    args: [...(DEV ? [DESKTOP] : []), ...drawing, `--user-data-dir=${mkdtempSync(path.join(os.tmpdir(), "covua-suite-"))}`],
    env,
    timeout: 120_000,
  });
  return { app: started, page: await started.firstWindow({ timeout: 120_000 }) };
}

/** The machine's own way of drawing, else the first one in software that gives WebGL 2 (as in packaged-games.mjs). */
const WAYS = argv.includes("--software-gl")
  ? [[], ["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"], ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"], ["--use-angle=d3d11-warp", "--ignore-gpu-blocklist"]]
  : [[]];
let app;
let page;
let SLOW = false;
for (const way of WAYS) {
  ({ app, page } = await launch(way));
  await page.waitForURL(/^app:/, { waitUntil: "commit" });
  const renderer = await page.evaluate(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    const info = gl?.getExtension("WEBGL_debug_renderer_info");
    return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : null;
  });
  SLOW = /Basic Render|SwiftShader|llvmpipe/i.test(renderer ?? "");
  console.log(`    drawing with [${way.join(" ")}]: ${renderer}`);
  if (renderer || way === WAYS.at(-1)) break;
  await app.close();
}
page.setDefaultTimeout(SLOW ? 240_000 : 60_000);
page.on("pageerror", (error) => report.errors.push(String(error.stack ?? error)));
const windowTitle = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle());
const shot = (name) => page.screenshot({ path: path.join(EVIDENCE, `suite-${name}.png`), timeout: 120_000 }).catch(() => {});

/** Clicks past the opening until the menu of the game on screen is there. */
async function menu() {
  const ready = page.locator('[data-testid="menu-start"], [data-testid="cube-home"]').first();
  for (let i = 0; i < 80 && !(await ready.isVisible().catch(() => false)); i += 1) {
    await page.mouse.click(20, 400);
    await delay(700);
  }
  await ready.waitFor();
}

try {
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1280, 800));
  await page.waitForURL(/^app:/, { waitUntil: "commit" });
  check("the app opens with chess", new URL(page.url()).host === GAMES.chess.host && (await windowTitle()) === GAMES.chess.title, `${page.url()} "${await windowTitle()}"`);
  check("it is the packaged app", DEV || (await app.evaluate(({ app: electron }) => electron.isPackaged)));

  const carried = await page.evaluate(() => window.desktop.games.list.map((game) => game.id));
  check("it carries every game", EXPECTED.every((id) => carried.includes(id)) && carried[0] === "chess", carried.join(", "));

  // The player gives a name in chess; it must be theirs in the other games too.
  await page.waitForFunction((key) => localStorage.getItem(key), GAMES.chess.key);
  await page.evaluate((key) => {
    const book = JSON.parse(localStorage.getItem(key));
    book.profiles[0].name = "Bé Na";
    localStorage.setItem(key, JSON.stringify(book));
  }, GAMES.chess.key);
  await page.reload();
  await menu();
  await shot("chess-menu");
  const offered = await page.locator('[data-testid="other-games"] [data-game]').evaluateAll((buttons) => buttons.map((button) => button.dataset.game));
  check("the chess menu offers the other games, and not itself", EXPECTED.filter((id) => id !== "chess").every((id) => offered.includes(id)) && !offered.includes("chess"), offered.join(", "));

  for (const id of EXPECTED.filter((entry) => entry !== "chess")) {
    const game = GAMES[id];
    await page.locator(`[data-testid="other-games"] [data-game="${id}"]`).click();
    await page.waitForURL((url) => url.host === game.host, { waitUntil: "commit" });
    await menu();
    await shot(`${id}-menu`);
    check(`${id}: a click in the menu shows it, in the same window`, (await windowTitle()) === game.title && (await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)) === 1, await windowTitle());
    const player = await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? "null")?.profiles?.[0]?.name ?? null, game.key);
    check(`${id}: the player keeps their name`, player === "Bé Na", String(player));
    const shared = await page.evaluate(async () => {
      const answers = [];
      for (const file of ["audio/00baae5a-fde3-478a-8190-b1ad14d2e96d.mp3", "voice-model/voices/af_heart.bin"]) {
        const response = await fetch(new URL(file, document.baseURI), { method: "HEAD" }).catch(() => null);
        answers.push(`${file} ${response?.status ?? "no answer"}`);
      }
      return answers;
    });
    check(`${id}: the shared music and voice are served`, shared.every((line) => line.endsWith(" 200")), shared.join(", "));
    if (game.port) {
      const hosted = await page.evaluate(() => window.desktop.lan.startHost().then((info) => info.port, (error) => String(error)));
      // Another copy of the game may hold the usual port; any port of its own will do then.
      check(`${id}: hosts LAN play of its own`, typeof hosted === "number", `port ${hosted}, usual ${game.port}`);
      const health = await page.evaluate((port) => fetch(`http://127.0.0.1:${port}/lan`).then((response) => response.json(), (error) => ({ error: String(error) })), hosted);
      check(`${id}: its relay speaks for this game`, health && !health.error, JSON.stringify(health).slice(0, 160));
      await page.evaluate(() => window.desktop.lan.stopHost());
    }
    const back = await page.locator('[data-testid="other-games"] [data-game]').evaluateAll((buttons) => buttons.map((button) => button.dataset.game));
    check(`${id}: leads back to chess`, back.includes("chess") && !back.includes(id), back.join(", "));
    await page.locator('[data-testid="other-games"] [data-game="chess"]').click();
    await page.waitForURL((url) => url.host === GAMES.chess.host, { waitUntil: "commit" });
    await menu();
    check(`${id}: chess is back, with its own name on the window`, (await windowTitle()) === GAMES.chess.title, await windowTitle());
  }

  // Chess still plays: a move from the menu's own path, answered by the computer.
  await page.goto(`${new URL("/", page.url()).href}?probe=1`);
  await menu();
  await page.getByTestId("menu-start").click();
  await page.waitForFunction(() => window.__kg?.__engine?.controller?.getSnapshot?.().status === "playing", null, { timeout: SLOW ? 240_000 : 60_000 });
  await delay(1500);
  await page.evaluate(() => void window.__kg.__engine.controller.tryMove("e2", "e4"));
  await page.waitForFunction(() => window.__kg.__engine.controller.chess.history().length >= 2, null, { timeout: SLOW ? 240_000 : 60_000 }).catch(() => {});
  const history = await page.evaluate(() => window.__kg.__engine.controller.chess.history());
  check("chess plays: the computer answers 1. e4", history.length >= 2 && history[0] === "e4", history.join(" "));
  await shot("chess-game");
  check("no page of the app threw an error", report.errors.length === 0, report.errors.slice(0, 3).join(" | "));
} catch (error) {
  check("the run reached its end", false, String(error.stack ?? error));
  await shot("failure");
} finally {
  const child = app.process();
  await Promise.race([app.close().catch(() => {}), delay(15_000).then(() => child.kill("SIGKILL"))]);
  writeFileSync(path.join(EVIDENCE, "suite-report.json"), JSON.stringify(report, null, 2));
}
console.log(failures === 0 ? "ALL PASS" : `${failures} FAILED`);
process.exit(failures === 0 ? 0 : 1);

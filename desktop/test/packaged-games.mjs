/**
 * PACKAGED GAME GATE for Cờ Tướng and Cờ Vây, on macOS and on Windows.
 *
 * Drives the real packaged app the way a player would and checks that it
 * starts, plays, teaches, runs a tournament, reviews a game, and seats two
 * copies of itself in one LAN game.
 *
 *   node test/packaged-games.mjs --game xiangqi
 *   node test/packaged-games.mjs --game go --app "C:\path\to\Co Vay Chien Binh.exe"
 *   node test/packaged-games.mjs --game go --dev        (electron . , not packaged)
 *
 * --slow treats this machine as one without a graphics card.
 * --lan runs only the network game. --minutes N gives up after N minutes (20).
 * --software-gl falls back to drawing in software, for build machines without a graphics card.
 *
 * Screenshots and a JSON report go to desktop/evidence/<game>-<platform>/.
 * Playwright comes from ../web/node_modules.
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.resolve(HERE, "..");
const WEB = path.resolve(DESKTOP, "../web");
const SERVER = path.resolve(DESKTOP, "../server");
const { _electron } = createRequire(path.join(WEB, "package.json"))("playwright");

const argv = process.argv.slice(2);
const option = (name) => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
const DEV = argv.includes("--dev");
const GAME = option("--game");

const GAMES = {
  xiangqi: {
    name: "Co Tuong Chien Binh",
    title: "Cờ Tướng Chiến Binh",
    // Red mates at once with the chariot.
    won: { fen: "4k4/1R7/9/9/9/9/9/9/9/R2K5 w - - 0 1", taps: ["a1", "a10"] },
    first: ["h3", "e3"],
    lesson: { id: "fork", steps: [["d7", "c9"], ["c9", "a10"]] },
    lan: [["h3", "e3"], ["h10", "g8"]],
    record: /FEN/,
    clip: "lesson.fork.s1",
  },
  go: {
    name: "Co Vay Chien Binh",
    title: "Cờ Vây Chiến Binh",
    // Every border is closed: both sides pass and the board is counted.
    won: { fen: "9 5XO2/5XO2/5XO2/5XO2/5XO2/5XO2/5XO2/5XO2/5XO2 b 7.5", taps: [] },
    first: ["E5"],
    lesson: { id: "ko", steps: [["F5"], ["E5"]] },
    lan: [["E5"], ["C3"]],
    record: /^\(;.*SZ\[9\].*;B\[ee\]/s,
    clip: "lesson.ko.s1",
  },
};
const spec = GAMES[GAME];
if (!spec) throw new Error(`--game is one of: ${Object.keys(GAMES).join(", ")}`);

const WINDOWS = process.platform === "win32";
// The games ship inside the one app (dist/, named after chess), which opens the game COVUA_GAME names.
const SUITE = "Co Vua Chien Binh";
const packagedApp = option("--app") ?? path.join(DESKTOP, "dist", WINDOWS ? `win-unpacked/${SUITE}.exe` : `mac-universal/${SUITE}.app`);
const devElectron = path.join(DESKTOP, "node_modules/electron/dist", WINDOWS ? "electron.exe" : "Electron.app/Contents/MacOS/Electron");
const EXECUTABLE = DEV ? devElectron : packagedApp.endsWith(".app") ? path.join(packagedApp, "Contents/MacOS", path.basename(packagedApp, ".app")) : packagedApp;
const EVIDENCE = path.join(DESKTOP, "evidence", `${GAME}-${process.platform}${DEV ? "-dev" : ""}`);
mkdirSync(EVIDENCE, { recursive: true });

const report = { game: GAME, platform: `${process.platform} ${process.arch}`, executable: EXECUTABLE, checks: [], errors: {} };
const check = (name, pass, detail = "") => {
  report.checks.push({ name, pass: Boolean(pass), detail });
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name}${detail ? ` :: ${detail}` : ""}`);
};

const running = [];
/** Extra switches the app is started with; findDrawing() fills them in on a machine without a graphics card. */
let drawing = [];
/** Drawing on the processor: a frame can take a second, and a second window starves the first. */
let slow = false;

/** Finds a way of drawing 3D that works here: the machine's own, else one done in software. */
async function findDrawing() {
  const ways = [
    [],
    ["--ignore-gpu-blocklist", "--enable-unsafe-swiftshader"],
    ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
    ["--use-angle=d3d11-warp", "--ignore-gpu-blocklist"],
  ];
  for (drawing of ways) {
    const one = await launch("drawing");
    const renderer = await one.page.evaluate(() => {
      const gl = document.createElement("canvas").getContext("webgl2");
      const info = gl?.getExtension("WEBGL_debug_renderer_info");
      return gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : null;
    });
    const features = await one.app.evaluate(({ app }) => app.getGPUFeatureStatus());
    running.splice(running.indexOf(one), 1);
    delete report.errors.drawing;
    await one.app.close();
    slow = argv.includes("--slow") || /Basic Render|SwiftShader|llvmpipe/i.test(renderer ?? "");
    if (renderer) return check("this machine can draw the board", true, `${renderer} ${drawing.join(" ")}`);
    console.log(`    no WebGL 2 with [${drawing.join(" ")}] :: ${JSON.stringify(features)}`);
  }
  check("this machine can draw the board", false, "no WebGL 2, with or without a graphics card");
  throw new Error("nothing further can be checked without 3D");
}

async function launch(label) {
  const env = { ...process.env, COVUA_GAME: GAME };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await _electron.launch({
    executablePath: EXECUTABLE,
    args: [...(DEV ? [DESKTOP] : []), ...drawing, `--user-data-dir=${mkdtempSync(path.join(os.tmpdir(), "covua-game-"))}`],
    env,
    timeout: 120_000,
  });
  const page = await app.firstWindow({ timeout: 120_000 });
  page.setDefaultTimeout(slow ? 240_000 : 60_000);
  const errors = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  page.on("pageerror", (error) => errors.push(String(error.stack ?? error)));
  report.errors[label] = errors;
  const warnings = [];
  page.on("console", (message) => message.text().startsWith("[ui]") && warnings.push(message.text()));
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setContentSize(1280, 800));
  await page.waitForURL(/^app:/, { waitUntil: "commit" });
  const root = new URL("/", page.url()).href;
  const get = (id) => page.getByTestId(id);
  const one = {
    label, app, page, get, errors, warnings,
    /** Opens a page of the game with the board's test handle on. */
    async open(query = "") {
      await page.goto(`${root}?probe=1${query}`);
      await page.waitForFunction(() => window.__stage, null, { timeout: slow ? 240_000 : 120_000 });
    },
    async menu() {
      for (let i = 0; i < 60 && !(await get("menu-start").isVisible().catch(() => false)); i += 1) {
        await page.mouse.click(20, 400);
        await delay(700);
      }
      await get("menu-start").waitFor();
    },
    async tap(points) {
      for (const point of points) {
        const spot = await page.evaluate((name) => window.__stage.screenOf(name), point);
        await page.mouse.move(spot.x, spot.y);
        await page.mouse.down();
        await page.mouse.up();
        await delay(400);
      }
    },
    /** How many moves the running game has: read from the board itself. */
    standing: () => page.evaluate(() => JSON.stringify(window.__stage.standing())),
    async changed(before, ms = 90_000) {
      const until = Date.now() + ms;
      while (Date.now() < until) {
        const now = await one.standing();
        if (now !== before) return now;
        await delay(250);
      }
      return null;
    },
    shot: (name) => page.screenshot({ path: path.join(EVIDENCE, `${name}.png`), timeout: 120_000 }),
  };
  running.push(one);
  return one;
}

async function main() {
  if (argv.includes("--software-gl")) await findDrawing();
  const me = await launch("player");
  if (!argv.includes("--lan")) await alone(me);
  if (slow) await againstScript(me);
  else await together(me);
  const noisy = Object.values(report.errors).flat().filter((line) => !/GL_INVALID|Security Warning/.test(line));
  check("no errors in either window", noisy.length === 0, noisy.slice(0, 3).join(" | "));
}

async function alone(me) {
  const { page, get } = me;

  // ---------------------------------------------------------------- the shell
  const facts = await page.evaluate(() => ({
    secure: isSecureContext,
    isolated: crossOriginIsolated,
    node: typeof window.require !== "undefined" || typeof window.process !== "undefined",
    lan: Object.keys(window.desktop?.lan ?? {}),
    host: location.host,
  }));
  const title = await me.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle());
  check("the window carries the game's name", title === spec.title, title);
  check("it is the packaged app", DEV || (await me.app.evaluate(({ app }) => app.isPackaged)));
  check("the page is isolated, so the engines may use threads, and has no Node access", facts.secure && facts.isolated && !facts.node, JSON.stringify(facts));
  check("LAN play is wired to the page", facts.lan.includes("startHost"), facts.lan.join(","));

  // ---------------------------------------------------------------- the voice
  const manifest = JSON.parse(readFileSync(path.join(WEB, "src", GAME, "voiceManifest.json"), "utf8"));
  const clips = Object.entries(manifest.clips).flatMap(([lang, all]) => Object.keys(all).map((id) => `/voice/${lang}/${id}.mp3`));
  const missing = await page.evaluate(async (urls) => {
    const out = [];
    for (const url of urls) if (!(await fetch(url, { headers: { Range: "bytes=0-99" } })).ok) out.push(url);
    return out;
  }, clips);
  check("every recorded line of the school is in the package", clips.length > 200 && missing.length === 0, `${clips.length} clips, ${missing.length} missing`);
  const seconds = await page.evaluate(async (url) => (await new AudioContext().decodeAudioData(await (await fetch(url)).arrayBuffer())).duration, `/voice/vi/${spec.clip}.mp3`);
  check("a Vietnamese line can be played", seconds > 1, `${seconds.toFixed(1)} s`);

  // ------------------------------------------------------------- a game
  await me.open();
  await me.menu();
  await me.shot("01-menu");
  await page.getByText("Chuyên gia", { exact: true }).first().click();
  await get("menu-start").click();
  await delay(3000);
  let before = await me.standing();
  await me.tap(spec.first);
  const mine = await me.changed(before);
  const reply = mine && (await me.changed(mine));
  check("the strongest level answers a move", Boolean(reply), reply ? "" : "no reply in 90 s");
  await delay(1500);
  await me.shot("02-game");
  const frames = await page.evaluate(() => new Promise((done) => {
    let count = 0;
    const from = performance.now();
    const step = () => (performance.now() - from > 5000 ? done((count / (performance.now() - from)) * 1000) : ((count += 1), requestAnimationFrame(step)));
    requestAnimationFrame(step);
  }));
  console.log(`    ${frames.toFixed(1)} frames a second, cores: ${os.availableParallelism()}`);

  // --------------------------------------------------- a game that ends
  await me.open(`&play=1&fen=${encodeURIComponent(spec.won.fen)}`);
  await delay(2500);
  if (GAME === "go") {
    await get("go-pass").click();
    await delay(500);
    for (let i = 0; i < 20 && !(await get("go-scoring").isVisible().catch(() => false)); i += 1) {
      if (await get("go-pass").isEnabled().catch(() => false)) await get("go-pass").click({ timeout: slow ? 30_000 : 2000 }).catch(() => {});
      await delay(1000);
    }
    await me.shot("03-counting");
    await get("go-accept").click();
  } else {
    await me.tap(spec.won.taps);
  }
  await get("game-over").waitFor();
  await delay(1500);
  await me.shot("04-game-over");
  check("a finished game shows its result", true, (await get("game-over").innerText()).split("\n").filter(Boolean).slice(0, 3).join(" / "));

  // ----------------------------------- two players here: taking back, the record
  await me.open();
  await me.menu();
  await page.getByText("Hai người", { exact: true }).first().click();
  await get("menu-start").click();
  await delay(4000);
  before = await me.standing();
  await me.tap(spec.lan[0]);
  await me.changed(before);
  await delay(2500);
  await page.locator("button:has(svg.lucide-scroll-text)").first().click();
  const kept = await me.app.evaluate(({ clipboard }) => clipboard.readText());
  await page.locator(".mc-ledger-tool:has(svg.lucide-copy)").first().click();
  let copied = "";
  for (let i = 0; i < 40 && !spec.record.test(copied); i += 1) {
    await delay(500);
    copied = await me.app.evaluate(({ clipboard }) => clipboard.readText());
  }
  await me.app.evaluate(({ clipboard }, old) => clipboard.writeText(old), kept); // whoever runs this keeps what they had copied
  const why = spec.record.test(copied) ? "" : ` (window in front: ${await page.evaluate(() => document.hasFocus())}; ${me.warnings.join(" | ")})`;
  check("the record can be copied", spec.record.test(copied), copied.replace(/\s+/g, " ").slice(0, 120) + why);
  await page.locator("button:has(svg.lucide-rotate-ccw), button:has(svg.lucide-undo-2)").first().click();
  await delay(1500);
  check("a move can be taken back", (await me.standing()) === before);

  // A graphics card that restarts (sleep, a driver update) takes the picture away for a moment.
  const before3d = await brightness(me);
  await page.evaluate(() => {
    const card = window.__stage.renderer.getContext().getExtension("WEBGL_lose_context");
    card.loseContext();
    setTimeout(() => card.restoreContext(), 1500);
  });
  await delay(6000);
  const after3d = await brightness(me);
  await me.shot("04a-after-losing-3d");
  const alike = before3d.every((value, i) => Math.abs(value - after3d[i]) < 12);
  check("the picture comes back after the graphics card restarts", alike, `${before3d.join(" ")} -> ${after3d.join(" ")}`);
  await me.tap(spec.lan[0]);
  check("and the game goes on", Boolean(await me.changed(before, 10_000)));

  // ------------------------------------------------------------- the showcase
  await me.open();
  await me.menu();
  await page.getByText("Trình diễn", { exact: true }).first().click();
  await get("menu-start").click();
  let shown = 0;
  for (let now = await me.standing(); shown < 4 && (now = await me.changed(now, 60_000)); ) shown += 1;
  await me.shot("04b-showcase");
  await get("demo-exit").click();
  await get("menu-start").waitFor();
  check("the showcase plays by itself and can be left", shown === 4, `${shown} moves seen`);

  // -------------------------------------------------------------- the school
  await me.open();
  await me.menu();
  await get("menu-school").click();
  await get(`lesson-${spec.lesson.id}`).click();
  await delay(2500);
  for (const answer of spec.lesson.steps) {
    await page.locator('[data-testid="lesson-panel"][data-stage="playing"]').waitFor({ timeout: 90_000 });
    await delay(800);
    await me.tap(answer);
    await page.locator('[data-testid="lesson-continue"]:enabled').click();
  }
  await get("lesson-done").waitFor();
  await delay(800);
  await me.shot("06-lesson");
  check("a lesson can be finished", true, (await get("lesson-congrats").innerText()).trim());
  await get("lesson-exit").or(get("lesson-back")).first().click();

  // ------------------------------------------------------------ a tournament
  await me.open();
  await me.menu();
  await get("menu-tournament").click();
  await get("tier-enter").first().click();
  await get("tournament-play").click();
  await get("tournament-banner").waitFor();
  // The learner may have either side: if nobody has moved after a while, the first move is ours.
  await delay(8000);
  before = await me.standing();
  await me.tap(spec.first);
  await me.changed(before, 5000);
  await page.locator("button:has(svg.lucide-flag)").first().click();
  await get("tournament-over").waitFor();
  await delay(1000);
  await me.shot("07-tournament-round");
  check("a tournament round is played and the table moves on", (await get("over-standing").count()) > 0, (await get("over-standing").first().innerText()).replace(/\n+/g, " / ").slice(0, 160));

  await get("over-review").click();
  await page.locator('[data-testid="review"][data-analysed="true"]').waitFor({ timeout: 180_000 });
  await me.shot("08-review");
  check("the review analyses the round", true, (await get("review-summary").innerText()).replace(/\n+/g, " / ").slice(0, 160));

}

/** How bright the window is, in a 4 by 3 grid. */
async function brightness(one) {
  const picture = (await one.page.screenshot({ timeout: 120_000 })).toString("base64");
  return one.page.evaluate(async (data) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: 4, height: 3 });
    const pen = canvas.getContext("2d");
    pen.imageSmoothingQuality = "high";
    pen.drawImage(await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob()), 0, 0, 4, 3);
    const { data: rgba } = pen.getImageData(0, 0, 4, 3);
    return Array.from({ length: 12 }, (_, i) => Math.round((rgba[i * 4] + rgba[i * 4 + 1] + rgba[i * 4 + 2]) / 3));
  }, picture);
}

/** Two copies of the app, one game over the network. */
async function together(me) {
  const { page, get } = me;
  const guest = await launch("guest");
  for (const [who, name] of [[me, "Chu Nha"], [guest, "Khach"]]) {
    await who.open();
    await who.menu();
    await who.page.locator('[data-testid="main-menu"] .mc-chip:has(svg.lucide-network), [data-testid="main-menu"] .mc-chip:has(svg.lucide-globe)').first().click();
    await who.get("menu-start").click();
    await who.get("lobby-tab-host").waitFor();
    await who.page.locator(".mc-input").first().fill(name);
  }
  await get("lobby-primary").click();
  await get("lan-host-addresses").waitFor();
  const address = (await page.locator('[data-testid="lan-host-addresses"] li').first().innerText()).trim();
  await me.shot("09-host");
  await guest.get("lobby-tab-join").click();
  await guest.get("lan-address-input").fill(address);
  await guest.get("lobby-primary").click();
  await Promise.all([get("lan-host-info").waitFor({ state: "detached" }), guest.get("lobby-tab-join").waitFor({ state: "detached" })]);
  check("a second copy joins by typing the host's address", true, address);
  await delay(4000);
  let same = await me.standing();
  // Either player may have drawn the first side: whoever moves changes both boards.
  for (const [index, points] of spec.lan.entries()) {
    const movers = index === 0 ? [me, guest] : [guest, me];
    let moved = null;
    for (const mover of movers) {
      await mover.tap(points);
      moved = await mover.changed(same, 4000);
      if (moved) break;
    }
    await delay(2500);
    let [here, there] = [await me.standing(), await guest.standing()];
    for (let i = 0; i < 30 && here !== there; i += 1) {
      await delay(1000);
      [here, there] = [await me.standing(), await guest.standing()];
    }
    check(`LAN move ${index + 1} appears on both screens`, moved && here === there && here !== same, points.join("-"));
    same = here;
  }
  await me.shot("10-lan-host");
  await guest.shot("11-lan-guest");

  // The game over the network must also be able to end, on both screens alike.
  const both = [me, guest];
  if (GAME === "go") {
    for (let passes = 0; passes < 2; passes += 1) {
      const mover = (await get("go-pass").isEnabled()) ? me : guest;
      await mover.get("go-pass").click();
      await delay(1500);
    }
    await Promise.all(both.map((one) => one.get("go-count").waitFor()));
    const count = async (one) => `${await one.get("go-count").getAttribute("data-black")}-${await one.get("go-count").getAttribute("data-white")}`;
    const alive = await count(me);
    await guest.tap(["C3"]);
    await delay(1500);
    const marked = [await count(me), await count(guest)];
    check("a stone marked dead by one player changes the count of both", marked[0] === marked[1] && marked[0] !== alive, `${alive} -> ${marked.join(" / ")}`);
    await me.shot("12-lan-counting");
    await get("go-accept").click();
    await delay(1500);
    check("one player alone cannot close the count", !(await get("game-over").isVisible().catch(() => false)));
    await guest.get("go-accept").click();
  } else {
    await guest.page.locator("button:has(svg.lucide-flag)").first().click();
  }
  await Promise.all(both.map((one) => one.get("game-over").waitFor()));
  await delay(1500);
  const ends = await Promise.all(both.map(async (one) => (await one.get("game-over").innerText()).split("\n").filter(Boolean).slice(0, 3).join(" / ")));
  check("a LAN game ends with the same result on both screens", ends[0] === ends[1], ends.join("  |  "));
  await guest.shot("13-lan-over");
}

/** The other player of a network game, without a window: speaks to a relay as the app does. */
async function scripted(url) {
  const { default: WebSocket } = await import(pathToFileURL(createRequire(path.join(SERVER, "package.json")).resolve("ws")).href);
  const socket = new WebSocket(url);
  const inbox = [];
  socket.on("message", (raw) => inbox.push(JSON.parse(raw.toString("utf8"))));
  await new Promise((resolve, reject) => socket.once("open", resolve).once("error", reject));
  return {
    send: (message) => socket.send(JSON.stringify(message)),
    move: (action) => socket.send(JSON.stringify({ t: "move", from: action, to: action, promotion: null })),
    close: () => socket.close(),
    async next(type) {
      for (let waited = 0; waited < 120_000; waited += 50) {
        const at = inbox.findIndex((message) => message.t === type);
        if (at >= 0) return inbox.splice(at, 1)[0];
        await delay(50);
      }
      throw new Error(`the scripted player got no "${type}", only: ${inbox.map((message) => `${message.t} ${message.code ?? ""}`).join(", ")}`);
    },
  };
}

/**
 * The network game where the processor does the drawing: two 3D windows starve each other there,
 * so the app plays a scripted player, once as the host and once as the guest.
 */
async function againstScript(me) {
  const { page, get } = me;
  const server = (file) => import(pathToFileURL(path.join(SERVER, file)).href);
  const [{ startRelay }, { rulesFor }, { PROTOCOL_VERSION: v }, { lanAddresses }] = await Promise.all(["relay.js", "boardRoom.js", "protocolConstants.js", "lanAddresses.js"].map(server));
  const first = GAME === "go" ? "b" : "w";
  const board = () => page.evaluate(() => window.__stage.controller.getSnapshot().fen);

  for (const role of ["host", "guest"]) {
    await me.open();
    await me.menu();
    await page.locator('[data-testid="main-menu"] .mc-chip:has(svg.lucide-network), [data-testid="main-menu"] .mc-chip:has(svg.lucide-globe)').first().click();
    await get("menu-start").click();
    await get("lobby-tab-host").waitFor();
    await page.locator(".mc-input").first().fill("May that");
    let relay = null;
    let other;
    let seated;
    if (role === "host") {
      await get("lobby-primary").click();
      const address = (await page.locator('[data-testid="lan-host-addresses"] li').first().innerText()).trim();
      await me.shot("09-host");
      // What the join screen does with a typed address: ask it for its open hall.
      let rooms = [];
      for (let i = 0; i < 60 && !rooms.length; i += 1) {
        rooms = (await (await fetch(`http://${address}/lan`)).json()).rooms;
        await delay(500);
      }
      other = await scripted(`ws://${address}`);
      other.send({ t: "join", v, name: "Script", code: rooms[0]?.code });
      seated = await other.next("seated");
      const cards = Object.entries(os.networkInterfaces()).map(([name, entries]) => `${name} ${entries.filter((entry) => entry.family === "IPv4").map((entry) => entry.address).join(" ")}`);
      check("the app hosts, and another player joins at the address it shows", true, `${address} of ${cards.join(", ")}`);
    } else {
      relay = await startRelay({ host: "0.0.0.0", port: 0, lanInfo: true, log: () => {}, rules: rulesFor(GAME) });
      other = await scripted(`ws://127.0.0.1:${relay.port}`);
      other.send({ t: "create", v, name: "Script", seat: first, clockMinutes: null, setup: GAME === "go" ? "9" : undefined });
      seated = await other.next("seated");
      const address = `${lanAddresses()[0].address}:${relay.port}`;
      await get("lobby-tab-join").click();
      await get("lan-address-input").fill(address);
      await get("lobby-primary").click();
      await get("lobby-tab-join").waitFor({ state: "detached" });
      check("the app joins another player's hall by its address", true, address);
    }
    await get("lobby-tab-host").waitFor({ state: "detached" });
    await delay(5000);

    for (const [index, points] of spec.lan.entries()) {
      const scriptMoves = (seated.color === first) === (index === 0);
      if (scriptMoves) other.move(points.join(""));
      else await me.tap(points);
      const { move } = await other.next("moved");
      let fen = await board();
      for (let i = 0; i < 60 && fen !== move.fen; i += 1) {
        await delay(500);
        fen = await board();
      }
      check(`as ${role}: ${scriptMoves ? "the other player's" : "the app's"} move ${points.join("-")} is on both boards`, fen === move.fen && move.from === points.join(""), fen === move.fen ? "" : `${fen} / ${move.fen}`);
      await delay(4000);
    }
    await me.shot(`10-lan-as-${role}`);

    if (GAME === "go") {
      for (let index = 0; index < 2; index += 1) {
        if ((seated.color === first) === (index === 0)) other.move("pass");
        else await get("go-pass").click();
        await other.next("moved");
      }
      await get("go-count").waitFor();
      other.move("mark C3");
      await other.next("moved");
      await delay(3000);
      await get("go-accept").click();
      await other.next("moved");
      other.move("accept");
    } else if (role === "host") other.send({ t: "resign" });
    else await page.locator("button:has(svg.lucide-flag)").first().click();
    const { result } = await other.next("over");
    await get("game-over").waitFor();
    await delay(2000);
    const text = (await get("game-over").innerText()).split("\n").filter(Boolean).slice(0, 3).join(" / ");
    const words = { b: "ĐEN THẮNG", w: GAME === "go" ? "TRẮNG THẮNG" : "ĐỎ THẮNG" }[result.winner];
    check(`as ${role}: the game ends for both with the same winner`, text.toUpperCase().includes(words), `${JSON.stringify(result)} | ${text}`);
    await me.shot(`13-lan-over-as-${role}`);
    other.close();
    await relay?.close();
  }
}

try {
  const limit = Number(option("--minutes") ?? 20);
  await Promise.race([main(), delay(limit * 60_000).then(() => Promise.reject(new Error(`not finished after ${limit} minutes: a window has stopped answering`)))]);
} catch (error) {
  check("the run reached its end", false, String(error?.stack ?? error).slice(0, 600));
  for (const one of running) {
    // A window that no longer answers must not keep the report from being written.
    const words = await Promise.race([one.page.evaluate(() => document.body.innerText).catch(String), delay(10_000).then(() => "(the window does not answer)")]);
    console.log(`    ${one.label} shows: ${words.replace(/\s+/g, " ").slice(0, 500)}`);
    // Hung or starved? A busy process says one, a whole machine at its limit the other.
    const state = one.app.evaluate(({ app, BrowserWindow }) => {
      const [window] = BrowserWindow.getAllWindows();
      return { visible: window?.isVisible(), focused: window?.isFocused(), cpu: app.getAppMetrics().map((part) => `${part.name ?? part.type} ${Math.round(part.cpu.percentCPUUsage)}%`) };
    });
    console.log(`    ${one.label} is: ${await Promise.race([state.then(JSON.stringify, String), delay(10_000).then(() => "(the main process does not answer either)")])}`);
    await Promise.race([one.shot(`failure-${one.label}`).catch(() => {}), delay(20_000)]);
  }
} finally {
  for (const one of running) {
    const child = one.app.process();
    await Promise.race([one.app.close().catch(() => {}), delay(15_000).then(() => child.kill("SIGKILL"))]);
  }
  const failed = report.checks.filter((entry) => !entry.pass).length;
  report.summary = `${report.checks.length - failed}/${report.checks.length} passed`;
  writeFileSync(path.join(EVIDENCE, "report.json"), JSON.stringify(report, null, 2));
  console.log(`\n${spec.name} on ${report.platform}: ${report.summary}`);
  process.exit(failed ? 1 : 0);
}

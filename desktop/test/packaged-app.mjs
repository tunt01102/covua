/**
 * PACKAGED APP GATE
 *
 * Launches the real .app (or, with --dev, the unpackaged Electron project)
 * with Playwright's Electron driver and gathers evidence that:
 *   - the game renders from app://covua on a HiDPI backing store
 *   - GLB models, audio (incl. Range), SPA routing and the AI Web Worker work
 *   - the renderer has no Node access and DevTools are off in production
 *   - "Host" opens a relay on 0.0.0.0 and advertises it over mDNS
 *   - a second instance discovers the host and joins with one click
 *   - a host with NO mDNS advertisement can be joined by typing IP:port
 *   - closing the lobby / quitting the app frees the port and withdraws mDNS
 *
 * Screenshots and a JSON report go to desktop/evidence/.
 *
 * Run (from desktop/):
 *   node test/packaged-app.mjs                       # dist/mac-universal/*.app
 *   node test/packaged-app.mjs --app "/path/to/Co Vua Chien Binh.app"
 *   node test/packaged-app.mjs --dev                 # electron . (no packaging)
 *
 * Playwright is taken from ../web/node_modules (already a dev dependency there).
 */

import { execFile, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

import WebSocket from "ws";

import { lanAddresses } from "../../server/lanAddresses.js";
import { startRelay } from "../../server/relay.js";
import { BLOCKED_LOG } from "../src/lan.js";

const run = promisify(execFile);
const HERE = path.dirname(fileURLToPath(import.meta.url));
const DESKTOP = path.resolve(HERE, "..");
const requireFromWeb = createRequire(path.resolve(DESKTOP, "../web/package.json"));
const { _electron } = requireFromWeb("playwright");

const argv = process.argv.slice(2);
const DEV = argv.includes("--dev");
const appArg = argv.includes("--app") ? argv[argv.indexOf("--app") + 1] : null;
const APP_BUNDLE = appArg ?? path.join(DESKTOP, "dist/mac-universal/Co Vua Chien Binh.app");
const EXECUTABLE = DEV
  ? path.join(DESKTOP, "node_modules/electron/dist/Electron.app/Contents/MacOS/Electron")
  : path.join(APP_BUNDLE, "Contents/MacOS/Co Vua Chien Binh");
const WEB_ROOT = DEV ? path.resolve(DESKTOP, "../web/dist") : path.join(APP_BUNDLE, "Contents/Resources/web");
const EVIDENCE = path.join(DESKTOP, "evidence");
mkdirSync(EVIDENCE, { recursive: true });

const report = { mode: DEV ? "dev" : "packaged", executable: EXECUTABLE, checks: [], facts: {} };
let failures = 0;

function check(name, pass, detail = "") {
  report.checks.push({ name, pass, detail });
  if (!pass) failures += 1;
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name}${detail ? ` :: ${detail}` : ""}`);
}

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function dnsSd(args, ms = 3000) {
  return new Promise((resolve) => {
    const child = spawn("dns-sd", args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (out += chunk));
    child.on("error", () => resolve(""));
    setTimeout(() => child.kill("SIGTERM"), ms);
    child.on("close", () => resolve(out));
  });
}

async function lsofListen(extra) {
  try {
    const { stdout } = await run("lsof", ["-nP", "-iTCP", "-sTCP:LISTEN", ...extra]);
    return stdout.trim();
  } catch {
    return "";
  }
}

const instances = [];

async function launch(label) {
  const userData = mkdtempSync(path.join(os.tmpdir(), `covua-${label}-`));
  const app = await _electron.launch({
    executablePath: EXECUTABLE,
    args: [...(DEV ? [DESKTOP] : []), `--user-data-dir=${userData}`],
    env: { ...process.env, COVUA_DEVTOOLS: "" },
  });
  const mainLog = [];
  app.process().stdout.on("data", (chunk) => mainLog.push(chunk.toString()));
  app.process().stderr.on("data", (chunk) => mainLog.push(chunk.toString()));
  const page = await app.firstWindow();
  const consoleLog = [];
  page.on("console", (message) => consoleLog.push(`${message.type()}: ${message.text()}`));
  page.on("pageerror", (error) => consoleLog.push(`pageerror: ${error.message}`));

  // Put the window on the sharpest display so the HiDPI check means something.
  const display = await app.evaluate(({ screen, BrowserWindow }, index) => {
    const displays = screen.getAllDisplays();
    const best = displays.reduce((a, b) => (b.scaleFactor > a.scaleFactor ? b : a));
    const window = BrowserWindow.getAllWindows()[0];
    const { x, y, width, height } = best.workArea;
    const w = Math.min(1280, width - 80);
    const h = Math.min(800, height - 80);
    window.setBounds({ x: x + 40 + index * 60, y: y + 40 + index * 40, width: w, height: h });
    return { scaleFactor: best.scaleFactor, displays: displays.map((d) => `${d.size.width}x${d.size.height}@${d.scaleFactor}x`) };
  }, instances.length);

  const instance = { label, app, page, mainLog, consoleLog, display, pid: app.process().pid };
  instances.push(instance);
  return instance;
}

/** The main menu panel (it carries both hooks; either is enough). */
const MENU = ':is([data-testid="main-menu"], .mc-menu)';

/** Skips the intro cinematic and waits for the main menu. */
async function reachMenu(page) {
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (await page.locator(MENU).first().isVisible().catch(() => false)) return;
    await page.mouse.click(200, 200).catch(() => {});
    await delay(700);
  }
  throw new Error("main menu never appeared");
}

/** Menu -> online lobby. Selectors avoid visible text (it will be localised). */
async function openLobby(page) {
  await reachMenu(page);
  await page.locator(`${MENU} .mc-chip:has(svg.lucide-network), ${MENU} .mc-chip:has(svg.lucide-globe)`).first().click();
  await page.locator(`[data-testid="menu-start"], ${MENU} .mc-btn-primary`).first().click();
  await page.locator('[data-testid="lobby-tab-host"]').waitFor({ timeout: 10_000 });
}

async function shot(instance, name) {
  const file = path.join(EVIDENCE, name);
  await instance.page.screenshot({ path: file });
  console.log(`    screenshot -> ${file}`);
}

async function main() {
  const lan = lanAddresses().find((entry) => !entry.tunnel);
  if (!lan) throw new Error("no LAN address - connect to Wi-Fi/Ethernet");

  // ================================================================ rendering
  const host = await launch("host");
  await host.page.waitForLoadState("load");
  const basics = await host.page.evaluate(() => ({
    href: location.href,
    secureContext: isSecureContext,
    devicePixelRatio,
    canvas: (() => {
      const canvas = document.querySelector("canvas");
      return canvas ? { css: `${canvas.clientWidth}x${canvas.clientHeight}`, backing: `${canvas.width}x${canvas.height}` } : null;
    })(),
    nodeLeak: typeof window.require !== "undefined" || typeof window.process !== "undefined",
    desktopApi: Object.keys(window.desktop?.lan ?? {}),
  }));
  const windowTitle = await host.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getTitle());
  const packaged = await host.app.evaluate(({ app }) => app.isPackaged);
  report.facts.basics = basics;
  report.facts.display = host.display;
  check("page is served from the custom protocol", basics.href === "app://covua/", basics.href);
  check("page is a secure context", basics.secureContext === true);
  check("window title is the Vietnamese name", windowTitle === "Cờ Vua Chiến Binh", windowTitle);
  check(`app.isPackaged is ${!DEV}`, packaged === !DEV);
  check("renderer has no Node globals (nodeIntegration off)", basics.nodeLeak === false);
  check("preload exposes window.desktop.lan", basics.desktopApi.includes("startHost") && basics.desktopApi.includes("probe"), basics.desktopApi.join(","));
  check(
    "HiDPI is honoured: devicePixelRatio matches the display",
    basics.devicePixelRatio === host.display.scaleFactor,
    `devicePixelRatio=${basics.devicePixelRatio}, display scaleFactor=${host.display.scaleFactor} (${host.display.displays.join(", ")})`,
  );
  if (host.display.scaleFactor < 2) console.log("    NOTE: no Retina display attached - sharpness could not be exercised");

  await reachMenu(host.page);
  await delay(1500);
  const canvasInfo = await host.page.evaluate(() => {
    const canvas = document.querySelector("canvas");
    return canvas ? { css: [canvas.clientWidth, canvas.clientHeight], backing: [canvas.width, canvas.height] } : null;
  });
  report.facts.canvas = canvasInfo;
  check("a WebGL canvas is on screen", Boolean(canvasInfo), JSON.stringify(canvasInfo));
  await shot(host, "01-menu.png");

  // ============================================================ assets/worker
  const files = walk(WEB_ROOT);
  const glb = files.filter((f) => f.endsWith(".glb")).sort((a, b) => statSync(b).size - statSync(a).size)[0];
  const audio = files.find((f) => /\.(mp3|ogg|wav|m4a)$/i.test(f));
  const worker = files.find((f) => /engine\.worker-.*\.js$/.test(f));
  const toUrl = (file) => "/" + path.relative(WEB_ROOT, file).split(path.sep).map(encodeURIComponent).join("/");
  report.facts.counts = { glb: files.filter((f) => f.endsWith(".glb")).length, audio: files.filter((f) => /\.(mp3|ogg|wav|m4a)$/i.test(f)).length };

  const assets = await host.page.evaluate(
    async ({ glbUrl, audioUrl, workerUrl }) => {
      const out = {};
      const model = await fetch(glbUrl);
      const bytes = new Uint8Array(await model.arrayBuffer());
      out.glb = { status: model.status, type: model.headers.get("content-type"), bytes: bytes.length, magic: String.fromCharCode(...bytes.slice(0, 4)) };
      const ranged = await fetch(audioUrl, { headers: { Range: "bytes=0-1023" } });
      out.audioRange = { status: ranged.status, contentRange: ranged.headers.get("content-range"), bytes: (await ranged.arrayBuffer()).byteLength };
      out.audioElement = await new Promise((resolve) => {
        const element = new Audio(audioUrl);
        element.preload = "auto";
        const timer = setTimeout(() => resolve({ ok: false, why: "timeout" }), 8000);
        element.addEventListener("canplaythrough", () => { clearTimeout(timer); resolve({ ok: true, duration: element.duration }); });
        element.addEventListener("error", () => { clearTimeout(timer); resolve({ ok: false, why: `MediaError ${element.error?.code}` }); });
      });
      const decoded = await new AudioContext().decodeAudioData(await (await fetch(audioUrl)).arrayBuffer());
      out.audioDecoded = { seconds: decoded.duration, channels: decoded.numberOfChannels };
      const missing = await fetch("/models/__missing__.glb");
      out.missingAsset = missing.status;
      const deep = await fetch("/some/deep/route");
      out.deepLink = { status: deep.status, type: deep.headers.get("content-type") };
      const escape = await fetch("/..%2f..%2f..%2fetc%2fpasswd");
      out.traversal = { status: escape.status, type: escape.headers.get("content-type"), leaked: (await escape.text()).includes("root:") };
      // The real built AI worker, loaded exactly as the game loads it.
      out.worker = await new Promise((resolve) => {
        const started = performance.now();
        const engine = new Worker(workerUrl, { type: "module" });
        const timer = setTimeout(() => resolve({ ok: false, why: "timeout" }), 20_000);
        engine.onerror = (event) => { clearTimeout(timer); resolve({ ok: false, why: event.message }); };
        engine.onmessage = (event) => { clearTimeout(timer); engine.terminate(); resolve({ ok: true, ms: Math.round(performance.now() - started), reply: event.data }); };
        // Both request shapes the worker has had: `difficulty` (original) and
        // `level` (five-level AI). The unused one is ignored.
        engine.postMessage({
          id: 7,
          fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1",
          difficulty: "medium",
          level: { depth: 3, budgetMs: 700, quiescence: false, blunder: 0 },
        });
      });
      return out;
    },
    { glbUrl: toUrl(glb), audioUrl: toUrl(audio), workerUrl: toUrl(worker) },
  );
  report.facts.assets = { glbFile: toUrl(glb), audioFile: toUrl(audio), workerFile: toUrl(worker), ...assets };
  check("GLB model loads over app:// with the right bytes", assets.glb.status === 200 && assets.glb.magic === "glTF" && assets.glb.bytes === statSync(glb).size, `${toUrl(glb)} ${assets.glb.bytes} bytes, ${assets.glb.type}, magic "${assets.glb.magic}"`);
  check("audio answers a Range request with 206", assets.audioRange.status === 206 && assets.audioRange.bytes === 1024, `${toUrl(audio)} ${assets.audioRange.contentRange}`);
  check("an <audio> element can play it through", assets.audioElement.ok === true, JSON.stringify(assets.audioElement));
  check("Web Audio decodes it", assets.audioDecoded.seconds > 0, `${assets.audioDecoded.seconds.toFixed(2)}s, ${assets.audioDecoded.channels}ch`);
  check("a missing asset is a 404, not index.html", assets.missingAsset === 404, String(assets.missingAsset));
  check("an unknown route falls back to index.html", assets.deepLink.status === 200 && assets.deepLink.type.startsWith("text/html"), JSON.stringify(assets.deepLink));
  check("path traversal cannot leave the game folder", assets.traversal.leaked === false, JSON.stringify(assets.traversal));
  check(
    "the AI Web Worker loads and replies with a move",
    assets.worker.ok === true && assets.worker.reply?.id === 7 && /^[a-h][1-8]$/.test(assets.worker.reply?.from ?? ""),
    JSON.stringify(assets.worker),
  );

  // Real navigation to a deep link: BrowserRouter must take over (reload-safe).
  await host.page.goto("app://covua/khong/ton/tai");
  await host.page.waitForLoadState("load");
  const notFound = await host.page.evaluate(() => ({ path: location.pathname, text: document.body.innerText.slice(0, 80).replace(/\s+/g, " ") }));
  check("navigating to a deep link boots the SPA (react-router NotFound)", notFound.path === "/khong/ton/tai" && notFound.text.length > 0, JSON.stringify(notFound));
  await host.page.goto("app://covua/");

  const devtools = await host.app.evaluate(({ BrowserWindow }) => {
    const contents = BrowserWindow.getAllWindows()[0].webContents;
    contents.openDevTools();
    return new Promise((resolve) => setTimeout(() => resolve(contents.isDevToolsOpened()), 800));
  });
  if (DEV) console.log(`    (dev build: DevTools allowed, opened=${devtools})`);
  else check("DevTools cannot be opened in the packaged app", devtools === false);
  const menu = await host.app.evaluate(({ Menu }) =>
    Menu.getApplicationMenu().items.map((item) => `${item.label}: ${item.submenu.items.map((sub) => sub.role || sub.label || "-").join(",")}`),
  );
  report.facts.menu = menu;
  check("menu has no reload/DevTools entries in production", DEV || !menu.join("|").toLowerCase().includes("devtools") && !menu.join("|").toLowerCase().includes("reload"), menu.join(" | "));

  // The game's own fullscreen button uses the HTML fullscreen API.
  const fullscreen = await host.page.evaluate(async () => {
    try {
      // A request the window server never answers must fail this check, not hang the whole run.
      const answered = await Promise.race([
        document.documentElement.requestFullscreen().then(() => true),
        new Promise((resolve) => setTimeout(() => resolve(false), 20000)),
      ]);
      if (!answered) return "no answer to requestFullscreen() within 20 s";
      const on = document.fullscreenElement !== null;
      // Leaving is given the same patience; whether it was entered is what is being checked.
      await Promise.race([document.exitFullscreen(), new Promise((resolve) => setTimeout(resolve, 20000))]);
      return on ? "entered" : "no fullscreen element";
    } catch (error) {
      return `rejected: ${error?.message ?? error}`;
    }
  });
  check("the page may enter fullscreen (HTML fullscreen API)", fullscreen === "entered", fullscreen);
  await delay(1500);

  // ================================================================= hosting
  await openLobby(host.page);
  await host.page.locator(".mc-input").first().fill("Chu Nha");
  await host.page.locator('[data-testid="lobby-primary"]').click();
  await host.page.locator('[data-testid="lan-host-addresses"]').waitFor({ timeout: 15_000 });
  const shown = (await host.page.locator('[data-testid="lan-host-addresses"] li').allInnerTexts()).map((t) => t.trim());
  const port = Number(shown[0].split(":")[1]);
  report.facts.hostScreenAddresses = shown;
  check("host screen shows this machine's LAN IP and port", shown[0].startsWith(`${lan.address}:`) && port > 0, shown.join(" | "));
  await delay(1500);
  await shot(host, "02-host-waiting.png");

  const lsofHost = await lsofListen(["-a", "-p", String(host.pid)]);
  report.facts.lsofHosting = lsofHost;
  console.log(lsofHost.split("\n").map((line) => `    lsof> ${line}`).join("\n"));
  check("hosting opens a listening socket on all interfaces (0.0.0.0)", lsofHost.includes(`TCP *:${port} (LISTEN)`), `pid ${host.pid}`);

  // The lobby's copy button must reach the system clipboard.
  await host.app.evaluate(({ clipboard }) => clipboard.writeText("(empty)"));
  await host.page.locator("button:has(svg.lucide-copy)").click();
  await delay(600);
  const copiedText = await host.app.evaluate(({ clipboard }) => clipboard.readText());
  check('"Copy address" puts IP:port on the clipboard', copiedText === shown[0], copiedText);

  // macOS Local Network privacy: without the player's "Allow", every mDNS
  // packet the app sends is dropped. That is a permission on THIS machine, not
  // a code path, so say so plainly instead of timing out below.
  await delay(1500);
  const blocked = host.mainLog.join("").includes(BLOCKED_LOG);
  report.facts.localNetworkBlocked = blocked;
  check(
    "macOS Local Network permission is granted to the app under test",
    !blocked,
    blocked
      ? "BLOCKED - mDNS checks below are NOT VERIFIED. Allow the app in System Settings > Privacy & Security > Local Network (or click Allow on the prompt) and re-run."
      : "granted",
  );

  let advertised = false;
  if (blocked) {
    const warning = await host.page.locator('[data-testid="lan-warning"]').innerText().catch(() => "");
    check("the host screen tells the player the network is blocked", warning.length > 20, warning);
    await shot(host, "02b-host-blocked-warning.png");
  } else {
    const browse = await dnsSd(["-B", "_covua-chess._tcp", "local."]);
    report.facts.dnsSdBrowse = browse;
    console.log(browse.trim().split("\n").map((line) => `    dns-sd -B> ${line}`).join("\n"));
    const instanceName = /_covua-chess\._tcp\.\s+(.+?)\s*$/m.exec(browse.split("\n").find((line) => /\sAdd\s/.test(line)) ?? "")?.[1];
    advertised = Boolean(instanceName);
    check("dns-sd -B sees the mDNS service", advertised && instanceName.startsWith("Chu Nha @"), instanceName ?? "not found");
    if (instanceName) {
      const lookup = await dnsSd(["-L", instanceName, "_covua-chess._tcp", "local."]);
      report.facts.dnsSdLookup = lookup;
      console.log(lookup.trim().split("\n").map((line) => `    dns-sd -L> ${line}`).join("\n"));
      check("dns-sd -L resolves port and TXT (code, name, v)", lookup.includes(`:${port}`) && /code=\w{5}/.test(lookup) && lookup.includes("name=Chu\\ Nha"), lookup.trim().split("\n").pop().trim());
    }
  }

  // ---- closing the lobby while waiting must stop hosting
  await host.page.locator('[data-testid="lobby-close"]').click();
  await delay(2000);
  const lsofAfterClose = await lsofListen(["-a", "-p", String(host.pid)]);
  check("closing the lobby stops the relay", !lsofAfterClose.includes(`*:${port}`), lsofAfterClose.split("\n").pop() || "no listening sockets");
  if (advertised) {
    const browseAfterClose = await dnsSd(["-B", "_covua-chess._tcp", "local."], 2000);
    check("closing the lobby withdraws the mDNS service", !/\sAdd\s/.test(browseAfterClose), browseAfterClose.trim().split("\n").pop() || "no services");
  }

  // ---- host again for the join test
  await openLobby(host.page);
  await host.page.locator('[data-testid="lobby-primary"]').click();
  await host.page.locator('[data-testid="lan-host-addresses"]').waitFor({ timeout: 15_000 });

  // ================================================== join (second instance)
  const guest = await launch("guest");
  await guest.page.waitForLoadState("load");
  await openLobby(guest.page);
  await guest.page.locator(".mc-input").first().fill("Khach");
  await guest.page.locator('[data-testid="lobby-tab-join"]').click();
  if (!blocked) {
    const item = guest.page.locator('[data-testid="lan-host-item"]').first();
    await item.waitFor({ timeout: 20_000 });
    const itemText = (await item.innerText()).replace(/\s+/g, " ");
    check("the joiner's list shows the discovered host live", itemText.toLowerCase().includes("chu nha") && itemText.includes(`${lan.address}:`), itemText);
    await delay(500);
    await shot(guest, "03-join-discovered.png");
    await item.click();
  } else {
    // Discovery is blocked on this machine; the typed-address fallback still
    // has to connect the two app instances through the LAN address.
    await guest.page.locator('[data-testid="lan-address-input"]').fill(`${lan.address}:${port}`);
    await delay(500);
    await shot(guest, "03-join-typed-address-while-blocked.png");
    await guest.page.locator('[data-testid="lobby-primary"]').click();
  }

  // Both lobbies hand over to the board once the relay seats two players.
  await Promise.all([
    host.page.locator('[data-testid="lan-host-info"]').waitFor({ state: "detached", timeout: 20_000 }),
    guest.page.locator('[data-testid="lobby-tab-join"]').waitFor({ state: "detached", timeout: 20_000 }),
  ]);
  const joinedLine = host.mainLog.join("").split("\n").filter((line) => line.includes("[room]")).slice(-2).join(" / ");
  check(
    blocked ? "typing the host's LAN address seats both app instances" : "one click on the discovered host seats both players",
    /joined as [wb]/.test(joinedLine),
    joinedLine,
  );
  await delay(4000);
  await shot(host, "04-host-in-game.png");
  await shot(guest, "05-guest-in-game.png");
  if (advertised) {
    const afterStart = await dnsSd(["-B", "_covua-chess._tcp", "local."], 2000);
    check("a full hall stops being advertised", !/\sAdd\s/.test(afterStart), afterStart.trim().split("\n").pop() || "no services");
  }
  const stillListening = await lsofListen(["-a", "-p", String(host.pid)]);
  check("the relay keeps running during the game", stillListening.includes(`*:${port}`));

  // ================================================================ app quit
  await guest.app.close();
  await host.app.close();
  await delay(500);
  const lsofAfterQuit = await lsofListen([`-iTCP:${port}`]);
  report.facts.lsofAfterQuit = lsofAfterQuit || "(nothing listening)";
  check("quitting the host frees the port", lsofAfterQuit === "", lsofAfterQuit || `nothing listening on ${port}`);

  // ============================================== join by typed IP (no mDNS)
  // A relay with a waiting room but NO advertisement = "mDNS is blocked".
  const silent = await startRelay({ host: "0.0.0.0", port: 0, lanInfo: true, log: () => {} });
  const creator = new WebSocket(`ws://127.0.0.1:${silent.port}`);
  const frames = [];
  creator.on("message", (raw) => frames.push(JSON.parse(raw.toString("utf8"))));
  await new Promise((resolve) => creator.once("open", resolve));
  creator.send(JSON.stringify({ t: "create", v: 1, name: "Im Lang", seat: "w", clockMinutes: null }));

  const typist = await launch("typist");
  await typist.page.waitForLoadState("load");
  await openLobby(typist.page);
  await typist.page.locator('[data-testid="lobby-tab-join"]').click();
  await typist.page.locator('[data-testid="lan-address-input"]').fill(`${lan.address}:9`);
  await typist.page.locator('[data-testid="lobby-primary"]').click();
  await typist.page.locator(".mc-panel-foot p").first().waitFor({ timeout: 10_000 });
  const errorText = await typist.page.locator(".mc-panel-foot p").first().innerText();
  check("a wrong address shows an error instead of spinning", errorText.length > 10, errorText);
  await typist.page.locator('[data-testid="lan-address-input"]').fill(`${lan.address}:${silent.port}`);
  await shot(typist, "06-join-manual-address.png");
  await typist.page.locator('[data-testid="lobby-primary"]').click();
  await typist.page.locator('[data-testid="lobby-tab-join"]').waitFor({ state: "detached", timeout: 20_000 });
  for (let i = 0; i < 40 && !frames.some((f) => f.t === "peer" && f.event === "joined"); i += 1) await delay(100);
  const joined = frames.find((f) => f.t === "peer" && f.event === "joined");
  check("typing IP:port joins a host that mDNS never announced", Boolean(joined), JSON.stringify(joined ?? frames.map((f) => f.t)));
  await delay(3000);
  await shot(typist, "07-joined-by-address.png");
  creator.terminate();
  await typist.app.close();
  await silent.close();
}

try {
  await main();
} catch (error) {
  check("suite ran to completion", false, error?.stack ?? String(error));
  for (const instance of instances) {
    await instance.page.screenshot({ path: path.join(EVIDENCE, `failure-${instance.label}.png`) }).catch(() => {});
  }
} finally {
  for (const instance of instances) {
    report.facts[`mainLog:${instance.label}`] = instance.mainLog.join("").split("\n").filter(Boolean);
    report.facts[`rendererErrors:${instance.label}`] = instance.consoleLog.filter((line) => /^(error|pageerror)/.test(line)).slice(0, 20);
    await instance.app.close().catch(() => {});
  }
  const passed = report.checks.filter((entry) => entry.pass).length;
  report.summary = `${passed}/${report.checks.length} passed, ${failures} failed`;
  writeFileSync(path.join(EVIDENCE, `report-${report.mode}.json`), JSON.stringify(report, null, 2));
  console.log(`\nAPP GATE (${report.mode}): ${report.summary}`);
  console.log(`report -> ${path.join(EVIDENCE, `report-${report.mode}.json`)}`);
  process.exit(failures === 0 ? 0 : 1);
}

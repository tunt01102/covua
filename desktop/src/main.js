// Cờ Vua Chiến Binh - Electron main process.
//
// Responsibilities:
//   1. Serve the built web games, each over its own origin: app://covua for
//      chess, app://cotuong, app://covay... (see staticProtocol.js, products.js).
//      Chess opens first; the page asks for another game through the preload.
//   2. Own the window and the macOS menu.
//   3. Host / discover same-Wi-Fi games (see lan.js) and expose that to the
//      renderer through the contextIsolated preload (window.desktop.lan).

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { BrowserWindow, Menu, app, ipcMain, protocol, session, shell } from "electron";

import { LanService } from "./lan.js";
import { PRODUCTS, productOf, productOfHost, resourceFolder } from "./products.js";
import { synthNamedLine } from "./voice.js";
import {
  APP_SCHEME,
  APP_SCHEME_PRIVILEGES,
  createStaticHandler,
} from "./staticProtocol.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** A package that names its game (`boardGame`) carries that game alone. */
const PACKAGED_GAME = app.isPackaged ? JSON.parse(readFileSync(path.join(app.getAppPath(), "package.json"), "utf8")).boardGame : undefined;
const ALONE = Boolean(PACKAGED_GAME);
/** The game the window opens with: chess, unless `COVUA_GAME=go` asks for another (development and the gates). */
const FIRST = productOf(ALONE ? PACKAGED_GAME : process.env.COVUA_GAME);
/** The app's own name: that of chess, the main game, when it carries several. */
const DISPLAY_NAME = ALONE ? FIRST.displayName : PRODUCTS.chess.displayName;
const originOf = (product) => `${APP_SCHEME}://${product.host}`;

/** Developer conveniences: always in `electron .`, opt-in for a packaged app. */
const DEVTOOLS = !app.isPackaged || process.env.COVUA_DEVTOOLS === "1";

// Packaged: web/dist is copied to Contents/Resources/web, and ../server/*.js
// is copied into the asar as /server (see electron-builder.yml).
function webRootOf(product) {
  if (process.env.COVUA_WEB_ROOT && product === FIRST) return path.resolve(process.env.COVUA_WEB_ROOT);
  return app.isPackaged
    ? path.join(process.resourcesPath, resourceFolder(product, ALONE))
    : path.resolve(HERE, "../../web", product.webDist);
}
/** The games this app can show: every one whose files it carries. */
const GAMES = (ALONE ? [FIRST] : Object.values(PRODUCTS)).filter(
  (product) => product === FIRST || existsSync(path.join(webRootOf(product), "index.html")),
);
const SERVER_DIR = app.isPackaged ? path.resolve(HERE, "../server") : path.resolve(HERE, "../../server");

/** Top-level folders of a game's files that are the same in every game. */
const SHARED_FOLDERS = ["audio", "voice-model"];

protocol.registerSchemesAsPrivileged([APP_SCHEME_PRIVILEGES]);

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** One LAN service per game, made when its page first asks: each has its own rules, mDNS type and port. */
/** @type {Map<string, Promise<LanService>>} */
const lans = new Map();

function log(line) {
  console.log(line);
}

// ------------------------------------------------------------------------ LAN

async function createLanService(PRODUCT) {
  const load = (file) => import(pathToFileURL(path.join(SERVER_DIR, file)).href);
  const [{ startRelay }, { lanAddresses }, { PROTOCOL_VERSION }, rules, bonjourModule] = await Promise.all([
    load("relay.js"),
    load("lanAddresses.js"),
    load("protocolConstants.js"),
    // Chess is the relay's own game; its package does not carry the others' rules.
    PRODUCT.id === "chess" ? undefined : load("boardRoom.js").then(({ rulesFor }) => rulesFor(PRODUCT.id)),
    import("bonjour-service"),
  ]);
  const Bonjour = bonjourModule.Bonjour ?? bonjourModule.default?.Bonjour ?? bonjourModule.default;
  return new LanService({
    startRelay: (options) => startRelay({ ...options, rules }),
    lanAddresses,
    protocolVersion: PROTOCOL_VERSION,
    serviceType: PRODUCT.serviceType,
    defaultPort: PRODUCT.port,
    createBonjour: (options, onError) => new Bonjour(options, onError),
    log,
  });
}

function lanOf(product) {
  if (!product.serviceType) return Promise.reject(new Error(`${product.id} has no LAN play`));
  if (!lans.has(product.id)) lans.set(product.id, createLanService(product));
  return lans.get(product.id);
}

/** Closes every relay and withdraws every advertisement. */
async function disposeLans() {
  const open = [...lans.values()];
  await Promise.all(open.map((service) => service.then((lan) => lan.dispose()).catch(() => {})));
}

/**
 * The game a URL belongs to, or null for anything outside the app. Node's
 * `URL.origin` is "null" for custom schemes, so compare scheme and host instead.
 */
function gameOfUrl(value) {
  try {
    const url = new URL(value);
    const product = url.protocol === `${APP_SCHEME}:` ? productOfHost(url.host) : null;
    return product && GAMES.includes(product) ? product : null;
  } catch {
    return null;
  }
}

function isAppUrl(value) {
  return gameOfUrl(value) !== null;
}

function isTrustedSender(event) {
  const frame = event.senderFrame;
  if (!frame || !mainWindow || event.sender !== mainWindow.webContents) return false;
  return isAppUrl(frame.url);
}

function registerLanIpc() {
  const handle = (channel, fn) => {
    ipcMain.handle(channel, async (event, payload) => {
      if (!isTrustedSender(event)) throw new Error("Blocked: untrusted sender.");
      // The page's own address says which game is asking.
      const lan = await lanOf(gameOfUrl(event.senderFrame.url)).catch((error) => {
        console.error("[desktop] LAN play could not be initialised", error);
        return null;
      });
      if (!lan) throw new Error("LAN play is unavailable.");
      return fn(lan, payload, event);
    });
  };

  handle("lan:startHost", (lan) => lan.startHost());
  handle("lan:announce", (lan, room) => lan.announce(room ?? {}));
  handle("lan:unannounce", (lan) => lan.unannounce());
  handle("lan:stopHost", (lan) => lan.stopHost());
  handle("lan:startBrowse", (lan, _payload, event) =>
    lan.startBrowse((hosts) => {
      if (!event.sender.isDestroyed()) event.sender.send("lan:hosts", hosts);
    }),
  );
  handle("lan:stopBrowse", (lan) => lan.stopBrowse());
  handle("lan:probe", (lan, address) => lan.probe(address));
  handle("lan:checkLocalNetwork", (lan) => lan.checkLocalNetwork());
}

/** Lets a page list the app's games and open another one in the same window. */
function registerGamesIpc() {
  ipcMain.on("games:list", (event) => {
    event.returnValue = isTrustedSender(event) ? GAMES.map(({ id, host, displayName }) => ({ id, host, name: displayName })) : [];
  });
  ipcMain.handle("games:open", async (event, payload) => {
    if (!isTrustedSender(event)) throw new Error("Blocked: untrusted sender.");
    const product = GAMES.find((entry) => entry.id === payload?.id);
    if (!product || !mainWindow) return false;
    // The player keeps their name in the game they go to (records stay apart, each game on its own origin).
    const player = typeof payload.player === "string" ? payload.player.trim().slice(0, 20) : "";
    mainWindow.setTitle(product.displayName);
    void mainWindow.loadURL(`${originOf(product)}/${player ? `?player=${encodeURIComponent(player)}` : ""}`);
    return true;
  });
}

function registerVoiceIpc() {
  ipcMain.handle("voice:synth", async (event, payload) => {
    if (!isTrustedSender(event)) throw new Error("Blocked: untrusted sender.");
    return synthNamedLine(payload);
  });
}

// --------------------------------------------------------------------- window

function buildMenu() {
  const isMac = process.platform === "darwin";
  /** @type {Electron.MenuItemConstructorOptions[]} */
  const view = [{ role: "togglefullscreen" }];
  if (DEVTOOLS) {
    view.push({ type: "separator" }, { role: "reload" }, { role: "forceReload" }, { role: "toggleDevTools" });
  }
  /** @type {Electron.MenuItemConstructorOptions[]} */
  const template = [
    ...(isMac
      ? [
          {
            label: DISPLAY_NAME,
            submenu: [
              { role: "about" },
              { type: "separator" },
              { role: "services" },
              { type: "separator" },
              { role: "hide" },
              { role: "hideOthers" },
              { role: "unhide" },
              { type: "separator" },
              { role: "quit" },
            ],
          },
        ]
      : []),
    { role: "editMenu" }, // copy/paste in the name, room-code and IP fields
    { label: "View", submenu: view },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    title: FIRST.displayName,
    backgroundColor: "#05060a", // matches the page's theme-color: no white flash
    show: false,
    fullscreenable: true,
    webPreferences: {
      preload: path.join(HERE, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      devTools: DEVTOOLS,
      // The 3D scene and the clock must keep running while the window is in
      // the background during an online game.
      backgroundThrottling: false,
    },
  });
  mainWindow = window;

  // The page sets its own <title>; the window keeps the app's name.
  window.on("page-title-updated", (event) => event.preventDefault());
  window.once("ready-to-show", () => window.show());

  // The app is one local page. Anything else opens in the real browser.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    return { action: "deny" };
  });
  window.webContents.on("will-navigate", (event, url) => {
    if (!isAppUrl(url)) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
    }
  });

  // A reload or a crashed renderer has lost the game - do not leave an
  // orphaned relay listening and advertising.
  window.webContents.on("did-start-navigation", (details) => {
    if (details.isMainFrame && !details.isSameDocument) void disposeLans();
  });
  window.webContents.on("render-process-gone", () => void disposeLans());

  if (!DEVTOOLS) {
    window.webContents.on("before-input-event", (event, input) => {
      const key = input.key.toLowerCase();
      const reload = (input.meta || input.control) && key === "r";
      const inspect = (input.meta || input.control) && (input.alt || input.shift) && key === "i";
      if (reload || inspect || key === "f12") event.preventDefault();
    });
  }

  window.on("closed", () => {
    if (mainWindow === window) mainWindow = null;
  });

  void window.loadURL(`${originOf(FIRST)}/`);
  return window;
}

// ------------------------------------------------------------------ lifecycle

app.whenReady().then(async () => {
  if (!existsSync(path.join(webRootOf(FIRST), "index.html"))) {
    console.error(`[desktop] no game build at ${webRootOf(FIRST)} - run "bun run build" in web/ first`);
  }
  // The music and the speaking voice are the same in every game: a package of
  // several carries them once, with chess, and lends them to the others.
  const lender = GAMES.includes(PRODUCTS.chess) && GAMES.length > 1 ? webRootOf(PRODUCTS.chess) : null;
  const handlers = new Map(
    GAMES.map((product) => [
      product.host,
      createStaticHandler(webRootOf(product), {
        host: product.host,
        isolated: product.isolated,
        sharedRoot: product.id === "chess" ? null : lender,
        shared: SHARED_FOLDERS,
      }),
    ]),
  );
  protocol.handle(APP_SCHEME, (request) => {
    let host = "";
    try {
      host = new URL(request.url).host;
    } catch {
      // falls through to the refusal below
    }
    return handlers.get(host)?.(request) ?? new Response("Forbidden", { status: 403 });
  });

  // The game needs no camera, microphone, geolocation, notifications... but
  // its own fullscreen button, pointer lock and "copy address" must keep working.
  const ALLOWED_PERMISSIONS = new Set(["fullscreen", "pointerLock", "clipboard-sanitized-write"]);
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) =>
    callback(ALLOWED_PERMISSIONS.has(permission)),
  );

  app.setAboutPanelOptions({ applicationName: DISPLAY_NAME, applicationVersion: app.getVersion() });
  buildMenu();

  registerLanIpc();
  registerGamesIpc();
  registerVoiceIpc();
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// A game is one window: closing it ends the app (and any hosted match).
app.on("window-all-closed", () => app.quit());

// Stop the relay and send the mDNS goodbye BEFORE the process exits, so the
// host does not linger in other players' lists.
let cleanedUp = false;
app.on("before-quit", (event) => {
  if (cleanedUp || lans.size === 0) return;
  event.preventDefault();
  cleanedUp = true;
  const timeout = new Promise((resolve) => setTimeout(resolve, 2500));
  void Promise.race([disposeLans(), timeout]).finally(() => app.quit());
});

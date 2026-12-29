// Cờ Vua Chiến Binh - Electron main process.
//
// Responsibilities:
//   1. Serve the built web game over app://covua (see staticProtocol.js).
//   2. Own the window and the macOS menu.
//   3. Host / discover same-Wi-Fi games (see lan.js) and expose that to the
//      renderer through the contextIsolated preload (window.desktop.lan).

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { BrowserWindow, Menu, app, ipcMain, protocol, session, shell } from "electron";

import { LanService } from "./lan.js";
import { productOf } from "./products.js";
import { synthNamedLine } from "./voice.js";
import {
  APP_SCHEME,
  APP_SCHEME_PRIVILEGES,
  createStaticHandler,
} from "./staticProtocol.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** Which game this app is; `COVUA_GAME=go electron .` picks one in development. */
const PRODUCT = productOf(
  app.isPackaged ? JSON.parse(readFileSync(path.join(app.getAppPath(), "package.json"), "utf8")).boardGame : process.env.COVUA_GAME,
);
const DISPLAY_NAME = PRODUCT.displayName;
const APP_HOST = PRODUCT.host;
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

/** Developer conveniences: always in `electron .`, opt-in for a packaged app. */
const DEVTOOLS = !app.isPackaged || process.env.COVUA_DEVTOOLS === "1";

// Packaged: web/dist is copied to Contents/Resources/web, and ../server/*.js
// is copied into the asar as /server (see electron-builder.yml).
const WEB_ROOT = process.env.COVUA_WEB_ROOT
  ? path.resolve(process.env.COVUA_WEB_ROOT)
  : app.isPackaged
    ? path.join(process.resourcesPath, "web")
    : path.resolve(HERE, "../../web", PRODUCT.webDist);
const SERVER_DIR = app.isPackaged ? path.resolve(HERE, "../server") : path.resolve(HERE, "../../server");

protocol.registerSchemesAsPrivileged([APP_SCHEME_PRIVILEGES]);

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {LanService | null} */
let lan = null;

function log(line) {
  console.log(line);
}

// ------------------------------------------------------------------------ LAN

async function createLanService() {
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

/**
 * True for a URL inside the game's own origin. Node's `URL.origin` is "null"
 * for custom schemes, so compare scheme and host instead.
 */
function isAppUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === `${APP_SCHEME}:` && url.host === APP_HOST;
  } catch {
    return false;
  }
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
      if (!lan) throw new Error("LAN play is unavailable.");
      return fn(payload, event);
    });
  };

  handle("lan:startHost", () => lan.startHost());
  handle("lan:announce", (room) => lan.announce(room ?? {}));
  handle("lan:unannounce", () => lan.unannounce());
  handle("lan:stopHost", () => lan.stopHost());
  handle("lan:startBrowse", (_payload, event) =>
    lan.startBrowse((hosts) => {
      if (!event.sender.isDestroyed()) event.sender.send("lan:hosts", hosts);
    }),
  );
  handle("lan:stopBrowse", () => lan.stopBrowse());
  handle("lan:probe", (address) => lan.probe(address));
  handle("lan:checkLocalNetwork", () => lan.checkLocalNetwork());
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
    title: DISPLAY_NAME,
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
    if (details.isMainFrame && !details.isSameDocument) void lan?.dispose();
  });
  window.webContents.on("render-process-gone", () => void lan?.dispose());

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

  void window.loadURL(`${APP_ORIGIN}/`);
  return window;
}

// ------------------------------------------------------------------ lifecycle

app.whenReady().then(async () => {
  if (!existsSync(path.join(WEB_ROOT, "index.html"))) {
    console.error(`[desktop] no game build at ${WEB_ROOT} - run "bun run build" in web/ first`);
  }
  protocol.handle(APP_SCHEME, createStaticHandler(WEB_ROOT, { host: APP_HOST, isolated: PRODUCT.isolated }));

  // The game needs no camera, microphone, geolocation, notifications... but
  // its own fullscreen button, pointer lock and "copy address" must keep working.
  const ALLOWED_PERMISSIONS = new Set(["fullscreen", "pointerLock", "clipboard-sanitized-write"]);
  session.defaultSession.setPermissionRequestHandler((_contents, permission, callback) =>
    callback(ALLOWED_PERMISSIONS.has(permission)),
  );

  app.setAboutPanelOptions({ applicationName: DISPLAY_NAME, applicationVersion: app.getVersion() });
  buildMenu();

  try {
    lan = await createLanService();
  } catch (error) {
    console.error("[desktop] LAN play could not be initialised", error);
  }
  registerLanIpc();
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
  if (cleanedUp || !lan) return;
  event.preventDefault();
  cleanedUp = true;
  const timeout = new Promise((resolve) => setTimeout(resolve, 2500));
  void Promise.race([lan.dispose().catch(() => {}), timeout]).finally(() => app.quit());
});

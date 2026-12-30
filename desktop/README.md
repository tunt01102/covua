# Cờ Vua Chiến Binh — desktop app (macOS and Windows)

Electron shell around the web games in `../web`, plus same-Wi-Fi (LAN) multiplayer. One app carries chess (the game
it opens with), Cờ Tướng, Cờ Vây and the cube school; `src/products.js` lists them.

## Build the installers (one command)

```sh
cd desktop
npm install        # first time only
npm run dist       # builds every game in ../web, then the universal DMG and the Windows x64 installer
```

Output, in `desktop/dist/`: `Co Vua Chien Binh-<version>-universal.dmg` (arm64 + x64), `Co Vua Chien Binh-<version>-win-x64.exe`,
and the unpacked apps in `mac-universal/` and `win-unpacked/`. Both are built from a Mac; the Windows installer alone can
also be built on Windows.

| Command | What it does |
| --- | --- |
| `npm start` | Run unpackaged against `../web/dist*` (DevTools and reload enabled); `COVUA_GAME=go npm start` opens another game first |
| `npm run dist:mac`, `npm run dist:win` | Build the web part, then one installer |
| `npm run dmg`, `npm run exe` | Package only, reusing what is in `../web/dist*` |
| `npm run pack` | Unpacked `.app` only (faster, no DMG) |
| `node test/suite.mjs` | The packaged app: chess opens and plays, every other game is a click away and leads back, each hosts LAN play of its own |
| `node test/packaged-games.mjs --game xiangqi` (or `go`) | Plays that game in the packaged app: engine, lesson, tournament, voice, a LAN game between two copies |
| `node test/cube.mjs` | Uses the cube school in the packaged app: lessons, practice, an examination, the certificate |
| `npm run test:app` | Chess in the packaged app: rendering, LAN, mDNS (macOS only) |
| `npm run test:lan`, `npm run test:lan-service` | The relay through this machine's LAN address; the main-process LAN logic with real mDNS |

The gates take `--app <path to .app or .exe>` for an installed copy, `--dev` for `electron .`, and `--software-gl` on a
machine without a graphics card. `.github/workflows/desktop.yml` runs them on real Windows and macOS machines against the
installed app.

Requirements: Node 20+, npm, and bun (for the web build). Use npm inside `desktop/`.
If `npm start` reports that Electron failed to install (no `node_modules/electron/dist`),
run `node node_modules/electron/install.js` once. Packaging does not need it:
electron-builder downloads its own Electron for each architecture.

## Several games in one shell

Each game is served on its own origin (`app://covua`, `app://cotuong`, `app://covay`, `app://cube`), so their records
(localStorage) never mix, and chess keeps the origin and data folder it always had. The page lists the games and asks for
another through the preload (`window.desktop.games`); the main process loads it in the same window, handing the player's
name over. A LAN service (rules, mDNS type, port) is made per game, when its page first asks. The music and the English
voice model are the same in every game: only chess's folder carries them and the protocol handler lends them to the others
(`src/staticProtocol.js`), which keeps the installer about 300 MB smaller.

`electron-builder.games.cjs` and `build-game.mjs` still package Cờ Tướng or Cờ Vây as an app of its own
(`npm run dist:xiangqi`, `dist:go`); a package whose `package.json` names its game carries that game alone.

## Signing

There is no Apple Developer certificate. The app is **ad-hoc signed** (`identity: "-"`),
with no hardened runtime and no notarisation, so:

- On another Mac, Gatekeeper refuses the first launch of a downloaded copy. Right-click
  the app and choose **Open**, or run `xattr -dr com.apple.quarantine "/Applications/Co Vua Chien Binh.app"`.
- macOS ties the Local Network permission to the code signature. An ad-hoc signature
  changes on every rebuild, so expect macOS to ask again after installing a new build.

## Design

**Serving the game.** `dist/` is not loaded over `file://`. The main process registers a
privileged custom scheme and serves `web/dist` from `app://covua/` (`src/staticProtocol.js`):
correct MIME types (module worker, GLB), HTTP Range (audio), a fallback to `index.html`
for extension-less paths (react-router), and 404 for a missing asset. A custom scheme was
chosen over a loopback HTTP server because its origin never changes (localStorage keeps
the saved name and settings) and it opens no port. `ws://` to a LAN address is allowed
from this origin (verified by the app gate).

**Window.** `contextIsolation` on, `nodeIntegration` off, `sandbox` on. HiDPI is left
alone. DevTools, reload and the related shortcuts exist only in `npm start`, or in a
packaged app launched with `COVUA_DEVTOOLS=1`.

**LAN play** (`src/lan.js`, exposed to the page as `window.desktop.lan` by `src/preload.cjs`):

1. *Host* — the main process starts the relay from `../server/relay.js` in-process on
   `0.0.0.0:8787` (a free port if 8787 is taken). The host's own client connects through
   `ws://127.0.0.1:<port>` and creates the room. Only then is the room advertised over
   mDNS as `_covua-chess._tcp` with TXT `name`, `code`, `v`. The host screen lists the
   machine's LAN addresses and port.
2. *Join* — the Join tab browses `_covua-chess._tcp` live. Clicking a host, or typing
   `IP[:port]`, makes the main process fetch `http://<host>:<port>/lan`, which returns the
   room that is waiting for an opponent. The client then connects to `ws://<host>:<port>`
   and joins with that code. Discovered and typed hosts share this one path, so the typed
   address needs no room code.
3. *Stop* — the advertisement is withdrawn when the room fills. The relay stops when the
   host's client is disposed (leaving the match or closing the lobby), when the window
   reloads or closes, and on quit.

`/lan` discloses room codes, so it exists only when the relay is started with
`lanInfo: true`. `node server/index.js` does not enable it.

In a plain browser there is no `window.desktop`, and the lobby behaves as before.

## macOS Local Network permission

macOS gates local network access per app. The first time the app touches the local
network, macOS is expected to ask the player to allow it, showing the text from
`NSLocalNetworkUsageDescription`; that key and `NSBonjourServices` are set in
`electron-builder.yml`. (The prompt itself has not been observed during automated testing.)

If the player declines, nothing fails loudly: mDNS packets are dropped and connections to
other computers return "host unreachable". The app measures this (one multicast send;
`EHOSTUNREACH` means blocked), shows a warning in the lobby, and restarts mDNS once access
is granted. The switch is in **System Settings > Privacy & Security > Local Network**.

Hosting (accepting connections) does not need the permission; being discovered, discovering
and joining another computer do. If the macOS firewall is on, the host is also asked to
allow incoming connections.

## Tests and evidence

- `node ../server/e2e-lan.mjs` — relay started through `startRelay()` on `0.0.0.0`, two
  clients via the LAN IP, moves both ways, illegal move refused.
  `LAN_E2E_BIND=127.0.0.1` binds loopback only and must make it fail.
- `node test/lan-service.mjs` — `LanService` with the real relay and real mDNS, checked
  against `dns-sd -B`.
- `node test/packaged-app.mjs` — Playwright (from `../web/node_modules`) drives the
  packaged app: rendering, HiDPI, GLB, audio, routing, AI worker, hosting (`lsof`),
  mDNS (`dns-sd`), joining from a second instance, and teardown. `--dev` runs it against
  `npm start`; `--app <path>` points at another `.app`. If macOS has not granted Local
  Network access to the app, the mDNS checks are reported as not verified and the run fails
  on that one line.

Captured outputs and screenshots are in `evidence/`.

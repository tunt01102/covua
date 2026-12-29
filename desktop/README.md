# Cờ Vua Chiến Binh — macOS desktop app

Electron shell around the web game in `../web`, plus same-Wi-Fi (LAN) multiplayer.

## Build the installer (one command)

```sh
cd desktop
npm install        # first time only
npm run dist       # builds ../web, then the universal DMG
```

Output: `desktop/dist/Co Vua Chien Binh-<version>-universal.dmg` (arm64 + x64) and the
unpacked app in `desktop/dist/mac-universal/Co Vua Chien Binh.app`.
From the repository root the same thing is `npm run desktop:dist`.

Other scripts (run in `desktop/`):

| Command | What it does |
| --- | --- |
| `npm start` | Run unpackaged against `../web/dist` (DevTools and reload enabled) |
| `npm run dmg` | Package only, reusing the existing `../web/dist` |
| `npm run pack` | Unpacked `.app` only (faster, no DMG) |
| `npm run test:lan` | Relay LAN test: two clients through this machine's LAN IP |
| `npm run test:lan-service` | Main-process LAN logic with real mDNS, under plain Node |
| `npm run test:app` | Launches the packaged app and gathers evidence into `evidence/` |

Requirements: Node 20+, npm, and bun (for the web build). Use npm inside `desktop/`.
If `npm start` reports that Electron failed to install (no `node_modules/electron/dist`),
run `node node_modules/electron/install.js` once. Packaging does not need it:
electron-builder downloads its own Electron for each architecture.

## Cờ Tướng and Cờ Vây

The same shell carries two more games, for macOS and Windows. `electron-builder.games.cjs` holds their names and
ids, `src/products.js` tells the running app which game it is.

| Command | What it does |
| --- | --- |
| `npm run dist:xiangqi`, `npm run dist:go` | Build the web part, then the universal `.dmg` and the Windows x64 `.exe` (needs a Mac) |
| `npm run dist:xiangqi:win`, `npm run dist:go:win` | Windows installer only; works on macOS and Windows |
| `node build-game.mjs xiangqi mac win` | Package only, reusing `../web/dist-xiangqi` |
| `node test/packaged-games.mjs --game go` | Plays the packaged app: engine, lesson, tournament, voice, a LAN game between two copies |

Output goes to `dist-xiangqi/` and `dist-go/`. Neither installer is signed with a paid certificate. The workflow
`.github/workflows/games-desktop.yml` builds, installs, plays and uninstalls both games on a real Windows machine.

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

// King's Gambit - online multiplayer relay (CLI entry point).
//
// The relay itself lives in relay.js as `startRelay()`, so it can also be
// started in-process (the desktop app hosts LAN games that way). This file is
// only the command-line wrapper: environment, signals, exit codes.
//
// Run:  node server/index.js          (PORT env, default 8787; HOST env optional;
//                                      BOARD_GAME=xiangqi|go hosts that game)
// Health: GET /health -> { ok, rooms, sockets, uptimeMs }

import { rulesFor } from "./boardRoom.js";
import { DEFAULT_PORT, startRelay } from "./relay.js";

const PORT = Number(process.env.PORT ?? DEFAULT_PORT);
const HOST = process.env.HOST || undefined;

let relay;
try {
  relay = await startRelay({ port: PORT, host: HOST, rules: rulesFor(process.env.BOARD_GAME ?? "chess") });
} catch (error) {
  console.error(`[net] could not start the relay on port ${PORT}: ${error?.message ?? error}`);
  process.exit(1);
}

function shutdown() {
  void relay.close().then(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

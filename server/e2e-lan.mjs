/**
 * END-TO-END LAN GATE
 *
 * Proves the "same Wi-Fi" path: the relay is started IN-PROCESS through
 * `startRelay()` bound to all interfaces, and two real WebSocket clients reach
 * it through this machine's LAN address - never localhost. One hosts, one
 * finds the room through the /lan probe (what the desktop app does for a
 * discovered or hand-typed host) and joins, moves are relayed both ways, and
 * an illegal move is refused.
 *
 * Run:  node server/e2e-lan.mjs
 *
 * Knob (to see the test go RED):
 *   LAN_E2E_BIND=127.0.0.1   bind loopback only -> the LAN address must be
 *                            unreachable and the suite must fail.
 *
 * Exits non-zero on the first failed assertion or when the machine has no LAN
 * address (a LAN test that silently fell back to localhost would prove nothing).
 */

import { setTimeout as delay } from "node:timers/promises";

import WebSocket from "ws";

import { lanAddresses } from "./lanAddresses.js";
import { startRelay } from "./relay.js";

const BIND = process.env.LAN_E2E_BIND ?? "0.0.0.0";

let failures = 0;
let total = 0;

function check(name, pass, detail = "") {
  total += 1;
  if (!pass) failures += 1;
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name}${detail ? ` :: ${detail}` : ""}`);
}

class TestClient {
  constructor(label, url) {
    this.label = label;
    this.url = url;
    this.inbox = [];
    this.socket = null;
  }

  async connect(timeoutMs = 3000) {
    this.socket = new WebSocket(this.url, { handshakeTimeout: timeoutMs });
    this.socket.on("message", (raw) => {
      try {
        this.inbox.push(JSON.parse(raw.toString("utf8")));
      } catch {
        /* ignore malformed */
      }
    });
    await new Promise((resolve, reject) => {
      this.socket.once("open", resolve);
      this.socket.once("error", reject);
    });
    await this.waitFor("hello");
  }

  send(message) {
    this.socket.send(JSON.stringify(message));
  }

  async waitFor(t, timeoutMs = 3000) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const index = this.inbox.findIndex((m) => m.t === t);
      if (index >= 0) return this.inbox.splice(index, 1)[0];
      if (Date.now() > deadline) {
        throw new Error(
          `${this.label}: timed out waiting for "${t}". Saw: ${this.inbox.map((m) => m.t).join(",") || "nothing"}`,
        );
      }
      await delay(15);
    }
  }

  drain() {
    this.inbox.length = 0;
  }

  close() {
    try {
      this.socket?.terminate();
    } catch {
      /* ignore */
    }
  }
}

async function main() {
  const addresses = lanAddresses();
  const lan = addresses.find((entry) => !entry.tunnel) ?? addresses[0];
  if (!lan) {
    console.log("[FAIL] this machine has no LAN IPv4 address - connect to Wi-Fi/Ethernet and re-run");
    process.exit(1);
  }
  check("LAN address is not loopback", !lan.address.startsWith("127."), `${lan.address} (${lan.iface})`);

  const relay = await startRelay({ port: 0, host: BIND, lanInfo: true, log: () => {} });
  const origin = `${lan.address}:${relay.port}`;
  console.log(`[info] relay bound to ${BIND}:${relay.port}; clients will use ws://${origin}`);

  const host = new TestClient("host", `ws://${origin}`);
  const guest = new TestClient("guest", `ws://${origin}`);

  try {
    await host.connect();
    check("host connects through the LAN address", true, origin);

    host.send({ t: "create", v: 1, name: "Chu Nha", seat: "w", clockMinutes: null });
    const seatedHost = await host.waitFor("seated");
    check("host opens a room", seatedHost.code.length === 5 && seatedHost.color === "w", seatedHost.code);

    // The joiner knows only "IP:port" - the room code comes from the probe.
    const probe = await fetch(`http://${origin}/lan`, { signal: AbortSignal.timeout(3000) });
    const info = await probe.json();
    check(
      "/lan probe over the LAN address lists the waiting room",
      info.ok === true && info.rooms.length === 1 && info.rooms[0].code === seatedHost.code,
      JSON.stringify(info.rooms),
    );
    check("/lan probe carries the host's name", info.rooms[0]?.name === "Chu Nha", info.rooms[0]?.name);

    await guest.connect();
    guest.send({ t: "join", v: 1, name: "Khach", code: info.rooms[0].code });
    const seatedGuest = await guest.waitFor("seated");
    check("guest joins through the LAN address and gets black", seatedGuest.color === "b", seatedGuest.color);
    check("the game starts once both are seated", seatedGuest.state.started === true);

    const afterJoin = await (await fetch(`http://${origin}/lan`)).json();
    check("a full room is no longer advertised by /lan", afterJoin.rooms.length === 0, JSON.stringify(afterJoin.rooms));

    // Legal moves, both directions, each must reach BOTH clients.
    const line = [
      [host, "e2", "e4", "e4"],
      [guest, "e7", "e5", "e5"],
      [host, "g1", "f3", "Nf3"],
      [guest, "b8", "c6", "Nc6"],
    ];
    let ply = 0;
    for (const [mover, from, to, san] of line) {
      host.drain();
      guest.drain();
      mover.send({ t: "move", from, to, promotion: null });
      const [atHost, atGuest] = await Promise.all([host.waitFor("moved"), guest.waitFor("moved")]);
      const other = mover === host ? atGuest : atHost;
      const own = mover === host ? atHost : atGuest;
      check(
        `${mover.label} plays ${san}: relayed to the opponent`,
        other.move.san === san && other.self === false && other.move.ply === ply,
        `${other.move.san} ply=${other.move.ply}`,
      );
      check(`${mover.label} plays ${san}: echoed to the mover`, own.move.san === san && own.self === true);
      ply += 1;
    }

    // Illegal move: the server refuses and nothing reaches the opponent.
    host.drain();
    guest.drain();
    host.send({ t: "move", from: "f1", to: "f8", promotion: null });
    const refused = await host.waitFor("error");
    check("an illegal move (Bf1-f8) is refused", refused.code === "illegal-move", refused.code);
    const resync = await host.waitFor("state");
    check("the offender is resynced to the real position", resync.state.moves.length === 4, String(resync.state.moves.length));
    await delay(150);
    check(
      "the illegal move is NOT relayed to the opponent",
      !guest.inbox.some((m) => m.t === "moved"),
      guest.inbox.map((m) => m.t).join(",") || "inbox empty",
    );

    // Out-of-turn: black tries to move on white's turn.
    guest.drain();
    guest.send({ t: "move", from: "g8", to: "f6", promotion: null });
    const outOfTurn = await guest.waitFor("error");
    check("an out-of-turn move is refused", outOfTurn.code === "not-your-turn", outOfTurn.code);
  } catch (error) {
    check("suite ran to completion", false, error?.message ?? String(error));
  } finally {
    host.close();
    guest.close();
    await relay.close();
  }

  // close() must really free the port - the desktop app relies on it when the
  // host leaves.
  let refusedAfterClose = false;
  try {
    await fetch(`http://${origin}/health`, { signal: AbortSignal.timeout(1500) });
  } catch {
    refusedAfterClose = true;
  }
  check("relay.close() frees the port", refusedAfterClose);

  // Port already taken (another copy of the game is hosting): the desktop app
  // asks for a fallback instead of failing to host.
  const first = await startRelay({ port: 0, host: BIND, log: () => {} });
  let second = null;
  try {
    second = await startRelay({ port: first.port, host: BIND, fallbackToFreePort: true, log: () => {} });
    check("a taken port falls back to a free one", second.port !== first.port && second.port > 0, `${first.port} -> ${second.port}`);
  } catch (error) {
    check("a taken port falls back to a free one", false, error?.code ?? String(error));
  }
  let rejected = null;
  try {
    const third = await startRelay({ port: first.port, host: BIND, log: () => {} });
    await third.close();
  } catch (error) {
    rejected = error?.code ?? "error";
  }
  check("without the fallback a taken port rejects cleanly", rejected === "EADDRINUSE", String(rejected));
  await second?.close();
  await first.close();

  console.log(`\nLAN E2E (bind ${BIND}): ${total - failures}/${total} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();

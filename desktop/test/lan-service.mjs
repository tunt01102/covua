/**
 * LAN SERVICE GATE (plain Node, no Electron window)
 *
 * Drives desktop/src/lan.js - the exact class the Electron main process uses -
 * with the real relay and the real bonjour-service:
 *   host: relay on 0.0.0.0, room created over loopback, advertised via mDNS
 *   join: a SECOND LanService discovers it, probes it over the LAN address,
 *         joins by the probed room code and exchanges a move
 *   stop: stopHost() closes the port and withdraws the advertisement
 *
 * It also asks the operating system's own resolver (`dns-sd -B`, i.e.
 * mDNSResponder - a different process and a different mDNS stack) whether it
 * can see the advertisement, which is what another Mac would do.
 *
 * Run: node test/lan-service.mjs      (from desktop/)
 */

import { execFile, spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";

import { Bonjour } from "bonjour-service";
import WebSocket from "ws";

import { lanAddresses } from "../../server/lanAddresses.js";
import { PROTOCOL_VERSION } from "../../server/protocolConstants.js";
import { startRelay } from "../../server/relay.js";
import { LanService, SERVICE_TYPE, parseHostAddress } from "../src/lan.js";

const run = promisify(execFile);
let failures = 0;
let total = 0;

function check(name, pass, detail = "") {
  total += 1;
  if (!pass) failures += 1;
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name}${detail ? ` :: ${detail}` : ""}`);
}

function makeService(label) {
  return new LanService({
    startRelay,
    lanAddresses,
    protocolVersion: PROTOCOL_VERSION,
    createBonjour: (options, onError) => new Bonjour(options, onError),
    log: (line) => console.log(`    (${label}) ${line}`),
  });
}

/** Runs `dns-sd` for a fixed time and returns what it printed. */
function dnsSd(args, ms = 3000) {
  return new Promise((resolve) => {
    const child = spawn("dns-sd", args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    child.stdout.on("data", (chunk) => (out += chunk));
    child.stderr.on("data", (chunk) => (out += chunk));
    child.on("error", () => resolve(null)); // not macOS
    setTimeout(() => child.kill("SIGTERM"), ms);
    child.on("close", () => resolve(out));
  });
}

async function listeners(port) {
  try {
    const { stdout } = await run("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN"]);
    return stdout.trim();
  } catch {
    return ""; // lsof exits 1 when nothing matches
  }
}

function openSocket(url) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(url, { handshakeTimeout: 3000 });
    const inbox = [];
    socket.on("message", (raw) => inbox.push(JSON.parse(raw.toString("utf8"))));
    socket.once("error", reject);
    socket.once("open", () =>
      resolve({
        socket,
        send: (message) => socket.send(JSON.stringify(message)),
        async waitFor(t, timeoutMs = 3000) {
          const deadline = Date.now() + timeoutMs;
          for (;;) {
            const index = inbox.findIndex((m) => m.t === t);
            if (index >= 0) return inbox.splice(index, 1)[0];
            if (Date.now() > deadline) throw new Error(`timed out waiting for "${t}"`);
            await delay(15);
          }
        },
      }),
    );
  });
}

async function main() {
  // ---- address parsing (the manual "IP[:port]" field)
  check("parses a bare IP with the default port", JSON.stringify(parseHostAddress("192.168.1.20")) === '{"host":"192.168.1.20","port":8787}');
  check("parses IP:port", parseHostAddress(" 10.0.0.5:9001 ")?.port === 9001);
  check("parses a pasted ws:// URL", parseHostAddress("ws://192.168.1.20:8787/")?.host === "192.168.1.20");
  check("accepts a .local host name", parseHostAddress("Tus-MacBook.local")?.host === "tus-macbook.local");
  check("rejects an out-of-range octet", parseHostAddress("192.168.1.300") === null);
  check("rejects a truncated IP", parseHostAddress("192.168.1") === null);
  check("rejects junk", parseHostAddress("not an address!") === null && parseHostAddress("1.2.3.4:99999") === null);

  const lan = lanAddresses().find((entry) => !entry.tunnel);
  if (!lan) {
    console.log("[FAIL] no LAN IPv4 address - connect to Wi-Fi/Ethernet and re-run");
    process.exit(1);
  }

  const hostSide = makeService("host");
  const joinSide = makeService("join");
  let hostSocket = null;
  let guestSocket = null;

  try {
    // ---- host
    const info = await hostSide.startHost();
    check("startHost returns a port and a loopback URL", info.port > 0 && info.url === `ws://127.0.0.1:${info.port}`, info.url);
    check("host screen lists this machine's LAN address first", info.addresses[0]?.address === lan.address, info.addresses.map((a) => a.address).join(", "));
    const listening = await listeners(info.port);
    check("the relay listens on ALL interfaces (lsof shows *:port)", listening.includes(`*:${info.port}`), listening.split("\n").pop());

    hostSocket = await openSocket(info.url);
    hostSocket.send({ t: "create", v: PROTOCOL_VERSION, name: "Tu", seat: "w", clockMinutes: null });
    const seated = await hostSocket.waitFor("seated");
    const announced = await hostSide.announce({ name: "Tu", code: seated.code });
    check("announce marks the host as advertised", announced.advertised === true);
    check(
      "the OS allows this process on the local network (else the mDNS checks below cannot pass)",
      announced.localNetwork === "ok",
      announced.localNetwork === "blocked" ? "BLOCKED by macOS Local Network privacy" : announced.localNetwork,
    );

    // ---- the OS resolver sees it (what another Mac would see)
    const browse = await dnsSd(["-B", `_${SERVICE_TYPE}._tcp`, "local."]);
    const seenByOs = browse !== null && /Add\s.*_covua-chess\._tcp\.\s+Tu @ /.test(browse);
    if (browse === null) console.log("[SKIP] dns-sd not available on this platform");
    else check("dns-sd -B (mDNSResponder) sees the advertisement", /Add\s.*_covua-chess\._tcp\.\s+Tu @ /.test(browse), browse.trim().split("\n").pop());

    // ---- join: discovery
    let found = [];
    await joinSide.startBrowse((hosts) => (found = hosts));
    for (let i = 0; i < 60 && found.length === 0; i += 1) await delay(100);
    const discovered = found[0];
    check("a second LanService discovers the host over mDNS", Boolean(discovered), JSON.stringify(discovered ?? null));
    check("discovery carries name, port and room code", discovered?.name === "Tu" && discovered?.port === info.port && discovered?.code === seated.code);
    check("discovery resolves to a non-loopback IPv4", Boolean(discovered) && !discovered.host.startsWith("127."), discovered?.host);

    // ---- join: probe (same path for a discovered and a hand-typed host)
    const probed = await joinSide.probe(`${lan.address}:${info.port}`);
    check("probe over the LAN address returns the open room", probed.ok === true && probed.code === seated.code && probed.name === "Tu", JSON.stringify(probed));
    const nobody = await joinSide.probe(`${lan.address}:9`);
    check("probe of a dead port reports unreachable", nobody.ok === false && nobody.reason === "unreachable", nobody.reason);
    check("probe of nonsense reports bad-address", (await joinSide.probe("hello world")).reason === "bad-address");

    guestSocket = await openSocket(probed.url);
    guestSocket.send({ t: "join", v: PROTOCOL_VERSION, name: "Khach", code: probed.code });
    const guestSeat = await guestSocket.waitFor("seated");
    check("guest joins via the probed URL and code", guestSeat.color === "b" && guestSeat.state.started === true);
    hostSocket.send({ t: "move", from: "d2", to: "d4", promotion: null });
    const moved = await guestSocket.waitFor("moved");
    check("host's move reaches the guest", moved.move.san === "d4" && moved.self === false, moved.move.san);
    const full = await joinSide.probe(`${lan.address}:${info.port}`);
    check("a full room is reported as no-room", full.ok === false && full.reason === "no-room", full.reason);

    // ---- "Allow" clicked after a block: mDNS must be rebuilt and keep working
    const recovering = makeService("recover");
    const verdicts = ["blocked", "ok"];
    recovering.probeMulticast = async () => verdicts.shift() ?? "ok";
    const relayInfo = await recovering.startHost(); // 8787 is taken -> exercises the port fallback too
    check("a second host on the same machine falls back to a free port", relayInfo.port !== info.port, `${info.port} -> ${relayInfo.port}`);
    const blockedInfo = await recovering.announce({ name: "Hoi Phuc", code: "BCDFG" });
    check("a blocked network is reported to the host screen", blockedInfo.localNetwork === "blocked", blockedInfo.localNetwork);
    const lifted = await recovering.checkLocalNetwork();
    check("the block lifting is noticed", lifted.localNetwork === "ok" && recovering.hostInfo().advertised === true);
    const afterRestart = await dnsSd(["-B", `_${SERVICE_TYPE}._tcp`, "local."]);
    if (afterRestart !== null) check("after the mDNS restart the advertisement is visible to dns-sd", /Add\s.*Hoi Phuc @ /.test(afterRestart), afterRestart.trim().split("\n").pop());
    await recovering.stopHost();

    // ---- stop
    await hostSide.stopHost();
    check("stopHost closes the listening socket", (await listeners(info.port)) === "", `port ${info.port}`);
    const closed = await new Promise((resolve) => {
      if (guestSocket.socket.readyState === WebSocket.CLOSED) resolve(true);
      guestSocket.socket.once("close", () => resolve(true));
      setTimeout(() => resolve(false), 2000);
    });
    check("stopHost drops connected players", closed);
    // Only meaningful if the host was seen in the first place.
    if (discovered) {
      for (let i = 0; i < 50 && found.length > 0; i += 1) await delay(100);
      check("the host disappears from the other player's list (mDNS goodbye)", found.length === 0, JSON.stringify(found));
    }
    if (seenByOs) {
      const after = await dnsSd(["-B", `_${SERVICE_TYPE}._tcp`, "local."], 2000);
      check("dns-sd -B no longer lists the host", !/Add\s.*Tu @ /.test(after), after.trim().split("\n").pop());
    }
    check("isHosting() is false after stopHost", hostSide.isHosting() === false);
  } catch (error) {
    check("suite ran to completion", false, error?.stack ?? String(error));
  } finally {
    hostSocket?.socket.terminate();
    guestSocket?.socket.terminate();
    await joinSide.dispose();
    await hostSide.dispose();
  }

  console.log(`\nLAN SERVICE: ${total - failures}/${total} passed, ${failures} failed`);
  process.exit(failures === 0 ? 0 : 1);
}

void main();

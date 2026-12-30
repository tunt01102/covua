// Same-Wi-Fi multiplayer, main-process half.
//
// HOSTING   start the authoritative relay in THIS process on 0.0.0.0, then
//           advertise it with mDNS/Bonjour once the renderer has created the
//           room (the room code only exists after that).
// JOINING   browse the same mDNS service type live; or, when mDNS is blocked,
//           probe a hand-typed "IP[:port]" from here (Node, not the renderer)
//           to learn the host's name and room code.
//
// Nothing here imports electron, so the whole class runs under plain Node in
// tests (desktop/test/lan-service.mjs).

import dgram from "node:dgram";
import os from "node:os";

export const SERVICE_TYPE = "covua-chess"; // advertised as _covua-chess._tcp
export const DEFAULT_PORT = 8787;
const PROBE_TIMEOUT_MS = 2500;
const BROWSE_REFRESH_MS = 4000;

/** Log line the app gate greps for - keep in sync with test/packaged-app.mjs. */
export const BLOCKED_LOG = "[lan] local network access is BLOCKED for this app";

/** A minimal, well-formed mDNS question: PTR _<service>._tcp.local. */
function mdnsQuery(serviceType) {
  const labels = [`_${serviceType}`, "_tcp", "local"];
  const name = Buffer.concat([...labels.map((label) => Buffer.concat([Buffer.from([label.length]), Buffer.from(label)])), Buffer.from([0])]);
  const header = Buffer.from([0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]); // 1 question
  return Buffer.concat([header, name, Buffer.from([0, 12, 0, 1])]); // PTR, IN
}

/**
 * Can this process send to the local network at all?
 *
 * macOS "Local Network" privacy does not raise an error anyone would notice:
 * the mDNS library keeps running while every packet is dropped, and a refused
 * app simply never sees a host. One multicast send tells the truth - a denied
 * app gets EHOSTUNREACH back from the kernel.
 *
 * @returns {Promise<"ok" | "blocked" | "unknown">}
 */
export function probeMulticast(interfaceAddress, serviceType = SERVICE_TYPE, timeoutMs = 1500) {
  return new Promise((resolve) => {
    let settled = false;
    const socket = dgram.createSocket({ type: "udp4", reuseAddr: true });
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.close();
      } catch {
        /* already closed */
      }
      resolve(result);
    };
    const timer = setTimeout(() => finish("unknown"), timeoutMs);
    const verdict = (error) => {
      if (!error) return "ok";
      return ["EHOSTUNREACH", "EPERM", "EACCES"].includes(error.code) ? "blocked" : "unknown";
    };
    socket.on("error", (error) => finish(verdict(error)));
    socket.bind(0, "0.0.0.0", () => {
      try {
        socket.setMulticastInterface(interfaceAddress);
        socket.setMulticastTTL(255);
        socket.send(mdnsQuery(serviceType), 5353, "224.0.0.251", (error) => finish(verdict(error)));
      } catch (error) {
        finish(verdict(error));
      }
    });
  });
}

function cleanName(value, fallback) {
  const text = typeof value === "string" ? value.replace(/[\u0000-\u001f]/g, "").trim() : "";
  return (text || fallback).slice(0, 40);
}

function computerName() {
  return os.hostname().replace(/\.local\.?$/i, "") || (process.platform === "win32" ? "PC" : "Mac");
}

/**
 * Parses what a person types into the manual-join field.
 * Accepts "192.168.1.20", "192.168.1.20:8787", "my-mac.local", "ws://host:port".
 * @returns {{ host: string, port: number } | null}
 */
export function parseHostAddress(input, defaultPort = DEFAULT_PORT) {
  if (typeof input !== "string") return null;
  let text = input.trim().replace(/^(wss?|https?):\/\//i, "").replace(/\/.*$/, "");
  if (!text || text.length > 255) return null;
  let port = defaultPort;
  const match = /^(.*):(\d{1,5})$/.exec(text);
  if (match) {
    text = match[1];
    port = Number(match[2]);
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) return null;
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(text);
  if (ipv4) {
    if (ipv4.slice(1).some((part) => Number(part) > 255)) return null;
  } else if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/i.test(text)) {
    return null; // not an IPv4 address and not a plausible host name
  } else if (/^[\d.]+$/.test(text)) {
    return null; // "192.168.1" - a truncated IP, not a host name
  }
  return { host: text.toLowerCase(), port };
}

export class LanService {
  /**
   * @param {object} deps
   * @param {(options: object) => Promise<{port: number, close: () => Promise<void>}>} deps.startRelay
   * @param {() => {address: string, iface: string, tunnel: boolean}[]} deps.lanAddresses
   * @param {(options?: object, onError?: Function) => object} deps.createBonjour  factory for a bonjour-service instance
   * @param {number} deps.protocolVersion
   * @param {(address: string) => Promise<"ok"|"blocked"|"unknown">} [deps.probeMulticast]  test seam
   * @param {(line: string) => void} [deps.log]
   * @param {string} [deps.serviceType]  mDNS type; each game has its own, so they never list each other's rooms
   * @param {number} [deps.defaultPort]
   */
  constructor({ startRelay, lanAddresses, createBonjour, protocolVersion, log, probeMulticast: probe, serviceType = SERVICE_TYPE, defaultPort = DEFAULT_PORT }) {
    this.serviceType = serviceType;
    this.defaultPort = defaultPort;
    this.probeMulticast = probe ?? probeMulticast;
    /** "ok" | "blocked" | "offline" | "unknown" - see checkLocalNetwork(). */
    this.localNetwork = "unknown";
    /** What announce() was last asked to publish, for a re-publish. */
    this.announcement = null;
    this.startRelay = startRelay;
    this.lanAddresses = lanAddresses;
    this.createBonjour = createBonjour;
    this.protocolVersion = protocolVersion;
    this.log = log ?? (() => {});

    this.relay = null;
    this.bonjour = null;
    this.published = null;
    this.browser = null;
    this.browseTimer = null;
    this.onHosts = null;
    this.lastHostsJson = "";
    /** Serialises start/stop so a fast host -> leave -> host cannot interleave. */
    this.queue = Promise.resolve();
  }

  enqueue(task) {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => {});
    return run;
  }

  // ----------------------------------------------------------- local network

  /**
   * Measures whether the OS lets this app talk to the local network, and
   * repairs mDNS when a block has just been lifted (the player clicked "Allow"
   * on the macOS prompt): sockets opened while blocked may never have joined
   * the multicast group, so advertising and browsing are restarted.
   */
  checkLocalNetwork() {
    return this.enqueue(async () => {
      const lan = this.lanAddresses().find((entry) => !entry.tunnel);
      const next = lan ? await this.probeMulticast(lan.address, this.serviceType) : "offline";
      const previous = this.localNetwork;
      this.localNetwork = next;
      if (next !== previous) {
        if (next === "blocked") {
          this.log(`${BLOCKED_LOG} (allow it in System Settings > Privacy & Security > Local Network)`);
        } else {
          this.log(`[lan] local network: ${next}`);
        }
      }
      if (previous === "blocked" && next === "ok") await this.restartMdns();
      return { localNetwork: next };
    });
  }

  /** Rebuilds the mDNS stack, keeping the current advertisement and browse. */
  async restartMdns() {
    const browsing = Boolean(this.browser);
    const announcement = this.published ? this.announcement : null;
    await this.unpublish();
    this.stopBrowser();
    await this.releaseBonjourIfIdle();
    if (announcement && this.relay) this.publish(announcement);
    if (browsing) this.startBrowser();
    this.log("[lan] mDNS restarted after local network access was granted");
  }

  // ---------------------------------------------------------------- bonjour

  ensureBonjour() {
    if (this.bonjour) return this.bonjour;
    // Pin multicast to the real LAN interface. Left to the OS default route, a
    // VPN (utun) would swallow the announcements and nobody would see the host.
    const lan = this.lanAddresses().find((entry) => !entry.tunnel);
    const options = lan ? { interface: lan.address, bind: "0.0.0.0" } : {};
    this.bonjour = this.createBonjour(options, (error) => {
      this.log(`[lan] mDNS error: ${error?.message ?? error}`);
    });
    this.log(`[lan] mDNS up on ${lan ? `${lan.address} (${lan.iface})` : "default interface"}`);
    return this.bonjour;
  }

  releaseBonjourIfIdle() {
    if (!this.bonjour || this.published || this.browser) return Promise.resolve();
    const bonjour = this.bonjour;
    this.bonjour = null;
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, 1000);
      try {
        bonjour.destroy(() => {
          clearTimeout(timer);
          resolve();
        });
      } catch {
        clearTimeout(timer);
        resolve();
      }
    });
  }

  // ----------------------------------------------------------------- hosting

  /** What the host screen shows and what the host's own client connects to. */
  hostInfo() {
    if (!this.relay) return null;
    return {
      port: this.relay.port,
      url: `ws://127.0.0.1:${this.relay.port}`,
      addresses: this.lanAddresses(),
      computerName: computerName(),
      advertised: Boolean(this.published),
      localNetwork: this.localNetwork,
    };
  }

  /** Starts the relay on all interfaces. Idempotent while already hosting. */
  startHost() {
    return this.enqueue(async () => {
      if (!this.relay) {
        this.relay = await this.startRelay({
          host: "0.0.0.0",
          port: this.defaultPort,
          fallbackToFreePort: true,
          lanInfo: true,
          log: this.log,
        });
        this.log(`[lan] hosting on 0.0.0.0:${this.relay.port}`);
      }
      return this.hostInfo();
    });
  }

  /** Advertises the open room over mDNS. Call after the room code is known. */
  announce({ name, code } = {}) {
    return this.enqueue(async () => {
      if (!this.relay) throw new Error("Not hosting.");
      await this.unpublish();
      this.announcement = {
        name: cleanName(name, "Host"),
        code: typeof code === "string" ? code.toUpperCase().slice(0, 12) : "",
      };
      this.publish(this.announcement);
    })
      .then(() => this.checkLocalNetwork())
      .then(() => this.hostInfo());
  }

  publish({ name, code }) {
    const bonjour = this.ensureBonjour();
    const service = bonjour.publish({
      // Instance names must be unique on the network; two hosts both called
      // "Tu" would clash without the computer name.
      name: `${name} @ ${computerName()}`.slice(0, 63),
      type: this.serviceType,
      protocol: "tcp",
      port: this.relay.port,
      disableIPv6: true,
      txt: { v: String(this.protocolVersion), code, name },
    });
    service.on?.("error", (error) => this.log(`[lan] mDNS publish error: ${error?.message ?? error}`));
    this.published = service;
    this.log(`[lan] advertising _${this.serviceType}._tcp "${service.name}" port ${this.relay.port} code ${code}`);
  }

  /** Withdraws the advertisement (sends an mDNS goodbye). Relay keeps running. */
  unannounce() {
    return this.enqueue(async () => {
      await this.unpublish();
      await this.releaseBonjourIfIdle();
    });
  }

  unpublish() {
    const service = this.published;
    if (!service) return Promise.resolve();
    this.published = null;
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, 1000);
      try {
        service.stop(() => {
          clearTimeout(timer);
          resolve();
        });
      } catch {
        clearTimeout(timer);
        resolve();
      }
    });
  }

  /** Stops advertising and closes the relay (drops every connected player). */
  stopHost() {
    return this.enqueue(async () => {
      await this.unpublish();
      this.announcement = null;
      const relay = this.relay;
      this.relay = null;
      if (relay) {
        await relay.close();
        this.log("[lan] hosting stopped");
      }
      await this.releaseBonjourIfIdle();
    });
  }

  isHosting() {
    return this.relay !== null;
  }

  // ---------------------------------------------------------------- browsing

  describe(service) {
    const referer = service.referer?.family === "IPv4" ? service.referer.address : null;
    const listed = (service.addresses ?? []).filter((address) => /^\d+\.\d+\.\d+\.\d+$/.test(address));
    // Prefer the address the announcement actually arrived from - it is by
    // construction reachable from here, unlike a VPN address in the A records.
    const host = referer ?? listed[0] ?? null;
    if (!host || !service.port) return null;
    const txt = service.txt ?? {};
    return {
      id: service.fqdn ?? `${service.name}:${service.port}`,
      name: cleanName(txt.name, cleanName(service.name, "Host")),
      computer: typeof service.host === "string" ? service.host.replace(/\.local\.?$/i, "") : "",
      host,
      port: service.port,
      code: typeof txt.code === "string" ? txt.code : "",
      version: Number(txt.v) || null,
      compatible: Number(txt.v) === this.protocolVersion,
    };
  }

  currentHosts() {
    if (!this.browser) return [];
    const ownFqdn = this.published?.fqdn ?? null;
    const hosts = [];
    for (const service of this.browser.services ?? []) {
      if (ownFqdn && service.fqdn === ownFqdn) continue; // never list ourselves
      const host = this.describe(service);
      if (host) hosts.push(host);
    }
    return hosts.sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
  }

  pushHosts(force = false) {
    const hosts = this.currentHosts();
    const json = JSON.stringify(hosts);
    if (!force && json === this.lastHostsJson) return;
    this.lastHostsJson = json;
    this.onHosts?.(hosts);
  }

  /** Starts live discovery; `onHosts(list)` fires on every change. */
  startBrowse(onHosts) {
    return this.enqueue(async () => {
      this.onHosts = onHosts;
      if (!this.browser) this.startBrowser();
      this.pushHosts(true);
    })
      .then(() => this.checkLocalNetwork())
      .then(() => this.currentHosts());
  }

  startBrowser() {
    const bonjour = this.ensureBonjour();
    const browser = bonjour.find({ type: this.serviceType, protocol: "tcp" });
    const changed = () => this.pushHosts();
    browser.on("up", changed);
    browser.on("down", changed);
    browser.on("txt-update", changed);
    browser.on("srv-update", changed);
    this.browser = browser;
    // Re-query periodically (a host that started before us answers) and drop
    // hosts that vanished without a goodbye (lid closed, Wi-Fi lost).
    this.browseTimer = setInterval(() => {
      try {
        browser.update();
        browser.expire();
      } catch (error) {
        this.log(`[lan] browse refresh failed: ${error?.message ?? error}`);
      }
      this.pushHosts();
    }, BROWSE_REFRESH_MS);
    this.browseTimer.unref?.();
  }

  stopBrowser() {
    if (this.browseTimer) clearInterval(this.browseTimer);
    this.browseTimer = null;
    const browser = this.browser;
    this.browser = null;
    try {
      browser?.stop();
    } catch {
      /* already stopped */
    }
  }

  stopBrowse() {
    return this.enqueue(async () => {
      this.onHosts = null;
      this.lastHostsJson = "";
      this.stopBrowser();
      await this.releaseBonjourIfIdle();
    });
  }

  // ------------------------------------------------------------------ probing

  /**
   * Asks a host (discovered or hand-typed) for its open room.
   * @returns {Promise<{ ok: true, host: string, port: number, url: string, name: string, code: string }
   *                  | { ok: false, reason: "bad-address"|"unreachable"|"not-a-host"|"bad-version"|"no-room", host?: string, port?: number }>}
   */
  async probe(address) {
    const target = typeof address === "string" ? parseHostAddress(address, this.defaultPort) : null;
    if (!target) return { ok: false, reason: "bad-address" };
    const { host, port } = target;
    let body;
    try {
      const response = await fetch(`http://${host}:${port}/lan`, {
        signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
        redirect: "error",
      });
      if (!response.ok) return { ok: false, reason: "not-a-host", host, port };
      body = await response.json();
    } catch (error) {
      const reason = error?.name === "SyntaxError" ? "not-a-host" : "unreachable";
      return { ok: false, reason, host, port };
    }
    if (!body || body.ok !== true || !Array.isArray(body.rooms)) {
      return { ok: false, reason: "not-a-host", host, port };
    }
    if (body.v !== this.protocolVersion) return { ok: false, reason: "bad-version", host, port };
    const room = body.rooms.find((entry) => typeof entry?.code === "string");
    if (!room) return { ok: false, reason: "no-room", host, port };
    return {
      ok: true,
      host,
      port,
      url: `ws://${host}:${port}`,
      name: cleanName(room.name, "Host"),
      code: room.code,
    };
  }

  // ----------------------------------------------------------------- teardown

  /** Stops everything. Used on window close, reload and app quit. */
  async dispose() {
    await this.stopBrowse();
    await this.stopHost();
  }
}

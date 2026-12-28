/**
 * DESKTOP LAN BRIDGE - typed view of `window.desktop.lan`.
 *
 * The Electron shell (desktop/src/preload.cjs) injects `window.desktop` into
 * the page; a plain browser has no such object. Everything same-Wi-Fi goes
 * through here: the renderer never opens a listening socket or speaks mDNS
 * itself, it asks the main process to.
 *
 * Shapes mirror desktop/src/lan.js and server/lanAddresses.js.
 */

export interface LanAddress {
  /** IPv4 address another machine on the network can type. */
  address: string;
  /** OS interface name, e.g. "en0". */
  iface: string;
  /** RFC 1918 address (what a home router hands out). */
  private: boolean;
  /** VPN/overlay interface - rarely what the other player needs. */
  tunnel: boolean;
}

/**
 * Whether the operating system lets the app use the local network.
 * "blocked" = macOS Local Network privacy has refused the app: discovery,
 * advertising and joining another computer all fail silently until the player
 * allows it in System Settings > Privacy & Security > Local Network.
 */
export type LanNetworkStatus = "ok" | "blocked" | "offline" | "unknown";

export interface LanHostInfo {
  port: number;
  /** Loopback URL the host's own client connects to. */
  url: string;
  /** Most likely LAN address first. */
  addresses: LanAddress[];
  computerName: string;
  advertised: boolean;
  localNetwork: LanNetworkStatus;
}

export interface LanDiscoveredHost {
  /** Stable key (the mDNS instance name). */
  id: string;
  /** The hosting player's name. */
  name: string;
  /** The hosting computer's name. */
  computer: string;
  host: string;
  port: number;
  /** Room code from the advertisement ("" when absent). */
  code: string;
  version: number | null;
  /** False when the host runs a different protocol version. */
  compatible: boolean;
}

export type LanProbeFailure = "bad-address" | "unreachable" | "not-a-host" | "bad-version" | "no-room";

export type LanProbeResult =
  | { ok: true; host: string; port: number; url: string; name: string; code: string }
  | { ok: false; reason: LanProbeFailure; host?: string; port?: number };

export interface DesktopLanApi {
  /** Starts the relay on this machine, bound to every interface. */
  startHost(): Promise<LanHostInfo>;
  /** Advertises the open room on the local network (mDNS/Bonjour). */
  announce(room: { name: string; code: string }): Promise<LanHostInfo>;
  /** Stops advertising; the relay and a running game stay up. */
  unannounce(): Promise<void>;
  /** Stops advertising and shuts the relay down. */
  stopHost(): Promise<void>;
  /** Starts live discovery; resolves with the hosts known right now. */
  startBrowse(): Promise<LanDiscoveredHost[]>;
  stopBrowse(): Promise<void>;
  /** Subscribes to discovery changes. Returns an unsubscribe function. */
  onHosts(listener: (hosts: LanDiscoveredHost[]) => void): () => void;
  /** Asks "IP[:port]" for its open room. */
  probe(address: string): Promise<LanProbeResult>;
  /** Re-measures local network access (cheap; safe to poll every few seconds). */
  checkLocalNetwork(): Promise<{ localNetwork: LanNetworkStatus }>;
}

export interface DesktopVoiceApi {
  /** Speaks a short line in the school's recorded voice. MP3 bytes, or null when it cannot. */
  synth(text: string, lang: string): Promise<Uint8Array | null>;
}

export interface DesktopApi {
  isDesktop: true;
  platform: string;
  lan: DesktopLanApi;
  /** Absent in shells older than the chess school's narration. */
  voice?: DesktopVoiceApi;
}

declare global {
  interface Window {
    desktop?: DesktopApi;
  }
}

/** The LAN bridge, or null in a plain browser (the lobby then stays online-only). */
export function getDesktopLan(): DesktopLanApi | null {
  if (typeof window === "undefined") return null;
  const lan = window.desktop?.lan;
  return lan && typeof lan.startHost === "function" ? lan : null;
}

/** "192.168.1.20:8787" - what the host reads out and the joiner types. */
export function formatLanAddress(address: string, port: number): string {
  return `${address}:${port}`;
}

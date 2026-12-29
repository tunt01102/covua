// Which addresses can another machine on the same Wi-Fi/LAN reach us on?
//
// Shared by the desktop host screen ("tell your opponent to type this") and
// the LAN end-to-end test. Pure node:os, no dependencies.

import { networkInterfaces } from "node:os";

const TUNNEL_IFACE = /^(utun|tun|tap|ipsec|ppp|wg|tailscale|zt)/i;
/** Cards Windows makes for WSL, Docker and virtual machines: nobody else on the network can reach them. */
const VIRTUAL_IFACE = /^(vEthernet \((nat|WSL|Default Switch|Docker)|VirtualBox|VMware)/i;

function octets(address) {
  return address.split(".").map((part) => Number(part));
}

/** RFC 1918 private ranges - what a home/office router hands out. */
export function isPrivateIPv4(address) {
  const [a, b] = octets(address);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function rank(entry) {
  // Wi-Fi/Ethernet on a home router first; VPN/overlay style addresses last.
  if (entry.tunnel) return 3;
  const [a] = octets(entry.address);
  if (a === 192) return 0;
  if (entry.private) return 1;
  return 2;
}

/**
 * Non-loopback IPv4 addresses of this machine, most likely LAN address first.
 * Link-local (169.254/16) is dropped: it means "no DHCP", nothing can join.
 * VPN/overlay interfaces (utun, tun, wg, ... or a /32 netmask) and the cards of
 * virtual machines are kept but sorted last and flagged `tunnel`, so the UI can
 * de-emphasise them.
 *
 * @returns {{ address: string, iface: string, private: boolean, tunnel: boolean }[]}
 */
export function lanAddresses(interfaces = networkInterfaces()) {
  const out = [];
  for (const [iface, entries] of Object.entries(interfaces)) {
    for (const entry of entries ?? []) {
      const family = typeof entry.family === "string" ? entry.family : `IPv${entry.family}`;
      if (family !== "IPv4" || entry.internal) continue;
      if (entry.address.startsWith("169.254.")) continue;
      out.push({
        address: entry.address,
        iface,
        private: isPrivateIPv4(entry.address),
        tunnel: entry.netmask === "255.255.255.255" || TUNNEL_IFACE.test(iface) || VIRTUAL_IFACE.test(iface),
      });
    }
  }
  return out.sort((x, y) => rank(x) - rank(y));
}

/** The single best guess, or null when the machine is offline. */
export function primaryLanAddress(interfaces) {
  return lanAddresses(interfaces)[0]?.address ?? null;
}

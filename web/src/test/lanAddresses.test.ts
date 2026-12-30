import { describe, expect, it } from "vitest";

import { lanAddresses } from "../../../server/lanAddresses.js";

const card = (address: string, netmask = "255.255.255.0") => [{ address, netmask, family: "IPv4", internal: false, mac: "", cidr: null }];

/** The address the host screen tells the other player to type. */
const shown = (cards: Record<string, unknown>) => lanAddresses(cards as never)[0]?.address;

describe("the address a host is told to give out", () => {
  it.each(["vEthernet (nat)", "vEthernet (Default Switch)", "vEthernet (WSL (Hyper-V firewall))", "VirtualBox Host-Only Network", "VMware Network Adapter VMnet8"])(
    "is not the one of a virtual card only this computer can reach: %s",
    (virtual) => {
      expect(shown({ [virtual]: card("192.168.208.1"), Ethernet: card("10.1.0.103") })).toBe("10.1.0.103");
    },
  );

  it("may be a Hyper-V switch the owner joined to the real network", () => {
    expect(shown({ "vEthernet (External)": card("192.168.1.20") })).toBe("192.168.1.20");
    expect(lanAddresses({ "vEthernet (External)": card("192.168.1.20") } as never)[0].tunnel).toBe(false);
  });

  it("still lists a virtual address when there is no other", () => {
    expect(shown({ "vEthernet (nat)": card("192.168.208.1") })).toBe("192.168.208.1");
  });
});

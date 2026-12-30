// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { startRelay } from "../../../server/relay.js";
import { GameController } from "../core/gameController";
import { OnlineBridge } from "../net/onlineBridge";
import { OnlineClient } from "../net/onlineClient";

const until = async (done: () => boolean, what: string) => {
  for (let i = 0; i < 200 && !done(); i += 1) await new Promise((resolve) => setTimeout(resolve, 20));
  if (!done()) throw new Error(`never happened: ${what}`);
};

describe("two boards on one relay", () => {
  const cleanups: (() => unknown)[] = [];
  afterEach(async () => {
    for (const cleanup of cleanups.splice(0).reverse()) await cleanup();
  });

  it("the game starts on both boards, although each board is connected only after its seat was confirmed", async () => {
    const relay = await startRelay({ host: "127.0.0.1", port: 0, lanInfo: true, log: () => {} });
    cleanups.push(() => relay.close());
    const player = () => {
      const client = new OnlineClient();
      const controller = new GameController();
      client.setUrl(`ws://127.0.0.1:${relay.port}`);
      cleanups.push(() => (client.dispose(), controller.dispose()));
      return { client, controller, bridge: null as OnlineBridge | null };
    };
    const [host, guest] = [player(), player()];
    // As the lobby does it: the host sits down when the hall is full, the guest as soon as there is a seat.
    const sit = (who: typeof host) => (who.bridge ??= new OnlineBridge(who.client, who.controller, { onResync: () => {}, onNotice: () => {} }));
    let code = "";
    host.client.on("seated", (seat) => void (code = seat.code));
    host.client.on("state", (state) => void (state.players.length === 2 && sit(host)));
    guest.client.on("seated", () => void sit(guest));

    host.client.host("Host", "w", null);
    await until(() => code !== "", "the hall opens");
    guest.client.join("Guest", code);
    await until(() => host.controller.isHumanTurn(), "the host may move");

    expect(host.bridge!.submitMove("e2", "e4")).toBe(true);
    await until(() => guest.controller.isHumanTurn(), "the guest sees the move and may answer");
    expect(guest.bridge!.submitMove("e7", "e5")).toBe(true);
    await until(() => host.controller.getSnapshot().moves.length === 2, "the host sees the answer");
    expect(guest.controller.getSnapshot().fen).toBe(host.controller.getSnapshot().fen);
  });
});

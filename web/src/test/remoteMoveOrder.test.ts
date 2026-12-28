import { describe, expect, it } from "vitest";
import { GameController } from "../core/gameController";

describe("remote move ordering", () => {
  it("never animates the opponent's reply on top of a move still being performed", async () => {
    const controller = new GameController();
    let running = 0;
    let mostAtOnce = 0;
    const order: string[] = [];
    // Stands in for a capture duel: every move takes a while to perform.
    controller.setAnimator(async (event) => {
      running += 1;
      mostAtOnce = Math.max(mostAtOnce, running);
      order.push(`start ${event.san}`);
      await new Promise((resolve) => setTimeout(resolve, 150));
      order.push(`end ${event.san}`);
      running -= 1;
    });
    controller.start({ mode: "hotseat", difficulty: "medium", playerColor: "w", clockMinutes: null });

    // Our move starts; the opponent's reply arrives while it is still on stage.
    const mine = controller.tryMove("e2", "e4");
    await new Promise((resolve) => setTimeout(resolve, 20));
    const theirs = controller.applyRemoteMove("e7", "e5");

    expect(await mine).toBe(true);
    expect(await theirs).toBe(true);
    expect(mostAtOnce).toBe(1);
    expect(order).toEqual(["start e4", "end e4", "start e5", "end e5"]);
    controller.dispose();
  });
});

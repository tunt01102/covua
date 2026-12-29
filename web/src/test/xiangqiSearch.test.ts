import { describe, expect, it } from "vitest";
import { Xiangqi } from "../../../server/rules/xiangqi.js";
import { MATE, Searcher, type SearchLevel } from "../xiangqi/ai/search";

const level = (depth: number, budgetMs = 4000): SearchLevel => ({ depth, budgetMs, quiescence: true, blunder: 0 });
const steady = () => 0;

describe("xiangqi: the built-in search", () => {
  it("finds a mate in one and a mate in two", () => {
    const one = new Searcher().search(new Xiangqi("4k4/R8/1R7/9/9/9/9/9/9/3K5 w - - 0 1"), level(3), steady)!;
    expect(["b8b10"]).toContain(one.action);
    expect(one.score).toBeGreaterThan(MATE - 10);
    const game = new Xiangqi("4k4/9/9/R8/1R7/9/9/9/9/3K5 w - - 0 1");
    const search = new Searcher();
    for (let i = 0; i < 5 && !game.outcome(); i += 1) game.play(search.search(game, level(5), steady)!.action);
    expect(game.outcome()).toEqual({ winner: "w", reason: "checkmate" });
  });

  it("takes a chariot left hanging and does not lose its own", () => {
    const game = new Xiangqi("4k4/9/9/9/4r4/9/9/4R4/4A4/3K1A3 w - - 0 1");
    expect(new Searcher().search(game, level(3), steady)!.action).toBe("e3e6");
    // The soldier is guarded by a horse: taking it costs the chariot.
    const bait = new Xiangqi("3k5/9/2n6/9/3p5/9/9/3R5/9/4K4 w - - 0 1");
    expect(new Searcher().search(bait, level(4), steady)!.action).not.toBe("d3d6");
  });

  it("does not walk into losing by perpetual check", () => {
    // Red can check for ever; the third time round that loses, so it must stop.
    const game = new Xiangqi("4k4/9/9/9/9/9/9/9/8R/3K5 w - - 0 1");
    const search = new Searcher();
    for (let i = 0; i < 24 && !game.outcome(); i += 1) game.play(search.search(game, level(3, 300), steady)!.action);
    expect(game.outcome()?.reason).not.toBe("perpetual");
  });

  it("counts a repeated position as a draw, and as a win against endless checks", () => {
    // Black is a chariot down, but one step back repeats the start.
    const lost = new Xiangqi("4k4/9/9/9/9/9/9/9/9/R4K3 w - - 0 1");
    for (const move of ["a1a2", "e10e9", "a2a1"]) lost.play(move);
    expect(new Searcher().search(lost, level(1), steady)).toMatchObject({ action: "e9e10", score: 0 });
    // Red checks round and round: stepping back into the circle makes Red the one who loses.
    const chased = new Xiangqi("4k4/9/R8/9/9/9/9/9/9/5K3 w - - 0 1");
    for (const move of ["a8a10", "e10e9", "a10a9", "e9e10", "a9a10"]) expect(chased.play(move), move).not.toBeNull();
    expect(new Searcher().search(chased, level(2), steady)!.score).toBeGreaterThan(MATE - 300);
  });

  it("keeps to its thinking time and leaves the position as it found it", () => {
    const game = new Xiangqi();
    for (const move of ["h3e3", "h10g8", "h1g3", "i10h10"]) game.play(move);
    const before = game.fen();
    const started = performance.now();
    const found = new Searcher().search(game, level(30, 400))!;
    expect(performance.now() - started).toBeLessThan(900);
    expect(found.depth).toBeGreaterThanOrEqual(4);
    expect(game.fen()).toBe(before);
    expect(game.legal()).toContain(found.action);
  });

  it("each level is stronger than the one below: the club player beats the beginner", () => {
    let seed = 5;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const search = new Searcher();
    for (const strong of ["w", "b"]) {
      const game = new Xiangqi();
      while (!game.outcome() && game.moves.length < 160) {
        const weak = { depth: 0, budgetMs: 50, quiescence: false, blunder: 1 };
        game.play(search.search(game, game.turn() === strong ? level(3, 120) : weak, random)!.action);
      }
      expect(game.outcome()?.winner).toBe(strong);
    }
  }, 60000);
});

import { describe, expect, it } from "vitest";
import { START_FEN, Xiangqi, legalMoveCodes } from "../../../server/rules/xiangqi.js";
import oracle from "./fixtures/xiangqi-legal.json";

const play = (game: Xiangqi, ...actions: string[]) => actions.map((action) => game.play(action));

function perft(cells: Int8Array, black: 0 | 1, depth: number): number {
  let nodes = 0;
  for (const move of legalMoveCodes(cells, black)) {
    if (depth === 1) {
      nodes += 1;
      continue;
    }
    const from = Math.floor(move / 90);
    const to = move % 90;
    const taken = cells[to];
    cells[to] = cells[from];
    cells[from] = 0;
    nodes += perft(cells, black ? 0 : 1, depth - 1);
    cells[from] = cells[to];
    cells[to] = taken;
  }
  return nodes;
}

describe("xiangqi: legal moves", () => {
  it("agrees with Fairy-Stockfish on positions from random games", () => {
    expect(oracle.positions.length).toBeGreaterThan(100);
    for (const position of oracle.positions) {
      const game = new Xiangqi(position.fen);
      expect(game.legal().sort().join(" "), position.fen).toBe(position.moves);
      expect(game.inCheck(), position.fen).toBe(position.check);
    }
  });

  it("counts the same game tree as Fairy-Stockfish", () => {
    const { cells } = new Xiangqi();
    expect([1, 2, 3].map((depth) => perft(cells, 0, depth))).toEqual([44, 1920, 79666]);
  });

  it("does not let the generals face each other", () => {
    const game = new Xiangqi("4k4/9/9/9/4N4/9/9/9/9/4K4 w - - 0 1");
    expect(game.legal("e6")).toEqual([]);
    expect(game.play("e6d8")).toBeNull();
    // Off that file the same horse is free.
    expect(new Xiangqi("4k4/9/9/9/3N5/9/9/9/9/3K5 w - - 0 1").legal("d6").length).toBe(8);
  });

  it("refuses moves out of turn, malformed input and moves after the end", () => {
    const game = new Xiangqi();
    expect(game.play("h8e8")).toBeNull();
    expect(game.play("h3e3", "b")).toBeNull();
    for (const junk of ["", "h3", "z9z9", "h3e3x", null, 7, {}]) expect(game.play(junk as string)).toBeNull();
    expect(game.fen()).toBe(START_FEN);
    const over = new Xiangqi("4k4/R8/1R7/9/9/9/9/9/9/3K5 w - - 0 1");
    expect(over.play("b8b10")).not.toBeNull();
    expect(over.outcome()?.reason).toBe("checkmate");
    expect(over.play("e10e9")).toBeNull();
  });
});

describe("xiangqi: how a game ends", () => {
  it("checkmate wins, and having no move loses as well", () => {
    expect(new Xiangqi("3Rk4/4a4/9/9/9/9/9/9/9/3K1R3 b - - 0 1").outcome()?.reason ?? "goes on").toBe("goes on");
    expect(new Xiangqi("R3k4/R8/9/9/9/9/9/9/9/3K5 b - - 0 1").outcome()).toEqual({ winner: "w", reason: "checkmate" });
    // Nothing attacks Black's lone general: with a square to go to it plays on, without one it has lost.
    expect(new Xiangqi("3k5/9/9/9/9/9/9/9/4R4/5K3 b - - 0 1").outcome()).toBeNull();
    expect(new Xiangqi("3k5/4R4/9/9/9/9/9/9/9/4K4 b - - 0 1").outcome()).toEqual({ winner: "w", reason: "stalemate" });
  });

  it("the side that only gives check loses a repeated position", () => {
    const game = new Xiangqi("4k4/9/9/9/9/9/9/9/8R/3K5 w - - 0 1");
    // The rook chases the general up and down the middle file.
    play(game, "i2e2", "e10f10", "e2f2", "f10e10", "f2e2", "e10f10", "e2f2", "f10e10", "f2e2");
    expect(game.outcome()).toEqual({ winner: "b", reason: "perpetual" });
  });

  it("a repeated position without that is a draw", () => {
    const game = new Xiangqi();
    for (let round = 0; round < 2; round += 1) play(game, "h1g3", "h10g8", "g3h1", "g8h10");
    expect(game.outcome()).toEqual({ winner: null, reason: "repetition" });
  });

  it("moves taken back do not count towards a repetition", () => {
    const game = new Xiangqi();
    for (let round = 0; round < 6; round += 1) {
      play(game, "h1g3", "h10g8", "g3h1", "g8h10");
      expect(game.outcome()).toBeNull();
      for (let i = 0; i < 4; i += 1) game.undo();
    }
  });

  it("is drawn when nobody can cross the river, or nothing is taken for sixty moves each", () => {
    expect(new Xiangqi("4k4/4a4/9/9/9/9/9/9/4A4/3K5 w - - 0 1").outcome()).toEqual({ winner: null, reason: "material" });
    expect(new Xiangqi("4k4/9/9/9/9/9/9/9/R8/3K5 w - - 120 99").outcome()).toEqual({ winner: null, reason: "quiet" });
    expect(new Xiangqi("4k4/9/9/9/9/9/9/9/R8/3K5 w - - 119 99").outcome()).toBeNull();
  });
});

describe("xiangqi: records", () => {
  it("writes moves the Vietnamese and the international way", () => {
    const game = new Xiangqi();
    const records = play(game, "h3e3", "h10g8", "h1g3", "i10h10", "g4g5", "e7e6");
    expect(records.map((record) => record?.text.vi)).toEqual(["P2-5", "M8.7", "M2.3", "X9-8", "B3.1", "B5.1"]);
    expect(records.map((record) => record?.text.en)).toEqual(["C2=5", "H8+7", "H2+3", "R9=8", "P3+1", "P5+1"]);
  });

  it("tells two pieces on one file apart by who is in front", () => {
    const game = new Xiangqi("4k4/9/9/9/2R6/9/2R6/9/9/3K5 w - - 0 1");
    expect(game.play("c6c7")?.text).toEqual({ vi: "Xt.1", en: "+R+1" });
    game.undo();
    expect(game.play("c4d4")?.text).toEqual({ vi: "Xs-6", en: "-R=6" });
  });

  it("undo gives back exactly the position before", () => {
    const game = new Xiangqi();
    const before: string[] = [];
    let seed = 3;
    for (let i = 0; i < 80 && !game.outcome(); i += 1) {
      before.push(game.fen());
      const legal = game.legal();
      seed = (seed * 48271) % 2147483647;
      game.play(legal[seed % legal.length]);
    }
    while (before.length) {
      game.undo();
      expect(game.fen()).toBe(before.pop());
    }
    expect(game.undo()).toBeNull();
  });

  it("rejects positions that cannot be", () => {
    const game = new Xiangqi();
    for (const bad of ["", "9/9 w", "4k4/9/9/9/9/9/9/9/9/9 w - - 0 1", "4k4/9/9/9/9/9/9/9/9/4K4 w - - 0 1", "4k4/9/9/9/9/4K4/9/9/9/9 w - - 0 1"]) expect(game.load(bad), bad).toBe(false);
    expect(game.fen()).toBe(START_FEN);
  });
});

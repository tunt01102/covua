import { createRequire } from "node:module";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BLACK, Go, WHITE, emptyBoard, pointIndex, pointName } from "../../../server/rules/go.js";
import { GLOBALS, PASS, PLANES, encode, readLadders } from "../go/ai/features";
import { NetSearch, playoutSearch, type Judge, type Judgement } from "../go/ai/search";

const random = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const play = (game: Go, ...actions: string[]) => {
  for (const action of actions) expect(game.play(action), action).not.toBeNull();
  return game;
};

describe("Go: what the network is shown", () => {
  // White E5 is running in a ladder: Black to play catches it whichever way it turns.
  const ladder = () => play(new Go(emptyBoard(9)), "D5", "E5", "E4", "A1", "F4");

  it("reads a working ladder, and one broken by a stone in the way", () => {
    const { cells } = ladder();
    const read = readLadders(cells, 9);
    expect(read.laddered[pointIndex("E5", 9)]).toBe(1);
    expect(read.working[pointIndex("E6", 9)] & WHITE).toBe(WHITE);
    const broken = Int8Array.from(cells);
    broken[pointIndex("G7", 9)] = WHITE;
    expect(readLadders(broken, 9).laddered[pointIndex("E5", 9)]).toBe(0);
  });

  it("lays out stones, liberties, history, ko and komi from the mover's side", () => {
    const game = ladder();
    const spatial = new Float32Array(PLANES * 81);
    const global = new Float32Array(GLOBALS);
    const at = (plane: number, point: string) => spatial[plane * 81 + pointIndex(point, 9)];
    encode({ size: 9, color: WHITE, komi: 7.5, boards: [{ cells: game.cells }], moves: [pointIndex("A1", 9), pointIndex("F4", 9)], banned: [pointIndex("C3", 9)] }, spatial, global);
    expect(spatial.slice(0, 81).every((value) => value === 1)).toBe(true);
    expect([at(1, "E5"), at(2, "E5"), at(1, "D5"), at(2, "D5")]).toEqual([1, 0, 0, 1]);
    // E5 has two liberties, D5 three.
    expect([at(3, "E5"), at(4, "E5"), at(5, "E5"), at(5, "D5")]).toEqual([0, 1, 0, 1]);
    expect(at(6, "C3")).toBe(1);
    expect([at(9, "F4"), at(10, "A1"), at(9, "A1")]).toEqual([1, 1, 0]);
    expect(at(14, "E5")).toBe(1);
    expect(global[5]).toBeCloseTo(7.5 / 20);
    encode({ size: 9, color: BLACK, komi: 7.5, boards: [{ cells: game.cells }], moves: [PASS], banned: [] }, spatial, global);
    expect(global[5]).toBeCloseTo(-7.5 / 20);
    expect([global[0], global[14]]).toEqual([1, 1]);
    expect(at(17, "E6")).toBe(1);
  });
});

describe("Go: random playouts", () => {
  it("never throws a stone away on an empty edge, however weak", () => {
    for (const level of [{ engine: "playout", playouts: 60, budgetMs: 300, blunder: 0.35 }, { engine: "playout", playouts: 300, budgetMs: 300, blunder: 0.05 }] as const) {
      for (let i = 0; i < 40; i += 1) {
        const action = playoutSearch(new Go(), level)!.action;
        expect(["A", "B", "H", "J"].includes(action[0]) || ["1", "2", "8", "9"].includes(action[1]), action).toBe(false);
      }
    }
  });

  it("captures a group in atari and passes when the board is finished", () => {
    // Sixteen White stones hang on A4: whoever plays there wins the game.
    const game = new Go("9 9/1X1X1X1X1/XXXXXXXXX/OOOOOOOOX/OOOOOOOOX/1XXXXXXXX/OOOOOOOOO/1O1O1O1O1/9 b 7.5");
    expect(playoutSearch(game, { engine: "playout", playouts: 400, budgetMs: 5000, blunder: 0 }, random(1))!.action).toBe("A4");
    const done = new Go("9 3XO4/3XO4/3XO4/3XO4/3XO1O2/3XO4/3XO4/3XO4/3XO4 b 7.5");
    done.play("pass");
    expect(playoutSearch(done, { engine: "playout", playouts: 200, budgetMs: 5000, blunder: 0 }, random(1))!.action).toBe("pass");
  });
});

describe("Go: the network", () => {
  const require = createRequire(import.meta.url);
  const ort = require("onnxruntime-node");
  const session = ort.InferenceSession.create(path.resolve(import.meta.dirname, "../../games/go/public/engine/go.onnx"));
  const soft = (values: number[]) => {
    const top = Math.max(...values);
    const raised = values.map((value) => Math.exp(value - top));
    const sum = raised.reduce((a, b) => a + b);
    return raised.map((value) => value / sum);
  };
  const judge: Judge = async (positions) => {
    const net = await session;
    const out: Judgement[] = [];
    for (const position of positions) {
      const count = position.size ** 2;
      const spatial = new Float32Array(PLANES * count);
      const global = new Float32Array(GLOBALS);
      encode(position, spatial, global);
      const result = await net.run({ spatial: new ort.Tensor("float32", spatial, [1, PLANES, position.size, position.size]), global: new ort.Tensor("float32", global, [1, GLOBALS]) });
      const policy = soft([...result.policy.data, result.pass.data[0]]);
      const value = soft([...result.value.data]);
      out.push({ policy: Float32Array.from(policy.slice(0, count)), pass: policy[count], win: value[0] + value[2] / 2, lead: result.score.data[2] * 20, ownership: Float32Array.from(result.ownership.data as Float32Array, Math.tanh) });
    }
    return out;
  };

  it("opens in a corner on the big board and in the middle of the small one", async () => {
    const search = new NetSearch(judge);
    const small = await search.search(new Go(emptyBoard(9)), { visits: 1, budgetMs: 9000, temperature: 0 });
    expect(["E5", "D5", "E4", "F5", "E6", "D4", "F6", "D6", "F4"]).toContain(small!.action);
    expect(small!.chance).toBeGreaterThan(0.35);
    expect(small!.chance).toBeLessThan(0.65);
    const big = await search.search(new Go(emptyBoard(19)), { visits: 1, budgetMs: 9000, temperature: 0 });
    const index = pointIndex(big!.action, 19);
    const edge = (line: number) => Math.min(line, 18 - line);
    expect([2, 3]).toContain(edge(index % 19));
    expect([2, 3]).toContain(edge(Math.floor(index / 19)));
  });

  it("knows who is winning a finished board, and passes", async () => {
    const game = new Go("9 3XO4/3XO4/3XO4/3XO4/3XO1O2/3XO4/3XO4/3XO4/3XO4 b 7.5");
    const judged = await new NetSearch(judge).search(game, { visits: 16, budgetMs: 9000, temperature: 0 });
    expect(judged!.chance).toBeLessThan(0.1);
    expect(judged!.lead).toBeLessThan(-10);
    game.play("pass");
    expect((await new NetSearch(judge).search(game, { visits: 16, budgetMs: 9000, temperature: 0 }))!.action).toBe("pass");
  });

  it("beats the random playouts with either colour, in games that end properly", async () => {
    const next = random(4);
    for (const strong of ["b", "w"]) {
      const game = new Go(emptyBoard(9));
      while (game.phase() === "play" && game.moves.length < 220) {
        const found = game.turn() === strong
          ? await new NetSearch(judge).search(game, { visits: 1, budgetMs: 2000, temperature: 0 }, next)
          : playoutSearch(game, { engine: "playout", playouts: 150, budgetMs: 2000, blunder: 0 }, next);
        expect(game.play(found!.action), pointName(0, 9)).not.toBeNull();
      }
      game.play("accept");
      expect(game.outcome()?.winner).toBe(strong);
    }
  }, 60000);

  it("a search that has been cancelled answers nothing", async () => {
    const search = new NetSearch(judge);
    const answer = search.search(new Go(emptyBoard(9)), { visits: 50, budgetMs: 9000, temperature: 0 });
    search.cancel();
    expect(await answer).toBeNull();
  });
});

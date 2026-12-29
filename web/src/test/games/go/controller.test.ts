import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Go, emptyBoard } from "../../../../../server/rules/go.js";
import { createAnalyst, createController, exportRecord } from "../../../go/game";
import { matchFacts } from "../../../go/badges";
import { FakeEngine } from "../shared/fakeEngine";

const ai = { mode: "ai", difficulty: "easy", playerColor: "b", clockMinutes: null, setup: "9" } as const;
const hotseat = { ...ai, mode: "hotseat" } as const;
const tick = (ms = 1000) => vi.advanceTimersByTimeAsync(ms);
/** Black holds the left, White the right: 45 points against 36 and komi. */
const WALL = `9 ${Array(9).fill("4XO3").join("/")} b 7.5`;

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("Go controller", () => {
  it("opens the board size chosen, with Black to play", () => {
    const game = createController(() => new FakeEngine());
    for (const setup of ["9", "13", "19"]) {
      game.start({ ...hotseat, setup });
      expect(game.getSnapshot().fen).toBe(emptyBoard(Number(setup)));
      expect(game.getSnapshot().turn).toBe("b");
      expect(game.getSnapshot().setup).toBe(setup);
    }
  });

  it("tells the scene about a new game only once the new game can be read", () => {
    const game = createController(() => new FakeEngine());
    const seen: string[] = [];
    game.on("reset", () => seen.push(game.getSnapshot().fen));
    for (const setup of ["13", "19", "9"]) game.start({ ...hotseat, setup });
    expect(seen).toEqual([13, 19, 9].map((size) => emptyBoard(size)));
  });

  it("counts once both sides pass, with the clock stopped, and ends when the player accepts", async () => {
    const engine = new FakeEngine(() => "pass");
    const game = createController(() => engine);
    game.start({ ...ai, clockMinutes: 5, fen: WALL });
    await game.tryMove("pass", "pass");
    await tick();
    const scoring = game.getSnapshot();
    expect(scoring.phase).toBe("scoring");
    expect(scoring.scoring).toMatchObject({ dead: [], b: 45, w: 43.5 });
    expect(game.isHumanTurn()).toBe(false);
    const { blackMs, whiteMs } = scoring.clock;
    await tick(5000);
    expect(game.getSnapshot().clock).toMatchObject({ blackMs, whiteMs });
    // The computer's count is not open to marking.
    expect(await game.tryMove("mark A1", "mark A1")).toBe(false);
    expect(await game.tryMove("accept", "accept")).toBe(true);
    expect(game.getSnapshot().result).toEqual({ winner: "b", reason: "score", score: { b: 45, w: 43.5 } });
    // The agreement is stored but is not a move.
    expect(game.getSnapshot().sanList).toEqual(["pass", "pass", "accept"]);
    expect(game.getSnapshot().moves).toHaveLength(2);
  });

  it("goes back to play with the other side on move, and tells the engine only what follows", async () => {
    const engine = new FakeEngine((_, turn) => (turn === 0 ? "pass" : "J9"));
    const game = createController(() => engine);
    game.start({ ...ai, fen: WALL });
    await game.tryMove("pass", "pass");
    await tick();
    await game.tryMove("resume", "resume");
    expect(game.getSnapshot().phase).toBe("play");
    await tick();
    expect(engine.asked[1].position).toEqual({ start: WALL.replace(" b ", " w "), actions: [] });
    expect(game.getSnapshot().sanList).toEqual(["pass", "pass", "resume:b", "J9"]);
    expect(game.getSnapshot().turn).toBe("b");
    // A stored game with a resumption replays to the same board.
    const copy = createController(() => new FakeEngine());
    copy.start({ ...hotseat, fen: WALL, resume: { sans: game.getSnapshot().sanList, whiteMs: 0, blackMs: 0, violations: { illegal: 0, touch: 0 } } });
    expect(copy.getSnapshot().fen).toBe(game.getSnapshot().fen);
  });

  it("lets two people at one screen mark dead stones and take back out of the count", async () => {
    const game = createController(() => new FakeEngine());
    game.start({ ...hotseat, fen: WALL });
    await game.tryMove("pass", "pass");
    await game.tryMove("pass", "pass");
    expect(game.canMark()).toBe(true);
    await game.tryMove("mark F1", "mark F1");
    expect(game.getSnapshot().scoring?.dead).toHaveLength(9);
    expect(game.getSnapshot().scoring?.b).toBe(81);
    game.undo();
    expect(game.getSnapshot().phase).toBe("play");
    expect(game.getSnapshot().sanList).toEqual(["pass"]);
  });

  it("plays a legal pass when the engine names a point that is barred", async () => {
    const game = createController(() => new FakeEngine(() => "E5"));
    game.start(ai);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await game.tryMove("E5", "E5");
    await tick();
    expect(warn).toHaveBeenCalled();
    expect(game.getSnapshot().sanList).toEqual(["E5", "pass"]);
    warn.mockRestore();
  });

  it("rebuilds itself from the relay's record only when it differs", async () => {
    const game = createController(() => new FakeEngine());
    game.start({ ...ai, mode: "online" });
    game.setNetworkReady(true);
    await game.applyRemoteMove("E5", "E5", undefined, "b");
    const start = emptyBoard(9);
    expect(game.syncToRecord(start, ["E5"], ["b"])).toBe(false);
    expect(game.syncToRecord(start, ["E5", "pass", "pass", "accept"], ["b", "w", "b", "w"])).toBe(true);
    expect(game.getSnapshot().phase).toBe("scoring");
    expect(game.getSnapshot().scoring?.accepted).toEqual({ w: true, b: false });
  });

  it("agrees with itself in a showcase, and starts over", async () => {
    const game = createController(() => new FakeEngine(() => "pass"));
    game.start({ mode: "demo", difficulty: "easy", playerColor: "b", clockMinutes: null, setup: "13", demo: { white: "easy", black: "hard", speed: 4, autoRematch: true } });
    await tick(2500);
    expect(game.getSnapshot().status).toBe("over");
    expect(game.getSnapshot().result?.winner).toBe("w");
    await tick(7000);
    expect(game.getSnapshot().demoRound).toBe(2);
    expect(game.getSnapshot().fen).toBe(emptyBoard(13));
    game.stop();
  });

  it("counts prisoners and reports the facts the badges need", async () => {
    const game = createController(() => new FakeEngine());
    game.start(hotseat);
    for (const point of ["A2", "A1", "B1"]) await game.tryMove(point, point);
    const now = game.getSnapshot();
    expect(now.captured).toEqual([{ kind: "s", color: "w" }]);
    expect(now.materialDiff).toBe(-1);
    expect(now.moves[2]).toMatchObject({ capture: true, taken: 1 });
    expect(matchFacts({ ...now, playerColor: "b" })).toEqual({ size: 9, margin: 0, largestCapture: 1 });
  });

  it("writes SGF other programs can read", () => {
    const game = new Go(emptyBoard(9));
    for (const action of ["A1", "J9", "pass", "pass"]) game.play(action);
    game.play("accept");
    expect(exportRecord(game, { winner: "w", reason: "resignation" })).toBe("(;GM[1]FF[4]CA[UTF-8]RU[Chinese]SZ[9]KM[7.5]RE[W+R];B[ai];W[ia];B[];W[])");
  });
});

describe("Go analysis", () => {
  it("skips the agreement on the count and names seats, not colours", async () => {
    vi.useRealTimers();
    const engine = new FakeEngine(() => "E5");
    const notes = await createAnalyst(() => engine).analyse(["E5", "pass", "pass", "accept"], undefined, "class");
    expect(notes?.map((note) => note.by)).toEqual(["w", "b", "w", null]);
    // Nothing is asked about a position that is already being counted.
    expect(engine.asked).toHaveLength(3);
  });
});

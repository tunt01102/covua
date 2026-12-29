import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { START_FEN } from "../../../../../server/rules/xiangqi.js";
import { createAnalyst, createController } from "../../../xiangqi/game";
import { FakeEngine } from "../shared/fakeEngine";

const ai = { mode: "ai", difficulty: "easy", playerColor: "w", clockMinutes: null } as const;
const hotseat = { ...ai, mode: "hotseat" } as const;
const tick = (ms = 1000) => vi.advanceTimersByTimeAsync(ms);

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("xiangqi controller", () => {
  it("answers the player's move with the engine's, at the level asked for", async () => {
    const engine = new FakeEngine(() => "h10g8");
    const game = createController(() => engine);
    game.start(ai);
    expect(await game.tryMove("h3", "e3")).toBe(true);
    expect(game.getSnapshot().thinking).toBe(true);
    expect(await game.tryMove("b3", "d3")).toBe(false);
    await tick();
    expect(engine.asked[0]).toEqual({ position: { start: START_FEN, actions: ["h3e3"] }, strength: "easy" });
    const now = game.getSnapshot();
    expect(now.sanList).toEqual(["h3e3", "h10g8"]);
    expect(now.moves.map((move) => move.text?.vi)).toEqual(["P2-5", "M8.7"]);
    expect(now.turn).toBe("w");
  });

  it("takes back to the player's own turn, and the engine opens when the player is Black", async () => {
    const engine = new FakeEngine((_, turn) => ["h3e3", "h1g3"][turn]);
    const game = createController(() => engine);
    game.start({ ...ai, playerColor: "b" });
    await tick();
    expect(game.getSnapshot().sanList).toEqual(["h3e3"]);
    // Nothing of the player's own to take back yet.
    expect(game.getSnapshot().canUndo).toBe(false);
    expect(game.undo()).toBe(false);
    await game.tryMove("h10", "g8");
    await tick();
    expect(game.getSnapshot().sanList).toHaveLength(3);
    expect(game.undo()).toBe(true);
    expect(game.getSnapshot().sanList).toEqual(["h3e3"]);
    expect(game.getSnapshot().turn).toBe("b");
  });

  it("ends the game on checkmate, and a take-back brings it to life again", async () => {
    const game = createController(() => new FakeEngine());
    game.start({ ...hotseat, fen: "3k5/R8/9/9/9/9/9/9/9/1R2K4 w - - 0 1" });
    const over = vi.fn();
    game.on("gameover", over);
    await game.tryMove("b1", "b10");
    expect(over).toHaveBeenCalledWith({ winner: "w", reason: "checkmate" });
    expect(game.getSnapshot().moves[0].mate).toBe(true);
    expect(game.undo()).toBe(true);
    expect(game.getSnapshot()).toMatchObject({ status: "playing", result: null, turn: "w" });
  });

  it("falls back to the opening when a staged position is impossible", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const game = createController(() => new FakeEngine());
    game.start({ ...hotseat, fen: "nonsense" });
    expect(game.getSnapshot().fen).toBe(START_FEN);
    expect(game.syncToFen("nonsense")).toBe(false);
    expect(game.syncToRecord("nonsense", [], [])).toBe(false);
    warn.mockRestore();
  });

  it("holds an adjourned tournament game: moves, clocks and breaches", async () => {
    const engine = new FakeEngine(() => "h8e8");
    const game = createController(() => engine);
    const resume = { sans: ["h3e3", "h10g8", "h1g3"], whiteMs: 100_000, blackMs: 90_000, violations: { illegal: 1, touch: 0 } };
    game.start({ ...ai, playerColor: "w", clockMinutes: 15, incrementSeconds: 10, rules: "tournament", resume });
    expect(game.getSnapshot().sanList).toEqual(resume.sans);
    expect(game.getSnapshot().clock.whiteMs).toBe(100_000);
    await tick(600);
    // The computer had the move: it answered and gained its increment.
    expect(game.getSnapshot().sanList).toHaveLength(4);
    expect(game.getSnapshot().clock.blackMs).toBeGreaterThan(98_000);
    expect(game.undo()).toBe(false);
    // The second breach loses.
    game.reportIllegalMove();
    expect(game.getSnapshot().result).toEqual({ winner: "b", reason: "illegal" });
  });

  it("draws on time when the opponent has nothing left that can win", async () => {
    const game = createController(() => new FakeEngine());
    game.start({ ...hotseat, clockMinutes: 1, rules: "tournament", fen: "3k1a3/9/9/9/9/9/9/9/9/4K1R2 w - - 0 1" });
    await tick(61_000);
    expect(game.getSnapshot().result).toEqual({ winner: null, reason: "timeout" });
  });

  it("waits for a move to be acted out before taking the next from the network", async () => {
    const game = createController(() => new FakeEngine());
    let release = () => {};
    game.setAnimator(() => new Promise<void>((resolve) => (release = resolve)));
    game.start({ ...ai, mode: "online" });
    game.setNetworkReady(true);
    const first = game.applyRemoteMove("h3e3", "h3e3", undefined, "w");
    const second = game.applyRemoteMove("h10g8", "h10g8", undefined, "b");
    await tick(100);
    expect(game.getSnapshot().sanList).toEqual(["h3e3"]);
    release();
    await tick(100);
    release();
    expect(await first).toBe(true);
    expect(await second).toBe(true);
    expect(game.getSnapshot().sanList).toEqual(["h3e3", "h10g8"]);
  });

  it("writes the record down with the position reached", async () => {
    const game = createController(() => new FakeEngine());
    game.start(hotseat);
    await game.tryMove("h3", "e3");
    await game.tryMove("h10", "g8");
    expect(game.getSnapshot().pgn).toBe(`1. P2-5 M8.7\nFEN ${game.getSnapshot().fen}`);
  });
});

describe("xiangqi analysis", () => {
  it("marks a move that gives the game away, and says what was better in both languages", async () => {
    vi.useRealTimers();
    // Red's chances: level, still level, thrown away by the third half-move.
    const chances = [0.5, 0.5, 0.5, 0.9, 0.1];
    const engine = new FakeEngine();
    let turn = 0;
    engine.analyse = async () => ({ action: "h1g3", chance: chances[turn], lead: 0, depth: 1 * (turn += 1) });
    const notes = await createAnalyst(() => engine).analyse(["h3e3", "h10g8", "e3e7", "g8e7"]);
    expect(notes?.map((note) => note.label)).toEqual(["best", "best", "blunder", "best"]);
    expect(notes?.map((note) => note.by)).toEqual(["w", "b", "w", "b"]);
    expect(notes?.[2].betterText).toEqual({ vi: "M2.3", en: "H2+3" });
  });
});

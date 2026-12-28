import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { CHAPTERS, LESSONS, LESSON_IDS, lessonsIn, meetsGoal, stepPositions, type Lesson } from "../core/lessons";

const lesson = (id: string): Lesson => {
  const found = LESSONS.find((entry) => entry.id === id);
  if (!found) throw new Error(`no lesson ${id}`);
  return found;
};
const play = (chess: Chess, uci: string) =>
  chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] ?? "q" });

describe("chess school: structure", () => {
  it("has unique lesson ids, valid chapters and no empty chapter", () => {
    expect(new Set(LESSON_IDS).size).toBe(LESSONS.length);
    expect(LESSONS.length).toBeGreaterThanOrEqual(15);
    const chapters = new Set(CHAPTERS.map((chapter) => chapter.id));
    for (const entry of LESSONS) expect(chapters.has(entry.chapter), entry.id).toBe(true);
    for (const chapter of CHAPTERS) expect(lessonsIn(chapter.id).length, chapter.id).toBeGreaterThan(0);
  });

  it("says everything in both languages", () => {
    const texts = [
      ...CHAPTERS.flatMap((chapter) => [chapter.title]),
      ...LESSONS.flatMap((entry) => [entry.title, entry.about, ...entry.steps.map((step) => step.say)]),
    ];
    for (const words of texts) {
      expect(words.vi.trim().length).toBeGreaterThan(3);
      expect(words.en.trim().length).toBeGreaterThan(3);
    }
  });
});

describe("chess school: every position and every answer is checked by the rules", () => {
  for (const entry of LESSONS) {
    it(`${entry.id}: positions are playable and the answers are right`, () => {
      const positions = stepPositions(entry);
      expect(positions).toHaveLength(entry.steps.length);
      entry.steps.forEach((step, index) => {
        const label = `${entry.id} step ${index + 1}`;
        const fen = positions[index];
        const chess = new Chess(fen);
        // The learner is White, has something to do, and the game is not already over.
        expect(chess.turn(), label).toBe("w");
        expect(chess.isGameOver(), `${label} is already over`).toBe(false);

        const legal = chess.moves({ verbose: true });
        if (step.goal.kind === "move") {
          expect(step.goal.accept.length, label).toBeGreaterThan(0);
          for (const uci of step.goal.accept) {
            expect(() => play(new Chess(fen), uci), `${label}: ${uci} is not legal`).not.toThrow();
            expect(meetsGoal(fen, step.goal, uci.slice(0, 2), uci.slice(2, 4), uci[4]), `${label}: ${uci}`).toBe(true);
          }
        } else if (step.goal.kind === "piece") {
          const piece = step.goal.piece;
          expect(legal.some((move) => move.piece === piece), label).toBe(true);
        } else {
          const mates = legal.filter((move) => {
            const copy = new Chess(fen);
            copy.move(move);
            return copy.isCheckmate();
          });
          expect(mates.length, `${label} has no mate in one`).toBeGreaterThan(0);
        }

        // The hint points at a move that really solves the step.
        expect(step.hint.length, label).toBeGreaterThanOrEqual(2);
        expect(meetsGoal(fen, step.goal, step.hint[0], step.hint[1]), `${label}: hint ${step.hint.join("-")} does not solve it`).toBe(true);

        // A wrong move is recognised as wrong (unless every legal move is accepted).
        const wrong = legal.filter((move) => !meetsGoal(fen, step.goal, move.from, move.to, move.promotion));
        if (step.goal.kind !== "piece") expect(wrong.length, `${label} accepts every move`).toBeGreaterThan(0);

        // The scripted reply is legal after the solution.
        if (step.reply) {
          const after = new Chess(fen);
          play(after, step.hint[0] + step.hint[1]);
          expect(() => play(after, step.reply as string), `${label}: reply ${step.reply} is not legal`).not.toThrow();
          expect(after.isGameOver(), label).toBe(false);
        }
      });
    });
  }

  it("rejects illegal moves outright", () => {
    const step = lesson("rook").steps[0];
    expect(meetsGoal(step.fen as string, step.goal, "a1", "b2")).toBe(false);
    expect(meetsGoal(step.fen as string, step.goal, "e8", "e7")).toBe(false);
  });
});

describe("chess school: the positions teach what the text says", () => {
  it("escape-check: the king really is in check in all three positions", () => {
    for (const fen of stepPositions(lesson("escape-check"))) expect(new Chess(fen).isCheck(), fen).toBe(true);
  });

  it("en passant: the capture is an en passant capture", () => {
    const chess = new Chess(lesson("en-passant").steps[0].fen as string);
    expect(play(chess, "e5f6").flags).toContain("e");
  });

  it("castling: both castles are castling moves", () => {
    const [short, long] = lesson("castling").steps;
    expect(play(new Chess(short.fen as string), "e1g1").flags).toContain("k");
    expect(play(new Chess(long.fen as string), "e1c1").flags).toContain("q");
  });

  it("hanging: the bishop is free and the knight is defended", () => {
    const fen = lesson("hanging").steps[0].fen as string;
    const free = new Chess(fen);
    play(free, "d2h2");
    expect(free.moves({ verbose: true }).some((move) => move.to === "h2")).toBe(false);
    const defended = new Chess(fen);
    play(defended, "d2d5");
    expect(defended.moves({ verbose: true }).some((move) => move.to === "d5" && move.captured === "r")).toBe(true);
  });

  it("fork: the knight checks the king and wins the rook", () => {
    const chess = new Chess(lesson("fork").steps[0].fen as string);
    play(chess, "d5c7");
    expect(chess.isCheck()).toBe(true);
    // Whatever Black does, the rook on a8 can still be taken.
    for (const reply of chess.moves({ verbose: true })) {
      const line = new Chess(chess.fen());
      line.move(reply);
      expect(line.moves({ verbose: true }).some((move) => move.from === "c7" && move.to === "a8" && move.captured === "r"), reply.san).toBe(true);
    }
  });

  it("pin: the pinned knight has no legal move", () => {
    const chess = new Chess(lesson("pin").steps[0].fen as string);
    play(chess, "d1e1");
    expect(chess.isCheck()).toBe(false);
    expect(chess.moves({ verbose: true }).filter((move) => move.piece === "n")).toEqual([]);
  });

  it("skewer: the check forces the king away and the queen falls", () => {
    const chess = new Chess(lesson("skewer").steps[0].fen as string);
    play(chess, "h1h4");
    expect(chess.isCheck()).toBe(true);
    // The queen cannot save herself by taking or blocking: only king moves are legal.
    expect(chess.moves({ verbose: true }).every((move) => move.piece === "k")).toBe(true);
    play(chess, "d4d5");
    expect(play(chess, "h4a4").captured).toBe("q");
  });

  it("opening: the four moves end with White castled", () => {
    const positions = stepPositions(lesson("opening"));
    const last = new Chess(positions[positions.length - 1]);
    expect(play(last, "e1g1").flags).toContain("k");
  });
});

describe("lesson runner: stale board guard", () => {
  it("accepts moves played from the step's position and nothing else", async () => {
    const { playedFrom } = await import("../ui/School");
    const fork = lesson("fork").steps[0].fen as string;
    const after = new Chess(fork);
    play(after, "d5c7");
    const move = { from: "d5", to: "c7", promotion: null };
    expect(playedFrom(fork, [move], after.fen())).toBe(true);
    // The previous lesson's last move, still on the ledger for one render.
    const stale = { from: "a4", to: "d4", promotion: null };
    expect(playedFrom(fork, [stale], "4k3/8/8/8/3R4/8/8/4K3 b - - 0 1")).toBe(false);
    // Right move, but the board shown is not the one it leads to.
    expect(playedFrom(fork, [move], fork)).toBe(false);
  });
});

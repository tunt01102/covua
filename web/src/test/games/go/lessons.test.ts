import { describe, expect, it } from "vitest";
import { Go, chainAt } from "../../../../../server/rules/go.js";
import * as school from "../../../go/lessons";
import { stones } from "../../../go/lessonKit";
import type { RulesClass } from "../../../kit/core/types";
import { checkCourse } from "../shared/lessonChecks";
import { answers, areaAfter, at, capturable, killable, name, points } from "./solver";

checkCourse({ rules: Go as unknown as RulesClass, school, chapters: school.CHAPTERS, learner: school.LEARNER });

type Cells = Int8Array;
type Claim =
  /** Exactly these moves capture the group at `take`, whatever White answers. `atari`: of the moves that give atari. */
  | { take: string; depth?: number; atari?: boolean }
  /** Exactly these moves save Black's group at `save` from capture. */
  | { save: string }
  /** Exactly these moves inside `room` kill, or make alive, the group at `kill` or `live`. */
  | { kill: string; room: string }
  | { live: string; room: string }
  /** The move removes this many stones, and no other removes as many. */
  | { stones: number }
  /** No move inside `best` ends with more points, and every other ends with fewer. */
  | { best: string }
  /** After the move these are one chain. */
  | { join: [string, string] }
  /** After the move White cannot join these with one stone. */
  | { part: [string, string] };

const CLAIMS: Record<string, Claim> = {
  "liberties.2": { stones: 1 },
  "liberties.3": { stones: 1 },
  "capture-group.1": { stones: 2 },
  "capture-group.2": { stones: 3 },
  "capture-group.3": { stones: 1 },
  "atari.2": { take: "E2", atari: true },
  "escape.1": { save: "E5" },
  "escape.2": { save: "E2" },
  "connect.1": { join: ["D5", "F5"] },
  "connect.2": { join: ["D4", "E5"] },
  "no-suicide.1": { stones: 3 },
  "no-suicide.2": { stones: 3 },
  "two-eyes.1": { live: "A2", room: "A1 B1 C1" },
  "two-eyes.2": { live: "E1", room: "G1 F2 G2" },
  "one-eye.1": { kill: "A2", room: "A1 B1 C1" },
  "one-eye.2": { kill: "E1", room: "G1 F2 G2" },
  "false-eye.1": { live: "H1", room: "D2 E1 G1" },
  "false-eye.2": { kill: "H1", room: "D2 E1 G1" },
  "ko.1": { stones: 1 },
  "last-points.1": { best: "E5" },
  "ladder.1": { take: "E5", depth: 26, atari: true },
  "ladder.3": { take: "E5", depth: 22, atari: true },
  "net.1": { take: "E5" },
  "snapback.1": { take: "D1" },
  "snapback.2": { stones: 4 },
  "drive-to-edge.1": { take: "C5", depth: 8 },
  "drive-to-edge.2": { take: "E3", depth: 8 },
  "cut.1": { part: ["E4", "F5"] },
  "four-points.1": { kill: "C2", room: "D1 E1 F1 E2" },
  "four-points.2": { live: "C2", room: "D1 E1 F1 E2" },
  "five-points.1": { kill: "C1", room: "A1 B1 A2 B2 C2" },
  "five-points.2": { kill: "D1", room: "E1 F1 G1 F2 G2" },
  "stone-inside.1": { kill: "C1", room: "D1 E1 E2 F2" },
  "stone-inside.2": { kill: "B1", room: "D1 E1 C2 D2 E2 F2" },
  "race.1": { kill: "D2", room: "C1 C2 C3 F1 F2 F3" },
  "race.2": { stones: 3 },
  "slide.1": { best: "D1 E1 E2 F1 F2" },
  "connect-and-die.1": { take: "D2" },
  "connect-and-die.2": { stones: 7 },
  "broken-ladder.1": { take: "E5", depth: 9 },
  "link-under.1": { kill: "G1", room: "D1 F1 E2 F2 G2" },
  "link-under.2": { kill: "F1", room: "C1 D1 E1 E2" },
  "six-points.1": { kill: "B1", room: "C1 D1 E1 F1 D2 E2" },
  "second-line.1": { kill: "B2", room: "A1 B1 C1 D1 E1 F1 G1 H1 J1" },
  "second-line.2": { live: "B2", room: "A1 B1 C1 D1 E1 F1 G1 H1 J1" },
  "corner-life.1": { kill: "A2", room: "A1 B1 C1 D1 B2 C2" },
  "corner-life.2": { kill: "E1", room: "A1 B1 C1 D1 B2 D2" },
  "squeeze-eyes.1": { kill: "D1", room: "C1 A2 B2 C2" },
  "squeeze-eyes.2": { kill: "F1", room: "C1 D1 B2 C2 D2 E2" },
  "ko-threat.2": { stones: 1 },
  "monkey-jump.1": { best: "D1 E1 E2 F1 F2 G1 G2" },
};

/** Every move that makes the claim true. */
function solutions(fen: string, claim: Claim): string[] {
  const { size, cells } = new Go(fen) as unknown as { size: number; cells: Cells };
  const spot = (name: string) => at(name, size);
  if ("take" in claim) {
    const tries = claim.atari ? chainAt(cells, size, spot(claim.take)).liberties.map((point: number) => name(point, size)) : null;
    return answers(fen, tries, (after) => capturable(after, size, spot(claim.take), false, claim.depth ?? 12));
  }
  if ("save" in claim) return answers(fen, null, (after) => !capturable(after, size, spot(claim.save), true, 12));
  if ("kill" in claim) return answers(fen, claim.room.split(" "), (after) => killable(after, size, spot(claim.kill), points(claim.room, size), false));
  if ("live" in claim) return answers(fen, claim.room.split(" "), (after) => !killable(after, size, spot(claim.live), points(claim.room, size), true, true));
  if ("stones" in claim) {
    const white = (board: Cells) => board.filter((cell) => cell === 2).length;
    return answers(fen, null, (after) => white(cells) - white(after) === claim.stones);
  }
  if ("best" in claim) {
    const room = points(claim.best, size);
    const worth = new Map<string, number>();
    answers(fen, claim.best.split(" "), () => true).forEach((action) => {
      const game = new Go(fen);
      game.play(action);
      worth.set(action, areaAfter(game.cells as Cells, size, room, 2));
    });
    return [...worth.keys()].filter((action) => worth.get(action) === Math.max(...worth.values()));
  }
  const [a, b] = "join" in claim ? claim.join : claim.part;
  const joined = (board: Cells) => chainAt(board, size, spot(a)).stones.includes(spot(b));
  if ("join" in claim) return answers(fen, null, joined);
  return answers(fen, null, (_, game) => game.legal().every((reply: string) => {
    const next = new Go(game.fen());
    return !next.play(reply) || !joined(next.cells as Cells);
  }));
}

describe("what the teacher says is true: proved by reading every line of play", () => {
  for (const [key, claim] of Object.entries(CLAIMS)) {
    it(key, () => {
      const dot = key.lastIndexOf(".");
      const lesson = school.LESSONS.find((entry) => entry.id === key.slice(0, dot))!;
      const index = Number(key.slice(dot + 1)) - 1;
      const { goal } = lesson.steps[index];
      const fen = school.stepPositions(lesson)[index];
      expect(goal.kind === "move" && solutions(fen, claim).sort()).toEqual(goal.kind === "move" && [...goal.accept].sort());
    }, 60_000);
  }

  it("ladder.2: blocking on the right, as the teacher asks, keeps the ladder going", () => {
    const lesson = school.LESSONS.find((entry) => entry.id === "ladder")!;
    expect(solutions(school.stepPositions(lesson)[1], { take: "E5", depth: 24, atari: true })).toContain("G5");
  });

  it("on the second line six die even moving first, and eight live even moving second", () => {
    const row = (count: number, line: number) => [..."BCDEFGHJ"].slice(0, count).map((letter) => letter + line);
    const wall = (count: number) => [...row(count, 3), "A2", "A3", ...["1", "2", "3"].map((line) => "ABCDEFGHJ"[count + 1] + line)];
    const room = (count: number) => points([..."ABCDEFGHJ"].slice(0, count + 1).map((letter) => `${letter}1`).join(" "), 9);
    const six = new Go(stones(wall(6).join(" "), row(6, 2).join(" ")));
    expect(killable(six.cells as Cells, 9, at("B2", 9), room(6), false)).toBe(true);
    const eight = new Go(stones([...row(8, 3), "A2", "A3"].join(" "), row(8, 2).join(" ")));
    expect(killable(eight.cells as Cells, 9, at("B2", 9), room(8), true, true)).toBe(false);
  });
});

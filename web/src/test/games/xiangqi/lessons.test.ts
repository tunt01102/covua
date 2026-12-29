import { describe, expect, it } from "vitest";
import { Xiangqi } from "../../../../../server/rules/xiangqi.js";
import * as school from "../../../xiangqi/lessons";
import { Searcher } from "../../../xiangqi/ai/search";
import type { RulesClass } from "../../../kit/core/types";
import { answerOf, checkCourse } from "../shared/lessonChecks";

checkCourse({ rules: Xiangqi as unknown as RulesClass, school, chapters: school.CHAPTERS, learner: school.LEARNER });

const LOOK = { depth: 5, budgetMs: 1500, quiescence: true, blunder: 0 };
const think = (game: Xiangqi) => new Searcher().search(game, LOOK, () => 0);

/** What a move is worth to the side that plays it, in hundredths of a soldier. */
function worth(game: Xiangqi, action: string): number {
  game.play(action);
  const over = game.outcome();
  const value = over ? 30000 : -think(game)!.score;
  game.undo();
  return value;
}

/** Steps that show a rule or a habit, where a stronger move may well exist. */
const RULES_ONLY = new Set(["chariot", "horse", "cannon", "elephant", "guard", "general", "soldier", "check", "notation", "shield"]);

describe("the answers are good moves, not only legal ones", () => {
  for (const lesson of school.LESSONS) {
    if (RULES_ONLY.has(lesson.id)) continue;
    it(lesson.id, () => {
      const positions = school.stepPositions(lesson);
      lesson.steps.forEach((step, index) => {
        if (step.goal.kind !== "move") return;
        const game = new Xiangqi(positions[index]);
        const best = worth(game, think(game)!.action);
        for (const action of step.goal.accept) {
          const got = worth(game, action);
          expect(best - got, `${lesson.id} step ${index + 1}: ${action} is worth ${got}, the best ${best}`).toBeLessThan(70);
        }
      });
    }, 60_000);
  }
});

describe("the endings are forced", () => {
  /** Red wins within `moves` of its own moves, whatever Black answers. */
  const forced = (game: Xiangqi, moves: number): boolean =>
    game.legal().some((action) => {
      game.play(action);
      const over = game.outcome();
      let won = over?.winner === "w";
      if (!won && !over && moves > 1) {
        won = game.legal().every((reply) => {
          game.play(reply);
          const still = game.outcome() === null && forced(game, moves - 1);
          game.undo();
          return still;
        });
      }
      game.undo();
      return won;
    });

  for (const id of ["soldier-endgame", "horse-endgame", "chariot-endgame", "horse-soldier", "cannon-guard", "chariot-sacrifice"]) {
    it(`${id}: every step wins against any defence`, () => {
      const lesson = school.LESSONS.find((entry) => entry.id === id)!;
      const positions = school.stepPositions(lesson);
      lesson.steps.forEach((step, index) => {
        const left = lesson.steps.length - index;
        const game = new Xiangqi(positions[index]);
        game.play(answerOf(step));
        if (left === 1) return expect(game.outcome()?.winner).toBe("w");
        for (const reply of game.legal()) {
          game.play(reply);
          expect(forced(game, left - 1), `${id} step ${index + 1}: ${reply} holds out`).toBe(true);
          game.undo();
        }
      });
    });
  }
});

/** What every lesson of a kit game must satisfy, whatever the game. */
import { describe, expect, it } from "vitest";
import type { Chapter, Goal, Lesson, School } from "../../../kit/core/lessonKit";
import type { BoardGame, RulesClass } from "../../../kit/core/types";
import type { Faction } from "../../../core/types";

export const answerOf = (step: { goal: Goal; hint: string[] }): string => (step.goal.kind === "move" ? step.goal.accept[0] : step.hint.join(""));

interface Course {
  rules: RulesClass<BoardGame>;
  school: School;
  chapters: readonly Chapter[];
  learner: Faction;
}

export function checkCourse({ rules, school, chapters, learner }: Course): void {
  const { LESSONS, LESSON_IDS } = school;

  describe("the course", () => {
    it("has at least 36 lessons with their own names, in filled chapters from beginner to advanced", () => {
      expect(LESSONS.length).toBeGreaterThanOrEqual(36);
      expect(new Set(LESSON_IDS).size).toBe(LESSONS.length);
      const order = ["basic", "intermediate", "advanced"];
      const levels = chapters.map((chapter) => order.indexOf(chapter.level));
      expect([...levels].sort((a, b) => a - b)).toEqual(levels);
      expect(new Set(levels).size).toBe(3);
      for (const chapter of chapters) expect(school.lessonsIn(chapter.id).length, chapter.id).toBeGreaterThan(0);
      expect(new Set(LESSONS.map((lesson) => lesson.title.vi)).size).toBe(LESSONS.length);
    });

    it("says everything in both languages, and nothing a voice cannot read", () => {
      for (const lesson of LESSONS) {
        for (const words of [lesson.title, lesson.about, lesson.intro, ...lesson.steps.map((step) => step.say)]) {
          expect(words.vi.trim().length, lesson.id).toBeGreaterThan(3);
          expect(words.en.trim().length, lesson.id).toBeGreaterThan(3);
          expect(words.vi, lesson.id).not.toBe(words.en);
        }
        for (const words of [lesson.intro, ...lesson.steps.map((step) => step.say)]) for (const text of [words.vi, words.en]) expect(text, lesson.id).not.toMatch(/[½×/()*#]|\b[a-i]\d/);
      }
    });
  });

  describe("every position and every answer is checked by the rules", () => {
    for (const lesson of LESSONS) {
      it(`${lesson.id}: positions are playable and the answers are right`, () => {
        const positions = school.stepPositions(lesson);
        lesson.steps.forEach((step, index) => {
          const label = `${lesson.id} step ${index + 1}`;
          const fen = positions[index];
          const game = new rules(fen);
          expect(game.turn(), label).toBe(learner);
          expect(game.outcome(), `${label} is already over`).toBeNull();
          const split = (action: string): { from: string; to: string } => {
            const played = new rules(fen).play(action);
            expect(played, `${label}: ${action} is not legal`).not.toBeNull();
            return { from: played!.from ?? action, to: played!.to ?? action };
          };
          if (step.goal.kind === "move") for (const action of step.goal.accept) expect(school.judge(fen, step.goal, split(action)), `${label}: ${action}`).toBe(true);
          expect(step.hint.length, label).toBeGreaterThan(0);
          expect(school.judge(fen, step.goal, split(answerOf(step))), `${label}: the hint does not solve it`).toBe(true);
          // (Out of check there may be only one legal move: then that is the lesson.)
          if (step.goal.kind !== "piece" && game.legal().length > 1) expect(game.legal().some((action) => !school.judge(fen, step.goal, split(action))), `${label} accepts every move`).toBe(true);
          if (step.reply) {
            game.play(answerOf(step));
            expect(game.play(step.reply), `${label}: reply ${step.reply} is not legal`).not.toBeNull();
            expect(game.outcome(), label).toBeNull();
          }
          // A step that is carried on from has one answer: the position that follows depends on it.
          const next = lesson.steps[index + 1];
          if (next && !next.fen) expect(step.goal.kind === "move" && step.goal.accept.length === 1, `${label} is carried on from but has several answers`).toBe(true);
        });
      });
    }
  });
}

/**
 * Building blocks for the lessons of xiangqi and Go. A lesson is a list of
 * steps; each puts a position on the board, says what to do and names a goal.
 * Every position and answer is checked against the rules and an engine by
 * lessons.test.ts, never trusted.
 */
import type { Words } from "../../core/progress";
import type { Faction, LedgerMove } from "../../core/types";
import type { ControllerLike } from "../contract";
import type { BoardGame, RulesClass } from "./types";

export type Level = "basic" | "intermediate" | "advanced";

export type Goal =
  /** One of these actions ("h3e3", "D4"). */
  | { kind: "move"; accept: string[] }
  /** Any legal move of this kind of piece. */
  | { kind: "piece"; piece: string }
  /** Any move that wins the game on the spot. */
  | { kind: "win" };

export interface Step {
  /** Position to set up. Omitted: carry on from where the last step ended. */
  fen?: string;
  say: Words;
  goal: Goal;
  /** Points lit by the hint button, most important first. */
  hint: string[];
  /** The opponent's scripted answer. */
  reply?: string;
}

export interface Lesson {
  id: string;
  chapter: string;
  title: Words;
  about: Words;
  /** The teacher's opening words: shown and spoken before the first step. */
  intro: Words;
  steps: Step[];
}

export interface Chapter {
  id: string;
  level: Level;
  title: Words;
}

interface StepOptions {
  fen?: string;
  /** The opponent's scripted answer. */
  reply?: string;
  /** Other moves that are just as right as the first. Only for a step nothing carries on from. */
  also?: string[];
}

/** The points an action touches: "h3e3" is two, "D4" one, "pass" none. */
export const pointsOf = (action: string): string[] => action.match(/^[a-i]\d+|[a-i]\d+$|^[A-HJ-T]\d+$/g) ?? [];

/** A step answered by one move: the hint lights that move. */
export function play(vi: string, en: string, action: string, { fen, reply, also = [] }: StepOptions = {}): Step {
  return { ...(fen ? { fen } : {}), say: { vi, en }, goal: { kind: "move", accept: [action, ...also] }, hint: pointsOf(action), ...(reply ? { reply } : {}) };
}

/** A step answered by any move that wins at once; `action` is the one the hint lights. */
export function win(vi: string, en: string, action: string, fen?: string): Step {
  return { ...(fen ? { fen } : {}), say: { vi, en }, goal: { kind: "win" }, hint: pointsOf(action) };
}

/** A step answered by any move of this kind of piece. */
export function anyMove(vi: string, en: string, piece: string, action: string, fen: string): Step {
  return { fen, say: { vi, en }, goal: { kind: "piece", piece }, hint: pointsOf(action) };
}

export interface School {
  LESSONS: readonly Lesson[];
  LESSON_IDS: readonly string[];
  lessonsIn(chapter: string): Lesson[];
  /** The position each step starts from. */
  stepPositions(lesson: Lesson): string[];
  /** Does this move, played from `fen`, answer the step? */
  judge(fen: string, goal: Goal, move: Pick<LedgerMove, "from" | "to">): boolean;
  playReply(controller: ControllerLike, reply: string): void;
  /** True when replaying `moves` from `fen` lands exactly on `endFen`. */
  playedFrom(fen: string, moves: readonly { from: string; to: string }[], endFen: string): boolean;
}

export const actionOf = (move: { from: string; to: string }): string => (move.from === move.to ? move.from : move.from + move.to);

export function openSchool<G extends BoardGame>(rules: RulesClass<G>, chapters: readonly Chapter[], lessons: readonly Lesson[], learner: Faction): School {
  const LESSONS = chapters.flatMap((chapter) => lessons.filter((lesson) => lesson.chapter === chapter.id));

  /** The move a step is shown with: its first accepted answer, or the one the hint lights. */
  const sampleOf = (step: Step): string => (step.goal.kind === "move" ? step.goal.accept[0] : step.hint.join(""));

  return {
    LESSONS,
    LESSON_IDS: LESSONS.map((lesson) => lesson.id),
    lessonsIn: (chapter) => LESSONS.filter((lesson) => lesson.chapter === chapter),
    stepPositions(lesson) {
      let carried: string | null = null;
      return lesson.steps.map((step) => {
        const fen = step.fen ?? carried;
        if (!fen) throw new Error(`lesson "${lesson.id}" has a step with no position to start from`);
        const game = new rules(fen);
        carried = game.play(sampleOf(step)) && (!step.reply || game.play(step.reply)) ? game.fen() : null;
        return fen;
      });
    },
    judge(fen, goal, move) {
      const game = new rules(fen);
      const played = game.play(actionOf(move));
      if (!played) return false;
      if (goal.kind === "win") return game.outcome()?.winner === learner;
      if (goal.kind === "piece") return played.kind === goal.piece;
      return goal.accept.includes(played.action);
    },
    playReply: (controller, reply) => void controller.applyRemoteMove(reply, reply),
    playedFrom(fen, moves, endFen) {
      const game = new rules(fen);
      return moves.every((move) => game.play(actionOf(move)) !== null) && game.fen() === endFen;
    },
  };
}

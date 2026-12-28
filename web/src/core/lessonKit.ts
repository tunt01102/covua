/**
 * Building blocks for the chess school's lessons: the lesson types and small
 * helpers that keep a lesson file readable. Positions that come from a known
 * line of play are built by playing that line (`after`), never typed by hand.
 */

import { Chess } from "chess.js";
import type { PieceKind } from "./types";
import type { Words } from "./progress";

export type LessonGoal =
  /** Play one of these moves, in UCI form ("e2e4", "a7a8q"). */
  | { kind: "move"; accept: string[] }
  /** Any legal move with this kind of piece. */
  | { kind: "piece"; piece: PieceKind }
  /** Any move that delivers checkmate. */
  | { kind: "mate" };

export interface LessonStep {
  /** Position to set up. Omitted: carry on from where the last step ended. */
  fen?: string;
  say: Words;
  goal: LessonGoal;
  /** Squares lit by the hint button, most important first. */
  hint: string[];
  /** The opponent's scripted answer once the goal is met (UCI). */
  reply?: string;
}

export interface Lesson {
  id: string;
  chapter: string;
  title: Words;
  /** One line shown on the lesson card. */
  about: Words;
  /** The teacher's opening words: shown and spoken before the first step. */
  intro: Words;
  steps: LessonStep[];
}

/** How far into the course a chapter sits. */
export type Level = "basic" | "intermediate" | "advanced";

export interface Chapter {
  id: string;
  level: Level;
  title: Words;
}

export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

/** The position after a line of play from the starting position ("e4 e5 Nf3"). */
export function after(line: string): string {
  const chess = new Chess();
  for (const san of line.split(/\s+/).filter(Boolean)) chess.move(san);
  return chess.fen();
}

interface StepOptions {
  fen?: string;
  /** The opponent's scripted answer (UCI). */
  reply?: string;
  /** Other moves that are just as right as the first. Only for a step nothing carries on from. */
  also?: string[];
}

/** A step answered by one move (UCI): the hint lights that move. */
export function play(vi: string, en: string, uci: string, options: StepOptions = {}): LessonStep {
  const step: LessonStep = {
    say: { vi, en },
    goal: { kind: "move", accept: [uci, ...(options.also ?? [])] },
    hint: [uci.slice(0, 2), uci.slice(2, 4)],
  };
  if (options.fen) step.fen = options.fen;
  if (options.reply) step.reply = options.reply;
  return step;
}

/** A step answered by any checkmate; `uci` is the mate the hint lights. */
export function mate(vi: string, en: string, uci: string, fen?: string): LessonStep {
  const step: LessonStep = { say: { vi, en }, goal: { kind: "mate" }, hint: [uci.slice(0, 2), uci.slice(2, 4)] };
  if (fen) step.fen = fen;
  return step;
}

/** The chess school as the shared school screens see it. */
import { Chess } from "chess.js";

import { meetsGoal, type LessonGoal } from "../core/lessons";
import type { Faction, LedgerMove, PieceKind, SquareId } from "../core/types";
import type { ControllerLike } from "../kit/contract";

export { CHAPTERS, LESSONS, LESSON_IDS, LEVELS, lessonsIn, stepPositions, type Lesson } from "../core/lessons";

/** The side the learner plays throughout. */
export const LEARNER: Faction = "w";

/** Does this move answer the step? `fen` is the position it was played from. */
export function judge(fen: string, goal: LessonGoal, move: LedgerMove): boolean {
  return meetsGoal(fen, goal, move.from, move.to, move.promotion);
}

/** Plays the opponent's scripted answer (UCI). */
export function playReply(controller: ControllerLike, reply: string): void {
  void controller.applyRemoteMove(reply.slice(0, 2) as SquareId, reply.slice(2, 4) as SquareId, (reply[4] as PieceKind) ?? undefined);
}

/** True when replaying `moves` from `fen` is legal and lands exactly on `endFen`. */
export function playedFrom(fen: string, moves: readonly { from: string; to: string; promotion: string | null }[], endFen: string): boolean {
  try {
    const chess = new Chess(fen);
    for (const move of moves) chess.move({ from: move.from, to: move.to, promotion: move.promotion ?? undefined });
    return chess.fen() === endFen;
  } catch {
    return false;
  }
}

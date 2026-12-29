/**
 * Turns a finished game against the computer into the plain summary the reward
 * rules read (see progress.ts). Pure: the shell supplies the three things the
 * board state cannot know - the game id, take-backs and thinking time.
 */
import { matchFacts } from "@game/badges";
import type { GameSnapshot } from "./types";
import type { MatchSummary, Outcome } from "./progress";

export interface MatchTracking {
  id: string;
  undoCount: number;
  thinkSeconds: number;
}

type FinishedGame = Pick<GameSnapshot, "status" | "mode" | "difficulty" | "playerColor" | "result" | "moves" | "captured" | "setup">;

/** Null unless this is a finished game against the computer. */
export function summariseMatch(snapshot: FinishedGame, tracking: MatchTracking): MatchSummary | null {
  if (snapshot.mode !== "ai" || snapshot.status !== "over" || !snapshot.result) return null;
  const me = snapshot.playerColor;
  const mine = snapshot.moves.filter((move) => move.color === me);
  const outcome: Outcome = snapshot.result.winner === null ? "draw" : snapshot.result.winner === me ? "win" : "loss";
  const last = snapshot.moves[snapshot.moves.length - 1];
  const mated = outcome === "win" && snapshot.result.reason === "checkmate" && last && last.color === me && last.mate;
  return {
    id: tracking.id,
    difficulty: snapshot.difficulty,
    outcome,
    reason: snapshot.result.reason,
    playerColor: me,
    playerMoves: mine.length,
    thinkSeconds: Math.max(0, Math.round(tracking.thinkSeconds)),
    undoCount: tracking.undoCount,
    // A pawn that promotes with mate mates as the piece it became.
    matePiece: mated ? (last.promotion ?? last.kind) : null,
    promotions: mine.filter((move) => move.promotion !== null).length,
    castled: mine.some((move) => move.castle),
    piecesLost: snapshot.captured.filter((piece) => piece.color === me).map((piece) => piece.kind),
    facts: matchFacts(snapshot),
  };
}

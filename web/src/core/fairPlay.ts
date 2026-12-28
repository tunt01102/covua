/**
 * Tournament conduct: what a tap on the board means under competition rules,
 * and what an illegal move costs. Pure, so the rules can be tested without a
 * board on screen. The scene asks `judgeTap`; the controller applies penalties.
 *
 * Rules applied (FIDE Laws of Chess, simplified for a tap-to-move board):
 *  - Touch-move (4.3): a touched piece that can move must be moved. Letting go
 *    of it, or reaching for another piece, is refused and written down. This
 *    rule is a switch, off unless the player turns it on: children like to pick
 *    pieces up, and with it off a piece in hand may be put back or swapped.
 *  - Illegal move (7.5.5): trying to put the touched piece on a square it
 *    cannot go to. The first time, the opponent gets two extra minutes; the
 *    second time the game is lost.
 *  - A piece with no legal move does not bind the player.
 */

export const ILLEGAL_MOVE_BONUS_MS = 120_000;
export const ILLEGAL_MOVES_TO_LOSE = 2;

export interface Tap {
  /** The touch-move rule is in force. */
  touchMove: boolean;
  /** A piece is in hand. */
  holding: boolean;
  /** The piece in hand has at least one legal move. */
  canMove: boolean;
  /** The tap missed the board. */
  offBoard: boolean;
  /** The tap is on the square of the piece in hand. */
  sameSquare: boolean;
  /** The tap is on a square the piece in hand may go to. */
  legalTarget: boolean;
  /** The tap is on one of the player's own pieces. */
  ownPiece: boolean;
}

export type TapVerdict =
  /** Play the move. */
  | "move"
  /** Pick up the tapped piece. */
  | "select"
  /** Put the piece in hand back (refused under touch-move if it can move). */
  | "release"
  /** Nothing happens. */
  | "ignore"
  /** Refused: the touched piece must be moved. */
  | "touch"
  /** Refused and penalised: the piece cannot go there. */
  | "illegal";

export function judgeTap(tap: Tap): TapVerdict {
  if (!tap.holding) return tap.ownPiece && !tap.offBoard ? "select" : "ignore";
  /** Bound to the piece in hand: touch-move is on and the piece can move. */
  const bound = tap.touchMove && tap.canMove;
  if (tap.offBoard) return bound ? "ignore" : "release";
  if (tap.legalTarget) return "move";
  if (tap.sameSquare) return bound ? "touch" : "release";
  if (tap.ownPiece) return bound ? "touch" : "select";
  return tap.canMove ? "illegal" : "release";
}

export type IllegalPenalty = { kind: "warning"; opponentBonusMs: number } | { kind: "loss" };

/** What the n-th illegal move of a game costs (n counts this one). */
export function illegalPenalty(count: number): IllegalPenalty {
  return count >= ILLEGAL_MOVES_TO_LOSE ? { kind: "loss" } : { kind: "warning", opponentBonusMs: ILLEGAL_MOVE_BONUS_MS };
}

/**
 * Whether a side still has the material to deliver checkmate. A player who
 * runs out of time, or makes a second illegal move, only loses if the opponent
 * could still mate; otherwise the game is drawn (FIDE 6.9, 7.5.5).
 * `pieces` are that side's piece letters, king included.
 */
export function canStillMate(pieces: readonly string[]): boolean {
  const others = pieces.filter((kind) => kind !== "k");
  if (others.length === 0) return false;
  if (others.length === 1 && (others[0] === "n" || others[0] === "b")) return false;
  return true;
}

/**
 * Following an algorithm turn by turn, as a learner's fingers do it.
 *
 * A learner makes quarter turns: by dragging, by a button or by a key. So a
 * half turn in an algorithm ("U2") is two quarter turns of that side, either
 * way round, as long as both go the same way.
 */
import { invertMove, isSpin, tokens } from "./model";

const base = (move: string): string => move.replace(/2?'?$/, "");
const isHalf = (move: string): boolean => /2'?$/.test(move);

export interface Follower {
  /** The moves of the algorithm, as written. */
  readonly moves: readonly string[];
  /** How many of them are done. */
  at: number;
  /** The first quarter of a half turn in progress, or null. */
  half: string | null;
}

export const follower = (alg: string): Follower => ({ moves: tokens(alg), at: 0, half: null });
export const finished = (state: Follower): boolean => state.at >= state.moves.length;

/** The move a learner should make next, as a quarter turn (for the light on the cube and on the buttons). */
export function nextQuarter(state: Follower): string | null {
  const move = state.moves[state.at];
  if (!move) return null;
  return isHalf(move) ? (state.half ?? base(move)) : move;
}

/** Takes one quarter turn. True: it was the right one, and the state has moved on. False: wrong, nothing changes. */
export function take(state: Follower, quarter: string): boolean {
  const move = state.moves[state.at];
  if (!move) return false;
  if (!isHalf(move)) {
    if (quarter !== move) return false;
    state.at += 1;
    return true;
  }
  if (base(quarter) !== base(move) || isHalf(quarter)) return false;
  if (state.half === null) {
    state.half = quarter;
    return true;
  }
  if (quarter !== state.half) return false;
  state.half = null;
  state.at += 1;
  return true;
}

/** How many turns of a side an algorithm has; turning the whole cube is not counted. */
export const sideTurns = (moves: readonly string[]): number => moves.filter((move) => !isSpin(move)).length;

/** The quarter turns that make an algorithm, for a machine that plays it as a learner would. */
export function quarters(alg: string): string[] {
  return tokens(alg).flatMap((move) => (isHalf(move) ? [base(move), base(move)] : [move]));
}

export { invertMove };

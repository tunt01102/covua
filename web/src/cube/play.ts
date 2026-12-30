/**
 * Following an algorithm turn by turn, as a learner's fingers do it.
 *
 * A learner makes quarter turns: by dragging, by a button or by a key. So a
 * half turn in an algorithm ("U2") is two quarter turns of that side, either
 * way round, as long as both go the same way.
 */
import { exoticOf } from "./exotic/registry";
import { invertMove, isSpin, parseMove, tokens } from "./model";

const base = (move: string): string => move.replace(/2?'?$/, "");
const isHalf = (move: string): boolean => /2'?$/.test(move);

/**
 * True when two ways of writing a turn mean the same turn of the same layers:
 * "r" and "Rw", or the "M" a drag across the middle gives and the "M" of an algorithm.
 */
export function sameTurn(n: number, a: string, b: string): boolean {
  if (a === b) return true;
  if (exoticOf(n)) return false;
  const one = parseMove(n, a);
  const other = parseMove(n, b);
  if (!one || !other) return false;
  return one.axis === other.axis && one.turns === other.turns && one.whole === other.whole && [...one.layers].sort().join() === [...other.layers].sort().join();
}

export interface Follower {
  /** The size of the cube the algorithm is for. */
  readonly n: number;
  /** The moves of the algorithm, as written. */
  readonly moves: readonly string[];
  /** How many of them are done. */
  at: number;
  /** The first quarter of a half turn in progress, or null. */
  half: string | null;
  /** On a puzzle that is not a cube: how many presses of the move in hand are made ("R2" is two, a Square-1's "T3" three). */
  part: number;
}

export const follower = (alg: string, n: number): Follower => ({ n, moves: tokens(alg), at: 0, half: null, part: 0 });
export const finished = (state: Follower): boolean => state.at >= state.moves.length;

/** The move a learner should make next, as a quarter turn (for the light on the cube and on the buttons). */
export function nextQuarter(state: Follower): string | null {
  const move = state.moves[state.at];
  if (!move) return null;
  const other = exoticOf(state.n);
  if (other) return other.presses(move)[state.part] ?? null;
  return isHalf(move) ? (state.half ?? base(move)) : move;
}

/** Takes one quarter turn. True: it was the right one, and the state has moved on. False: wrong, nothing changes. */
export function take(state: Follower, quarter: string): boolean {
  const move = state.moves[state.at];
  if (!move) return false;
  const other = exoticOf(state.n);
  if (other) {
    // Its turns have one right way round each: the presses of a move are taken in order.
    const presses = other.presses(move);
    if (quarter !== presses[state.part]) return false;
    state.part += 1;
    if (state.part >= presses.length) {
      state.part = 0;
      state.at += 1;
    }
    return true;
  }
  if (!isHalf(move)) {
    if (!sameTurn(state.n, quarter, move)) return false;
    state.at += 1;
    return true;
  }
  // Either way round will do for the first quarter of a half turn.
  if (isHalf(quarter) || (!sameTurn(state.n, quarter, base(move)) && !sameTurn(state.n, quarter, `${base(move)}'`))) return false;
  if (state.half === null) {
    state.half = quarter;
    return true;
  }
  if (!sameTurn(state.n, quarter, state.half)) return false;
  state.half = null;
  state.at += 1;
  return true;
}

/** How many turns of a side an algorithm has; turning the whole cube is not counted. */
export const sideTurns = (moves: readonly string[]): number => moves.filter((move) => !isSpin(move)).length;

/** The quarter turns that make an algorithm, for a machine that plays it as a learner would. */
export function quarters(alg: string, n?: number): string[] {
  const other = n === undefined ? undefined : exoticOf(n);
  if (other) return tokens(alg).flatMap((move) => other.presses(move));
  return tokens(alg).flatMap((move) => (isHalf(move) ? [base(move), base(move)] : [move]));
}

export { invertMove };

/**
 * Puzzles that are not an NxN cube (the Megaminx, the Square-1) and how they
 * fit the school built for cubes.
 *
 * Each is held in the very `Cube` the rest of the school passes about: `n` is a
 * code that names the puzzle (never a real size), `s` is whatever that puzzle
 * needs to remember, and `frame` is unused. model.ts sends `turn`, `isSolved`,
 * `parseMove` and the rest here when it meets one of these codes, so lessons,
 * the practice room, examinations and records work for them as for a cube.
 *
 * A puzzle file must not import model.ts for anything but types.
 */
import type { Words } from "../../core/progress";
import type { Cube } from "../model";

/** `Cube.n` of a Megaminx (twelve sides) and of a Square-1. */
export const MEGAMINX = 12;
export const SQUARE1 = 1;

export interface PadKey {
  /** The move one press makes: always a single press (see Exotic.presses). */
  move: string;
  /** What the button shows: short. */
  label: string;
  /** What it does, in a few words (the small print on the button and its tooltip). */
  hint: Words;
}

export interface Pad {
  id: string;
  name: Words;
  keys: readonly PadKey[];
}

export interface Exotic {
  /** The value of `Cube.n` for this puzzle. */
  readonly code: number;
  readonly name: Words;
  /** The solved puzzle. */
  solved(): Cube;
  /** True when `text` is written as a move of this puzzle (whether or not it can be made right now). */
  isMove(text: string): boolean;
  /** The puzzle after one move; null when that move cannot be made from here (a Square-1 slash across a piece). The puzzle given is left as it was. */
  turn(cube: Cube, move: string): Cube | null;
  isSolved(cube: Cube): boolean;
  /** The move that undoes this one. */
  invertMove(move: string): string;
  /** The single presses that make up a written move, in order: every one is itself a move and is on a button. "R2" is R twice. */
  presses(move: string): string[];
  /** A turn of the whole puzzle: how it is held changes, the puzzle does not. */
  isSpin(move: string): boolean;
  /** Random moves that mix the puzzle well, written in its own notation, separated by spaces. */
  scramble(random: () => number, length?: number): string;
  /** The buttons under the puzzle. */
  readonly pads: readonly Pad[];
  /** A move as a reader should see it (the Square-1 shows "T3" as "(3,0)"); for most puzzles, the move itself. */
  written(move: string): string;
  /** Where a puzzle stands on the way to being solved, in words, for the practice room. */
  standing(cube: Cube): Words;
}

export interface ExoticViewOptions {
  /** Turns slowly by itself and takes no input: a puzzle on a front page. */
  showpiece?: boolean;
}

/**
 * The picture of a puzzle: the same surface as view3d.CubeView, so that
 * board.ts can drive either. It only draws; the puzzle itself is in its model.
 */
export interface ExoticView {
  /** The player asked for a move by dragging or clicking on the picture (optional to support): a single press. */
  onDrag: ((move: string) => void) | null;
  /** Shows this state at once, dropping any turn in progress. */
  show(cube: Cube): void;
  /** Shows one move being made, taking about `ms`, and ends showing `after` (the state that move leads to). Resolves when done. With ms <= 0 it is immediate. */
  play(move: string, after: Cube, ms: number): Promise<void>;
  /** Makes the part a move would turn glow, to show which turn comes next. Null: nothing glows. */
  highlight(move: string | null): void;
  setInteractive(on: boolean): void;
  resize(): void;
  dispose(): void;
}

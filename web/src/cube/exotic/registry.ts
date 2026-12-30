/** The puzzles that are not cubes, by the code each uses for `Cube.n`. */
import type { Exotic } from "./kit";
import { MINX } from "./minx";
import { SQ1 } from "./sq1";

const EXOTICS = new Map<number, Exotic>();

export function register(puzzle: Exotic): void {
  EXOTICS.set(puzzle.code, puzzle);
}

/** The puzzle a code stands for; undefined for a real size of cube. */
export const exoticOf = (n: number): Exotic | undefined => EXOTICS.get(n);

register(MINX);
register(SQ1);

/**
 * Everything the practice room can put on the table: the cubes by size, the
 * Mirror cube (a 3x3 in another skin) and the puzzles that are not cubes.
 */
import type { Words } from "../core/progress";
import { MEGAMINX, SQUARE1 } from "./exotic/kit";
import { exoticOf } from "./exotic/registry";
import { SIZES } from "./model";
import type { CubeSkin } from "./view3d";

/** The number a Mirror cube's records are kept under: it is a 3x3, but its times are its own. */
export const MIRROR = 33;

export interface Puzzle {
  id: string;
  /** What `Cube.n` is: a size, or the code of a puzzle that is not a cube. */
  n: number;
  skin?: CubeSkin;
  /** The number its records and points are kept under. */
  record: number;
  /** One or two letters for a small round label. */
  mark: string;
  name: Words;
}

const ALL: Puzzle[] = [
  ...SIZES.map((n): Puzzle => ({ id: String(n), n, record: n, mark: String(n), name: { vi: `${n}x${n}`, en: `${n}x${n}` } })),
  { id: "megaminx", n: MEGAMINX, record: MEGAMINX, mark: "M", name: { vi: "Megaminx", en: "Megaminx" } },
  { id: "square1", n: SQUARE1, record: SQUARE1, mark: "S1", name: { vi: "Square-1", en: "Square-1" } },
  { id: "mirror", n: 3, skin: "mirror", record: MIRROR, mark: "G", name: { vi: "Khối Gương", en: "Mirror cube" } },
];

/** The puzzles that can be played: a puzzle that is not a cube is offered once its model is registered. */
export const PUZZLES: readonly Puzzle[] = ALL.filter((puzzle) => (puzzle.n >= 2 && puzzle.n <= 7) || exoticOf(puzzle.n) !== undefined);

/** The name a record number goes by. */
export const recordName = (record: number): Words => PUZZLES.find((puzzle) => puzzle.record === record)?.name ?? { vi: String(record), en: String(record) };

/** The puzzle a lesson (or anything else with a size and perhaps a skin) is about. */
export const puzzleOf = (thing: { size: number; skin?: CubeSkin }): Puzzle => ALL.find((puzzle) => puzzle.n === thing.size && puzzle.skin === thing.skin) ?? ALL[1];

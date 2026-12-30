/**
 * The twisty cube, any size (2 to 7 are used): its stickers, its moves and
 * the notation the lessons are written in.
 *
 * A cube is the colours of its stickers. Each sticker has a place (the cubie it
 * is on, in doubled coordinates so that even sizes stay whole numbers) and a
 * direction it faces. A move turns some layers about an axis, which sends every
 * sticker of those layers to another place: a permutation, worked out once per
 * size and move from the geometry alone, so no table here is typed by hand.
 *
 * Faces and colours share their numbers: U white, R red, F green, D yellow,
 * L orange, B blue.
 */

import { exoticOf } from "./exotic/registry";

export const U = 0, R = 1, F = 2, D = 3, L = 4, B = 5;
export const FACES = "URFDLB";
export const COLOUR_NAMES = ["white", "red", "green", "yellow", "orange", "blue"] as const;
export const OPPOSITE = [D, L, B, U, R, F] as const;

type Vec = readonly [number, number, number];

/** Outward direction of each face, and the directions that read its stickers left to right and top to bottom. */
const NORMAL: readonly Vec[] = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];
const RIGHT: readonly Vec[] = [[1, 0, 0], [0, 0, -1], [1, 0, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0]];
const DOWN: readonly Vec[] = [[0, 0, 1], [0, -1, 0], [0, -1, 0], [0, 0, -1], [0, -1, 0], [0, -1, 0]];

/** A quarter turn clockwise as seen from the positive end of an axis (the way R, U and F turn). */
const TURN: readonly ((v: Vec) => Vec)[] = [
  ([x, y, z]) => [x, z, -y],
  ([x, y, z]) => [-z, y, x],
  ([x, y, z]) => [y, -x, z],
];

export interface Sticker {
  face: number;
  row: number;
  col: number;
  /** The cubie it is on: each coordinate is one of -(n-1), -(n-3) ... n-1. */
  at: Vec;
  normal: Vec;
}

export interface Piece {
  /** Sticker numbers, in the order of the faces U R F D L B. */
  stickers: number[];
  at: Vec;
  kind: "corner" | "edge" | "centre";
}

interface Geometry {
  n: number;
  stickers: Sticker[];
  index: Map<string, number>;
  pieces: Piece[];
  /** For each sticker, the piece it belongs to. */
  pieceOf: number[];
  perms: Map<string, Uint16Array>;
}

const GEOMETRY = new Map<number, Geometry>();
const keyOf = (at: Vec, normal: Vec): string => `${at[0]},${at[1]},${at[2]}|${normal[0]},${normal[1]},${normal[2]}`;

export function geometry(n: number): Geometry {
  const known = GEOMETRY.get(n);
  if (known) return known;
  if (exoticOf(n)) throw new Error(`${n} is the code of a puzzle that is not a cube: it has no cube geometry`);
  const stickers: Sticker[] = [];
  const index = new Map<string, number>();
  for (let face = 0; face < 6; face += 1) {
    for (let row = 0; row < n; row += 1) {
      for (let col = 0; col < n; col += 1) {
        const at = [0, 1, 2].map((k) => NORMAL[face][k] * (n - 1) + RIGHT[face][k] * (2 * col - (n - 1)) + DOWN[face][k] * (2 * row - (n - 1))) as unknown as Vec;
        index.set(keyOf(at, NORMAL[face]), stickers.length);
        stickers.push({ face, row, col, at, normal: NORMAL[face] });
      }
    }
  }
  const byCubie = new Map<string, number[]>();
  stickers.forEach((sticker, i) => {
    const key = sticker.at.join(",");
    byCubie.set(key, [...(byCubie.get(key) ?? []), i]);
  });
  const pieces: Piece[] = [...byCubie.values()].map((list) => ({
    stickers: list,
    at: stickers[list[0]].at,
    kind: list.length === 3 ? "corner" : list.length === 2 ? "edge" : "centre",
  }));
  const pieceOf: number[] = [];
  pieces.forEach((piece, p) => piece.stickers.forEach((i) => (pieceOf[i] = p)));
  const made: Geometry = { n, stickers, index, pieces, pieceOf, perms: new Map() };
  GEOMETRY.set(n, made);
  return made;
}

/** Sticker number of a face's row and column. */
export const stickerAt = (n: number, face: number, row: number, col: number): number => face * n * n + row * n + col;

// ------------------------------------------------------------------ notation

export interface Move {
  /** 0 = x (R), 1 = y (U), 2 = z (F). */
  axis: number;
  /** Layers turned, counted from the positive end of the axis: 0 is R, U or F. */
  layers: number[];
  /** Quarter turns clockwise as seen from the positive end: 1, 2 or 3. */
  turns: number;
  /** A turn of the whole cube: the way it is held changes, not the puzzle. */
  whole: boolean;
}

const AXIS_OF: Record<string, [axis: number, positive: boolean]> = { R: [0, true], L: [0, false], U: [1, true], D: [1, false], F: [2, true], B: [2, false] };
const range = (from: number, to: number): number[] => Array.from({ length: to - from }, (_, i) => from + i);

/**
 * Reads one move ("R", "U'", "F2", "Rw", "r", "3Rw", "2R", "2-3R", "M", "x") for a cube of size n; null when it is not one.
 * "3Rw" is the three layers from the right, "3R" the third layer alone, and "2-3R" the second and third without the outer one.
 */
export function parseMove(n: number, text: string): Move | null {
  const other = exoticOf(n);
  // A puzzle that is not a cube has no layers to name: only "is this one of its moves?" is answered.
  if (other) return other.isMove(text) ? { axis: 0, layers: [], turns: 1, whole: other.isSpin(text) } : null;
  const match = /^(?:(\d)-)?(\d)?([URFDLBurfdlbMESxyz])(w)?(2'|'|2)?$/.exec(text);
  if (!match) return null;
  const [, first, depth, letter, wide, suffix] = match;
  if (first && (!depth || wide || !/[URFDLB]/.test(letter) || Number(first) < 2 || Number(depth) <= Number(first))) return null;
  const quarter = suffix === "2" || suffix === "2'" ? 2 : suffix === "'" ? 3 : 1;
  if ("xyz".includes(letter)) {
    if (depth || wide) return null;
    return { axis: "xyz".indexOf(letter), layers: range(0, n), turns: quarter, whole: true };
  }
  if ("MES".includes(letter)) {
    // The middle layers, turning the way of L, D and F. Only a cube with a middle has them.
    if (depth || wide || n < 3) return null;
    const axis = "MES".indexOf(letter);
    return { axis, layers: range(1, n - 1), turns: letter === "S" ? quarter : 4 - quarter, whole: false };
  }
  const lower = letter === letter.toLowerCase();
  const [axis, positive] = AXIS_OF[letter.toUpperCase()];
  let count = 1;
  let from = 0;
  if (first) {
    from = Number(first) - 1; // "2-3R": those layers, and not the outer one
    count = Number(depth) - from;
  } else if (wide || lower) {
    count = depth ? Number(depth) : 2;
  } else if (depth) {
    from = Number(depth) - 1; // "2R": the second layer alone
  }
  if (count < 1 || from + count > n || (n === 2 && count > 1)) return null;
  const layers = range(from, from + count).map((layer) => (positive ? layer : n - 1 - layer));
  return { axis, layers, turns: positive ? quarter : 4 - quarter, whole: false };
}

/**
 * The name of a turn of one layer: `layer` counts from the positive end of the
 * axis (0 is R, U or F), `turns` is 1 or 3 quarter turns clockwise as seen from
 * that end. It is the name a cuber would use: the far layer is L, D or B, the
 * middle of a 3x3 is M, E or S, and an inner layer of a 4x4 is "2R" or "2L".
 */
export function nameOfTurn(n: number, axis: number, layer: number, turns: number): string {
  const near = "RUF"[axis];
  const far = "LDB"[axis];
  const mark = (clockwise: boolean): string => (clockwise ? "" : "'");
  if (layer === 0) return near + mark(turns === 1);
  if (layer === n - 1) return far + mark(turns === 3);
  if (n === 3) return "MES"[axis] + mark(axis === 2 ? turns === 1 : turns === 3);
  return layer < n / 2 ? `${layer + 1}${near}${mark(turns === 1)}` : `${n - layer}${far}${mark(turns === 3)}`;
}

/** True for a turn of the whole cube (x, y, z; no other puzzle here writes a move with those letters first). */
export const isSpin = (move: string): boolean => "xyz".includes(move[0]);

/** Splits an algorithm into its moves; brackets and line breaks are only for the eye. */
export function tokens(alg: string): string[] {
  return alg.replace(/[()[\],]/g, " ").split(/\s+/).filter(Boolean);
}

export function invertMove(move: string, n?: number): string {
  const other = n === undefined ? undefined : exoticOf(n);
  if (other) return other.invertMove(move);
  if (move.endsWith("2") || move.endsWith("2'")) return move.replace(/2'$/, "2");
  return move.endsWith("'") ? move.slice(0, -1) : `${move}'`;
}

/** The algorithm that undoes this one. `n` matters only for a puzzle that is not a cube, whose turns are undone differently. */
export function invert(alg: string, n?: number): string {
  return tokens(alg)
    .reverse()
    .map((move) => invertMove(move, n))
    .join(" ");
}

/** An algorithm said several times over. */
export const times = (alg: string, count: number): string => Array.from({ length: count }, () => alg).join(" ");

/**
 * The same moves written shorter: turns of one side that follow each other are
 * joined ("U' U" disappears, "U U" becomes "U2").
 */
export function tidy(moves: readonly string[]): string[] {
  const out: string[] = [];
  const quarters = (move: string): number => (move.endsWith("2") ? 2 : move.endsWith("'") ? 3 : 1);
  const base = (move: string): string => move.replace(/2?'?$/, "");
  for (const move of moves) {
    const last = out[out.length - 1];
    if (last && base(last) === base(move)) {
      out.pop();
      const sum = (quarters(last) + quarters(move)) % 4;
      if (sum !== 0) out.push(base(move) + ["", "", "2", "'"][sum]);
    } else {
      out.push(move);
    }
  }
  return out;
}

function permOf(n: number, text: string): Uint16Array {
  const shape = geometry(n);
  const known = shape.perms.get(text);
  if (known) return known;
  const move = parseMove(n, text);
  if (!move) throw new Error(`"${text}" is not a move of the ${n}x${n} cube`);
  // from[i] = the sticker whose colour arrives at i.
  const from = new Uint16Array(shape.stickers.length);
  shape.stickers.forEach((sticker, i) => {
    const layer = (n - 1 - sticker.at[move.axis]) / 2;
    let at = sticker.at;
    let normal = sticker.normal;
    if (move.layers.includes(layer)) {
      for (let k = 0; k < move.turns; k += 1) {
        at = TURN[move.axis](at);
        normal = TURN[move.axis](normal);
      }
    }
    from[shape.index.get(keyOf(at, normal))!] = i;
  });
  shape.perms.set(text, from);
  return from;
}

// ---------------------------------------------------------------------- cube

export interface Cube {
  n: number;
  /** Colour of every sticker, face by face (U R F D L B), row by row. */
  s: Uint8Array;
  /**
   * The colour each side is "meant" to be: for a cube with centres, what the
   * centres show; for 2x2 and 4x4, which have none that are fixed, the way the
   * cube is being held (whole-cube turns carry it along).
   */
  frame: Uint8Array;
}

export function solvedCube(n: number): Cube {
  const other = exoticOf(n);
  if (other) return other.solved();
  const s = new Uint8Array(6 * n * n);
  for (let i = 0; i < s.length; i += 1) s[i] = Math.floor(i / (n * n));
  return { n, s, frame: Uint8Array.from([0, 1, 2, 3, 4, 5]) };
}

export const cloneCube = (cube: Cube): Cube => ({ n: cube.n, s: cube.s.slice(), frame: cube.frame.slice() });

const FRAME_TURN = new Map<string, Uint8Array>();
/** How a whole-cube turn carries the six sides: taken from the centres of a 3x3. */
function frameTurn(text: string): Uint8Array {
  const known = FRAME_TURN.get(text);
  if (known) return known;
  const perm = permOf(3, text);
  const from = Uint8Array.from([0, 1, 2, 3, 4, 5].map((face) => Math.floor(perm[stickerAt(3, face, 1, 1)] / 9)));
  FRAME_TURN.set(text, from);
  return from;
}

/** True when this move can be made from here. On a cube every move always can; a Square-1's slash cannot cut through a piece. */
export function canTurn(cube: Cube, move: string): boolean {
  const other = exoticOf(cube.n);
  return other ? other.isMove(move) && other.turn(cube, move) !== null : parseMove(cube.n, move) !== null;
}

/** The cube after one move. The cube given is left as it was. */
export function turn(cube: Cube, move: string): Cube {
  const other = exoticOf(cube.n);
  if (other) {
    const after = other.turn(cube, move);
    if (!after) throw new Error(`"${move}" cannot be made from here`);
    return after;
  }
  const from = permOf(cube.n, move);
  const s = new Uint8Array(cube.s.length);
  for (let i = 0; i < s.length; i += 1) s[i] = cube.s[from[i]];
  let frame = cube.frame;
  if ("xyz".includes(move[0])) {
    const carry = frameTurn(move);
    frame = Uint8Array.from([0, 1, 2, 3, 4, 5].map((face) => cube.frame[carry[face]]));
  }
  return { n: cube.n, s, frame };
}

/** The cube after an algorithm. */
export function apply(cube: Cube, alg: string | readonly string[]): Cube {
  let next = cube;
  for (const move of typeof alg === "string" ? tokens(alg) : alg) next = turn(next, move);
  return next;
}

/** True when every side shows one colour, however the cube is held. */
export function isSolved(cube: Cube): boolean {
  const other = exoticOf(cube.n);
  if (other) return other.isSolved(cube);
  const area = cube.n * cube.n;
  for (let face = 0; face < 6; face += 1) {
    for (let i = 1; i < area; i += 1) if (cube.s[face * area + i] !== cube.s[face * area]) return false;
  }
  return true;
}

/** The colour each side should show: the centres where the cube has them, else the way it is held. */
export function frameOf(cube: Cube): Uint8Array {
  if (cube.n % 2 === 0) return cube.frame;
  const mid = (cube.n - 1) / 2;
  return Uint8Array.from([0, 1, 2, 3, 4, 5].map((face) => cube.s[stickerAt(cube.n, face, mid, mid)]));
}

export const sameCube = (a: Cube, b: Cube): boolean => a.n === b.n && a.s.every((colour, i) => colour === b.s[i]);

/** A short text that is the same for the same stickers: for sets and maps. */
export const stateKey = (cube: Cube): string => String.fromCharCode(...cube.s);

/** The cube as six rows of letters, for messages and tests: "WWWW RRRR ...". */
export function describe(cube: Cube): string {
  const area = cube.n * cube.n;
  return [0, 1, 2, 3, 4, 5].map((face) => [...cube.s.slice(face * area, (face + 1) * area)].map((colour) => "WRGYOB"[colour]).join("")).join(" ");
}

// ------------------------------------------------------------------ scramble

/** A random number source that can be started from a seed, so that an examination can be repeated. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The sizes of cube the school has. */
export const SIZES: readonly number[] = [2, 3, 4, 5, 6, 7];

export const SCRAMBLE_LENGTH: Record<number, number> = { 2: 11, 3: 22, 4: 40, 5: 60, 6: 80, 7: 100 };

/** Random moves that mix the cube well; no move repeats the side of the one before it. */
export function scramble(n: number, random: () => number = Math.random, length = SCRAMBLE_LENGTH[n] ?? 25): string {
  const other = exoticOf(n);
  if (other) return other.scramble(random, SCRAMBLE_LENGTH[n]);
  // A 2x2 needs only three sides: turning the opposite one is the same as turning the cube.
  const sides = n === 2 ? ["U", "R", "F"] : ["U", "D", "R", "L", "F", "B"];
  // Every inner layer has to turn apart from its neighbours somewhere, or the pieces between them never mix:
  // two layers together on a 4x4 and a 5x5, and three as well on a 6x6 and a 7x7.
  for (let depth = 2; depth <= Math.floor(n / 2); depth += 1) {
    const mark = depth === 2 ? "" : String(depth);
    sides.push(`${mark}Uw`, `${mark}Rw`, `${mark}Fw`);
  }
  const moves: string[] = [];
  let last = "";
  let before = "";
  while (moves.length < length) {
    const side = sides[Math.floor(random() * sides.length)];
    const axis = AXIS_OF[side.replace(/^\d/, "")[0]][0];
    // Not the same side twice running, and not a third move on one axis (R L R is two moves, not three).
    if (side === last || (last && before && AXIS_OF[last.replace(/^\d/, "")[0]][0] === axis && AXIS_OF[before.replace(/^\d/, "")[0]][0] === axis)) continue;
    moves.push(side + ["", "'", "2"][Math.floor(random() * 3)]);
    before = last;
    last = side;
  }
  return moves.join(" ");
}

/**
 * The Square-1: a cube cut into three layers that changes shape as it is mixed.
 *
 * The top and the bottom layer each hold four corners (60 degree kites) and four
 * edges (30 degree triangles); the middle layer is two halves. A layer turns in
 * steps of 30 degrees. The slash turns the right half of the whole puzzle over,
 * and can only be made when the cut does not pass through a corner.
 *
 * Directions, seen from above with x to the right and y to the back (the viewer
 * stands at the front, at -y); angles grow counter-clockwise from +x. The cut is
 * the upright plane through the direction at 75 degrees: it meets the front
 * side a little left of its middle and the back side a little right of it. The
 * right half is the side that 345 degrees (-15) points into. The slash is a half
 * turn about that -15 degree line: a piece at angle a goes to -30 - a, and the
 * top and the bottom change places.
 *
 * The state is 18 bytes, one per piece: 0-7 the pieces whose home is the top
 * layer, at home angles 0, 45 ... 315 (even numbers are edges, odd numbers are
 * corners), 8-15 the same for the bottom layer, 16 the left half of the middle
 * and 17 the right half. A byte is `flip * 12 + k`: the piece stands where its
 * home place goes when it is first turned over by the slash `flip` times and then
 * turned k steps of 30 degrees counter-clockwise (seen from above). So
 *   not flipped: angle = home + 30k, in its home layer;
 *   flipped:     angle = -30 - home + 30k, in the other layer, upside down.
 * A layer turn adds to k. The slash sends (flip, k) to (1 - flip, -k), because
 * turning over and then turning by t is turning by -t and then turning over.
 *
 * The moves are written without punctuation, so that the school's algorithm
 * reader leaves them alone:
 *   T3   the top layer 3 x 30 degrees clockwise seen from above   "(3,0)"
 *   B-2  the bottom layer 2 x 30 degrees counter-clockwise seen from below   "(0,-2)"
 *   /    the slash
 * The second number is clockwise seen from BELOW: measured here, that is the
 * convention under which the well-known "(1,0) / (-1,-1) / (0,1)" keeps the cube
 * shape and swaps edges (with the other sign its second slash is blocked).
 *
 * A thing to know before writing lessons: on this puzzle, as on a real one, a
 * slash made on the fully lined-up cube does NOT keep the cube shape (the front
 * edge lands where a corner belongs). The cube shape is kept when exactly one
 * layer is one step off: after T1 (or T-2, T4, T-5) with the bottom lined up, or
 * after B-1 (or B2, B-4, B5) with the top lined up. Algorithms printed as
 * starting with a bare "/" are meant to be made from such a position.
 *
 * This file imports model.ts for its types only.
 */
import type { Words } from "../../core/progress";
import type { Cube } from "../model";
import { SQUARE1, type Exotic, type Pad } from "./kit";

/** Colours, numbered as on the cubes: white, red, green, yellow, orange, blue. */
const WHITE = 0, RED = 1, GREEN = 2, YELLOW = 3, ORANGE = 4, BLUE = 5;
/** The colour of the side that faces 0, 90, 180 and 270 degrees: right red, back blue, left orange, front green. */
const SIDE_COLOURS = [RED, BLUE, ORANGE, GREEN] as const;

const PIECES = 18;
const LEFT_HALF = 16;
const RIGHT_HALF = 17;
/** Angles are counted in steps of 15 degrees, 24 to the circle: edges stand on even steps, corners on odd ones. */
const CIRCLE = 24;
const mod = (value: number, by: number): number => ((value % by) + by) % by;

export type Sq1Kind = "corner" | "edge" | "half";

export interface Sq1Piece {
  /** Its number in the state: 0-7 top home, 8-15 bottom home, 16 and 17 the middle. */
  id: number;
  kind: Sq1Kind;
  /** Where its home is: +1 top, 0 middle, -1 bottom. */
  homeLayer: number;
  /** The angle of its middle at home, in degrees. */
  homeAngle: number;
  /** Where it is now: +1 top, 0 middle, -1 bottom. */
  layer: number;
  /** The angle of its middle now, in degrees from 0 up to 360, counter-clockwise from +x seen from above. A half: 0 for the right one lying flat, 180 for the left one, 330 for the right one turned over. */
  angle: number;
  /** Turned over by the slash an odd number of times. */
  flipped: boolean;
  /** Steps of 30 degrees counter-clockwise it is turned from its home place (after turning over, when flipped): with `flipped`, all a picture needs to place it. */
  k: number;
  /** The colour of its cap (white for a top piece, yellow for a bottom one); a half has none and says -1. */
  cap: number;
  /** The colours of its outer sides at home, counter-clockwise seen from above: one for an edge, two for a corner, three for a half. */
  homeSides: number[];
  /** The same sides as they stand now, counter-clockwise seen from above: turned over, they read the other way round. */
  sides: number[];
}

interface Home {
  kind: Sq1Kind;
  layer: number;
  /** In steps of 15 degrees. */
  angle: number;
  cap: number;
  sides: number[];
}

const HOMES: readonly Home[] = Array.from({ length: PIECES }, (_, id): Home => {
  if (id === LEFT_HALF) return { kind: "half", layer: 0, angle: 12, cap: -1, sides: [BLUE, ORANGE, GREEN] };
  if (id === RIGHT_HALF) return { kind: "half", layer: 0, angle: 0, cap: -1, sides: [GREEN, RED, BLUE] };
  const slot = id % 8;
  const top = id < 8;
  const quarter = slot >> 1;
  // A corner between two sides shows first the side it leaves, then the side it comes to, going counter-clockwise.
  const sides = slot % 2 === 0 ? [SIDE_COLOURS[quarter]] : [SIDE_COLOURS[quarter], SIDE_COLOURS[(quarter + 1) % 4]];
  return { kind: slot % 2 === 0 ? "edge" : "corner", layer: top ? 1 : -1, angle: slot * 3, cap: top ? WHITE : YELLOW, sides };
});

/** Where piece `id` stands when its byte is `byte`: its layer and its angle in steps of 15 degrees. */
function placeOf(id: number, byte: number): { layer: number; angle: number; flipped: boolean; k: number } {
  const home = HOMES[id];
  const flipped = byte >= 12;
  const k = byte % 12;
  if (id >= LEFT_HALF) return { layer: 0, angle: flipped ? mod(-2 - home.angle, CIRCLE) : home.angle, flipped, k };
  return { layer: flipped ? -home.layer : home.layer, angle: mod((flipped ? -2 - home.angle : home.angle) + 2 * k, CIRCLE), flipped, k };
}

/** True for a piece of the top or bottom layer that lies in the right half: its middle is strictly between -105 and 75 degrees. */
const onRight = (angle: number): boolean => {
  const past = mod(angle + 7, CIRCLE);
  return past >= 1 && past <= 11;
};

/** Every piece of the puzzle as it stands: enough to draw it. */
export function sq1Pieces(cube: Cube): Sq1Piece[] {
  return HOMES.map((home, id) => {
    const at = placeOf(id, cube.s[id]);
    return {
      id,
      kind: home.kind,
      homeLayer: home.layer,
      homeAngle: home.angle * 15,
      layer: at.layer,
      angle: at.angle * 15,
      flipped: at.flipped,
      k: at.k,
      cap: home.cap,
      homeSides: [...home.sides],
      sides: at.flipped ? [...home.sides].reverse() : [...home.sides],
    };
  });
}

/** The slash can be made: no corner of either layer lies across the cut (a corner is cut when its middle is at 75 or 255 degrees). */
function slashOpen(cube: Cube): boolean {
  for (let id = 1; id < 16; id += 2) {
    const angle = placeOf(id, cube.s[id]).angle;
    if (angle === 5 || angle === 17) return false;
  }
  return true;
}

/** One layer, as the kinds of its pieces in order of angle; null when it is not eight pieces that alternate. */
function squareOffset(cube: Cube, layer: number): number | null {
  let count = 0;
  let offset = -1;
  for (let id = 0; id < 16; id += 1) {
    const at = placeOf(id, cube.s[id]);
    if (at.layer !== layer) continue;
    count += 1;
    if (id % 2 === 0) continue;
    // Four corners a quarter turn apart leave room for exactly one edge between each two.
    const here = at.angle % 6;
    if (offset >= 0 && here !== offset) return null;
    offset = here;
  }
  return count === 8 && offset >= 0 ? offset : null;
}

export interface Sq1Facts {
  /** Both layers are square: corners and edges alternate (a layer may still be a step or two off the middle). */
  square: boolean;
  /** Both layers are square and lined up with the sides of the cube. */
  aligned: boolean;
  slashOpen: boolean;
  /** Corners that are exactly in their home place, the right way up (of 8). */
  cornersHome: number;
  /** Edges that are exactly in their home place (of 8). */
  edgesHome: number;
  /** The right half of the middle lies as at the start, so the middle layer is a square slab. */
  middleFlat: boolean;
}

export function sq1Facts(cube: Cube): Sq1Facts {
  const top = squareOffset(cube, 1);
  const bottom = squareOffset(cube, -1);
  let cornersHome = 0;
  let edgesHome = 0;
  for (let id = 0; id < 16; id += 1) {
    if (cube.s[id] !== 0) continue;
    if (id % 2 === 1) cornersHome += 1;
    else edgesHome += 1;
  }
  // A corner at home stands at 45 degrees: three steps of 15, and every quarter turn from there.
  return { square: top !== null && bottom !== null, aligned: top === 3 && bottom === 3, slashOpen: slashOpen(cube), cornersHome, edgesHome, middleFlat: cube.s[RIGHT_HALF] < 12 };
}

// ---------------------------------------------------------------------- moves

interface Parsed {
  kind: "T" | "B" | "/";
  /** Steps of 30 degrees, -5 to 6, never 0; 0 for the slash. */
  steps: number;
}

function parse(text: string): Parsed | null {
  if (text === "/") return { kind: "/", steps: 0 };
  const match = /^([TB])(-?[1-9])$/.exec(text);
  if (!match) return null;
  const steps = Number(match[2]);
  if (steps < -5 || steps > 6) return null;
  return { kind: match[1] as "T" | "B", steps };
}

function turn(cube: Cube, move: string): Cube | null {
  const parsed = parse(move);
  if (!parsed) return null;
  if (parsed.kind === "/" && !slashOpen(cube)) return null;
  const s = cube.s.slice();
  for (let id = 0; id < PIECES; id += 1) {
    const byte = s[id];
    const flip = byte >= 12 ? 1 : 0;
    const k = byte % 12;
    if (parsed.kind === "/") {
      if (id === RIGHT_HALF) s[id] = (1 - flip) * 12;
      else if (id < 16 && onRight(placeOf(id, byte).angle)) s[id] = (1 - flip) * 12 + mod(-k, 12);
      continue;
    }
    if (id >= 16) continue;
    const layer = flip ? -HOMES[id].layer : HOMES[id].layer;
    // Clockwise seen from above takes angle away; clockwise seen from below adds it.
    if (parsed.kind === "T" && layer === 1) s[id] = flip * 12 + mod(k - parsed.steps, 12);
    if (parsed.kind === "B" && layer === -1) s[id] = flip * 12 + mod(k + parsed.steps, 12);
  }
  return { n: SQUARE1, s, frame: cube.frame.slice() };
}

/** Splits an algorithm as the school does: brackets and commas are only for the eye. */
const split = (alg: string): string[] => alg.replace(/[()[\],]/g, " ").split(/\s+/).filter(Boolean);

/** The puzzle after a whole algorithm; null when one of its slashes is blocked or a move is not one. */
export function sq1Apply(cube: Cube, alg: string | readonly string[]): Cube | null {
  let next: Cube | null = cube;
  for (const move of typeof alg === "string" ? split(alg) : alg) {
    next = turn(next, move);
    if (!next) return null;
  }
  return next;
}

function invertMove(move: string): string {
  const parsed = parse(move);
  if (!parsed || parsed.kind === "/" || parsed.steps === 6) return move;
  return `${parsed.kind}${-parsed.steps}`;
}

/** The algorithm that undoes this one. */
export const sq1Inverse = (alg: string): string => split(alg).reverse().map(invertMove).join(" ");

function presses(move: string): string[] {
  const parsed = parse(move);
  if (!parsed) return [];
  if (parsed.kind === "/") return ["/"];
  return new Array<string>(Math.abs(parsed.steps)).fill(`${parsed.kind}${parsed.steps > 0 ? 1 : -1}`);
}

function written(move: string): string {
  const parsed = parse(move);
  if (!parsed || parsed.kind === "/") return move;
  return parsed.kind === "T" ? `(${parsed.steps},0)` : `(0,${parsed.steps})`;
}

// --------------------------------------------------------------------- solved

/** The six strips of colour a side shows on the top and bottom layers, or null when a layer is not square and lined up. */
function sideStrips(cube: Cube): { caps: number[][]; sides: number[][] } | null {
  const facts = sq1Facts(cube);
  if (!facts.aligned) return null;
  const caps: number[][] = [[], []];
  const sides: number[][] = [[], [], [], []];
  for (const piece of sq1Pieces(cube)) {
    if (piece.kind === "half") continue;
    caps[piece.layer === 1 ? 0 : 1].push(piece.cap);
    if (piece.kind === "edge") sides[(piece.angle / 90) % 4].push(piece.sides[0]);
    else {
      // A corner at 45 degrees shows its first side to the right (0) and its second to the back (90).
      const quarter = (piece.angle - 45) / 90;
      sides[quarter % 4].push(piece.sides[0]);
      sides[(quarter + 1) % 4].push(piece.sides[1]);
    }
  }
  return { caps, sides };
}

/**
 * Solved as a person judges it: a cube again, white on top, yellow below, and
 * each of the four sides one colour across its top and bottom strips, with the
 * middle layer a flat slab.
 *
 * The middle band cannot turn, so its colours are not asked to agree: the
 * start counts, and so do the three states where the top and the bottom have
 * BOTH gone round by the same quarter turns (each side still one colour; only
 * the middle band then shows its old colour). The top a quarter turn round from
 * the bottom is not solved, and neither is the cube with its top and bottom
 * layers changed over (yellow on top), though its sides are whole too.
 */
function isSolved(cube: Cube): boolean {
  if (cube.s[RIGHT_HALF] >= 12) return false;
  const strips = sideStrips(cube);
  if (!strips) return false;
  const all = (colours: number[], colour: number): boolean => colours.every((other) => other === colour);
  return all(strips.caps[0], WHITE) && all(strips.caps[1], YELLOW) && strips.sides.every((side) => all(side, side[0]));
}

// ------------------------------------------------------------------- scramble

/** The pairs of turns (top, bottom) after which the slash can be made, never both zero. */
function openPairs(cube: Cube): [number, number][] {
  const pairs: [number, number][] = [];
  // Each layer is tried alone first: the slash is open when both layers leave the cut free.
  const free = (kind: "T" | "B"): number[] => {
    const steps: number[] = [];
    for (let n = -5; n <= 6; n += 1) {
      const after = n === 0 ? cube : turn(cube, `${kind}${n}`)!;
      if (layerFree(after, kind === "T" ? 1 : -1)) steps.push(n);
    }
    return steps;
  };
  const tops = free("T");
  const bottoms = free("B");
  for (const a of tops) for (const b of bottoms) if (a !== 0 || b !== 0) pairs.push([a, b]);
  return pairs;
}

function layerFree(cube: Cube, layer: number): boolean {
  for (let id = 1; id < 16; id += 2) {
    const at = placeOf(id, cube.s[id]);
    if (at.layer === layer && (at.angle === 5 || at.angle === 17)) return false;
  }
  return true;
}

function scramble(random: () => number, length = 14): string {
  const moves: string[] = [];
  let cube = SQ1.solved();
  let slashes = 0;
  // One more step is added in the (very rare) case that the mixing comes back to a solved cube.
  while (slashes < length || isSolved(cube)) {
    const pairs = openPairs(cube);
    const [a, b] = pairs[Math.floor(random() * pairs.length) % pairs.length];
    if (a !== 0) moves.push(`T${a}`);
    if (b !== 0) moves.push(`B${b}`);
    moves.push("/");
    cube = sq1Apply(cube, [...(a !== 0 ? [`T${a}`] : []), ...(b !== 0 ? [`B${b}`] : []), "/"])!;
    slashes += 1;
  }
  return moves.join(" ");
}

// ----------------------------------------------------------------- algorithms

/**
 * Algorithms measured on this model from the solved cube (the tests hold every
 * one to what is said here). Places are named as on a cube: UF is the top edge
 * at the front, DBR the bottom corner at the back right. "A and B change
 * places" is a swap; every slash of every one can be made, and all end in a
 * cube shape lined up with the middle as stated. Those found by search are the
 * shortest there are, counted in slashes, with any turns of the layers allowed
 * before the first slash and after the last.
 *
 * The very shortest way to move pieces and be a cube shape again is one slash,
 * "T1 / T-1" (or "B-1 / B1"): four corners and four edges change layers, and
 * the middle is left flipped.
 */
export const SQ1_ALGS = {
  /** Turns the middle layer's right half over and touches nothing else (3 slashes). Twice over is nothing. */
  middle: "/ T6 / T6 / T6",
  /** The well-known "(1,0) / (-1,-1) / (0,1)": UF changes places with DB, and UB with DF; corners and middle stay (2 slashes: the shortest that leaves the middle flat, and no shorter one moves so few pieces). Twice over is nothing. */
  edgesAcross: "T1 / T-1 B-1 / B1",
  /** Two edges change places in each layer, next to each other: UB with UL, DR with DB; corners and middle stay (4 slashes). Twice over is nothing. */
  edgesBoth: "T1 / T3 / T-1 B-1 / T-2 B1 / T-1",
  /** Two corners next to each other change places in each layer, and two edges with them: UBR with UBL, UR with UB, DBR with DBL, DR with DB; middle stays (4 slashes). Twice over is nothing. */
  cornersBoth: "/ T3 / T-3 B-3 / B3 /",
  /** Two corners next to each other change places in each layer and no edge moves: UBR with UFR, DBR with DFR; middle stays (4 slashes, found by search). Twice over is nothing. */
  cornersOnly: "T-3 B2 / T3 / T-2 B-2 / T-1 B2 / T3 B-2",
  /** In the top layer only: the corners UBR and UFR change places, and the edges UR and UF (6 slashes, found by search). Twice over is nothing. */
  jTop: "/ T-3 / B3 / T-3 / T3 / T3 B-3 / T3",
  /** In the top layer only: three edges go round (UR to UB to UL to UR) and three corners (UBR to UBL to UFL to UBR) (6 slashes). Three times over is nothing. */
  cycleTop: "/ T3 B-3 / T3 / T-3 / B3 / T-3 /",
  /** In the top layer only: opposite edges change places, UR with UL and UB with UF; corners stay (6 slashes, found by search). Twice over is nothing. */
  hTop: "/ T3 B-3 / T-3 B3 / T1 / T3 B-3 / T-3 B3 / T-1",
  /** In the top layer only: edges next to each other change places, UR with UF and UB with UL; corners stay (6 slashes, found by search). Twice over is nothing. */
  zTop: "T1 / T-1 B-1 / T3 / T1 B1 / T-3 / T-1 B-1 / B1",
  /** In the top layer only: three edges go round (UR to UB to UF to UR) and nothing else moves (8 slashes, found by search). Three times over is nothing. */
  edges3Top: "T-2 / B-3 / T-1 / T3 / T1 / B3 / T-1 / T-3 / T3",
  /** In the top layer only: three corners go round (UBR to UBL to UFR to UBR) and nothing else moves (8 slashes, found by search). Three times over is nothing. */
  corners3Top: "/ B-3 / T-2 / T3 / T2 / B3 / T-2 / T-3 / T2",
  /** Parity: the corners UBR and UFR change places and nothing else at all moves (10 slashes, found by search). It leaves the cube shape on the way. Twice over is nothing. */
  cornerSwap: "/ T-3 B-3 / B3 / T-4 B2 / B-2 / T-4 B2 / T-2 B4 / T-4 / T1 B-2 / T-3 B-3 /",
  /** Parity: the edges UB and UF change places and nothing else at all moves (10 slashes, found by search). It leaves the cube shape on the way. Twice over is nothing. */
  edgeSwap: "/ T-3 B-3 / T-3 / T-1 B5 / T-2 B4 / T2 / T2 B-4 / T-2 B4 / T1 / T-3 B-3 / T-3",
  /** Parity, the well-known long one, with the last turns set so that it ends lined up: the edges UB and UF change places and nothing else moves (14 slashes). Twice over is nothing. */
  parity: "/ T3 B3 / T1 / T-2 B-2 / T2 / T2 B2 / T-1 / T-3 B-3 / T-2 / T3 B3 / T3 / T-1 B-1 / T-3 / T1 B1 / T-4 B-3",
} as const;

/**
 * Short walks from the solved cube that lose the cube shape, for the lesson
 * "back to a cube shape": the way back is `sq1Inverse` of each ("/" undoes
 * itself, "/ T3 /" is undone by "/ T-3 /", "/ T6 /" by itself, "T1 / T2 /" by
 * "/ T-2 / T-1", "/ T3 B3 /" by "/ B-3 T-3 /").
 */
export const SQ1_SHAPES: readonly string[] = ["/", "/ T3 /", "/ T6 /", "T1 / T2 /", "/ T3 B3 /"];

// ----------------------------------------------------------------------- pads

const PADS: readonly Pad[] = [
  {
    id: "layers",
    name: { vi: "Xoay tầng", en: "Layers" },
    keys: [
      { move: "T1", label: "(+1, 0)", hint: { vi: "Trên, thuận chiều", en: "Top, clockwise" } },
      { move: "T-1", label: "(−1, 0)", hint: { vi: "Trên, ngược chiều", en: "Top, the other way" } },
      { move: "B1", label: "(0, +1)", hint: { vi: "Dưới, thuận chiều", en: "Bottom, clockwise" } },
      { move: "B-1", label: "(0, −1)", hint: { vi: "Dưới, ngược chiều", en: "Bottom, the other way" } },
      { move: "/", label: "/", hint: { vi: "Lật nửa phải", en: "Flip the right half" } },
    ],
  },
];

function standing(cube: Cube): Words {
  if (isSolved(cube)) return { vi: "Hoàn thành!", en: "Solved!" };
  return sq1Facts(cube).square ? { vi: "Đã về hình vuông", en: "Back to a cube shape" } : { vi: "Chưa về hình vuông", en: "Not a cube shape yet" };
}

export const SQ1: Exotic = {
  code: SQUARE1,
  name: { vi: "Square-1", en: "Square-1" },
  solved: () => ({ n: SQUARE1, s: new Uint8Array(PIECES), frame: new Uint8Array(6) }),
  isMove: (text) => parse(text) !== null,
  turn,
  isSolved,
  invertMove,
  presses,
  isSpin: () => false,
  scramble,
  pads: PADS,
  written,
  standing,
};

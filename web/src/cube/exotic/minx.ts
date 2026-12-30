/**
 * The Megaminx: twelve five-sided faces, each turning by fifths.
 *
 * Nothing here is a typed table. The twelve faces are the faces of a regular
 * dodecahedron; each is cut into eleven stickers (a centre, five edges, five
 * corners) by drawing a smaller pentagon inside it and carrying its sides out to
 * the rim. A turn rotates the 26 stickers nearest a face about that face, and
 * the permutation is read off by seeing where each sticker's middle lands.
 *
 * It is held with one face up (U) and one toward the viewer (F), which has R to
 * its right and L to its left; behind them are BR and BL. Each lower face is
 * opposite an upper one: D-U, B-F, DBL-R, DL-BR, DR-BL, DBR-L.
 *
 * Colours share the numbers of their home faces.
 */
import type { Words } from "../../core/progress";
import type { Cube } from "../model";
import { MEGAMINX, type Exotic, type Pad, type PadKey } from "./kit";

export type Vec = readonly [number, number, number];

/** The faces in the order of their numbers: face i + 6 is opposite face i. */
export const MINX_FACES = ["U", "F", "R", "BR", "BL", "L", "D", "B", "DBL", "DL", "DR", "DBR"] as const;
export const MINX_COLOUR_NAMES = ["white", "red", "green", "purple", "yellow", "blue", "grey", "orange", "lime", "pink", "cream", "sky"] as const;
/** Stickers on one face: 0 is the centre, 1 to 5 the edges, 6 to 10 the corners. */
export const PER_FACE = 11;
/** How large the centre pentagon is beside its face. */
const INNER = 0.5;
const FIFTH = (2 * Math.PI) / 5;
const MOVE = /^(DBR|DBL|BR|BL|DR|DL|[URFLDB]|y)(2'|2|')?$/;

const add = (a: Vec, b: Vec): Vec => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec): Vec => scale(a, 1 / Math.hypot(a[0], a[1], a[2]));
const mean = (points: readonly Vec[]): Vec => scale(points.reduce(add), 1 / points.length);
const keyOf = (a: Vec): string => a.map((x) => Math.round(x * 1e4) + 0).join(",");

/** A point turned about an axis through the middle, the right-hand way. */
export function rotated(point: Vec, axis: Vec, angle: number): Vec {
  const c = Math.cos(angle), s = Math.sin(angle);
  return add(add(scale(point, c), scale(cross(axis, point), s)), scale(axis, dot(axis, point) * (1 - c)));
}

export interface MinxPiece {
  kind: "corner" | "edge" | "centre";
  /** Its stickers: three, two or one. */
  stickers: number[];
}

export interface MinxGeometry {
  /** Outward direction of each face; the face is one unit from the middle, so this is also its centre. */
  normals: Vec[];
  /** The five faces round each face, clockwise as seen from outside it. */
  neighbours: number[][];
  /** The five outer corners of each face, clockwise from outside: corner j lies between neighbours j and j + 1. */
  pentagons: Vec[][];
  /** The outline of each of the 132 stickers, clockwise from outside. Sticker f * 11 + k is on face f. */
  polygons: Vec[][];
  centroids: Vec[];
  /** For each face, the 26 stickers its turn carries. */
  layers: number[][];
  /** How far from the middle, along a face's normal, the cut under its layer lies. */
  cut: number;
  pieces: MinxPiece[];
  /** For each sticker, the piece it is on. */
  pieceOf: number[];
}

let GEOMETRY: MinxGeometry | null = null;

export function minxGeometry(): MinxGeometry {
  if (GEOMETRY) return GEOMETRY;
  // U is up and F leans toward the viewer (+z); R is to the viewer's right (+x).
  const ring = (k: number): Vec => [(2 / Math.sqrt(5)) * Math.sin(k * FIFTH), 1 / Math.sqrt(5), (2 / Math.sqrt(5)) * Math.cos(k * FIFTH)];
  const upper: Vec[] = [[0, 1, 0], ring(0), ring(1), ring(2), ring(3), ring(4)];
  const normals = [...upper, ...upper.map((n) => scale(n, -1))];

  const neighbours = normals.map((normal, face) => {
    const near = normals.map((_, other) => other).filter((other) => other !== face && dot(normals[other], normal) > 0.1);
    const first = unit(sub(normals[near[0]], scale(normal, dot(normals[near[0]], normal))));
    const second = cross(normal, first);
    // Seen from outside, n x e is a step anticlockwise: clockwise is the angle falling.
    const clockwise = (other: number): number => (2 * Math.PI - Math.atan2(dot(normals[other], second), dot(normals[other], first))) % (2 * Math.PI);
    return near.sort((a, b) => clockwise(a) - clockwise(b));
  });

  // A corner of the solid is where three faces meet: along the sum of their normals.
  const pentagons = normals.map((normal, face) =>
    neighbours[face].map((a, j) => {
      const sum = add(add(normal, normals[a]), normals[neighbours[face][(j + 1) % 5]]);
      return scale(sum, 1 / dot(sum, normal));
    }),
  );

  const polygons: Vec[][] = [];
  normals.forEach((normal, face) => {
    const outer = pentagons[face];
    const inner = outer.map((v) => add(normal, scale(sub(v, normal), INNER)));
    const at = <T>(list: readonly T[], j: number): T => list[(j + 5) % 5];
    /** Where the line from a through b, carried on past b, meets the line through c and d. */
    const meet = (a: Vec, b: Vec, c: Vec, d: Vec): Vec => {
      const along = sub(b, a), other = sub(d, c);
      const t = dot(cross(sub(c, a), other), normal) / dot(cross(along, other), normal);
      return add(a, scale(along, t));
    };
    // Edge j of the face runs from corner j - 1 to corner j. Two cuts cross it: near its start and near its end.
    const start = outer.map((_, j) => meet(at(inner, j - 2), at(inner, j - 1), at(outer, j - 1), outer[j]));
    const end = outer.map((_, j) => meet(at(inner, j + 1), inner[j], at(outer, j - 1), outer[j]));
    polygons.push(inner);
    for (let j = 0; j < 5; j += 1) polygons.push([start[j], end[j], inner[j], at(inner, j - 1)]);
    for (let j = 0; j < 5; j += 1) polygons.push([outer[j], at(start, j + 1), inner[j], end[j]]);
  });
  const centroids = polygons.map(mean);

  const layers = normals.map((normal) => {
    const order = centroids.map((_, i) => i).sort((a, b) => dot(centroids[b], normal) - dot(centroids[a], normal));
    if (dot(centroids[order[25]], normal) - dot(centroids[order[26]], normal) < 0.05) throw new Error("minx: a layer is not clear of the rest");
    return order.slice(0, 26).sort((a, b) => a - b);
  });
  // The cut under U passes through the upper side of F's centre pentagon.
  const cut = Math.max(...polygons[PER_FACE].map((point) => dot(point, normals[0])));

  // Corner stickers that share a corner of the solid are one piece; so are edge stickers that share the middle of a rim.
  const pieces: MinxPiece[] = [];
  const pieceOf: number[] = new Array(polygons.length).fill(-1);
  const known = new Map<string, number>();
  polygons.forEach((polygon, i) => {
    const k = i % PER_FACE;
    const kind = k === 0 ? "centre" : k <= 5 ? "edge" : "corner";
    const key = kind === "centre" ? `c${i}` : kind === "edge" ? keyOf(mean([polygon[0], polygon[1]])) : keyOf(polygon[0]);
    let piece = known.get(key);
    if (piece === undefined) {
      piece = pieces.length;
      pieces.push({ kind, stickers: [] });
      known.set(key, piece);
    }
    pieces[piece].stickers.push(i);
    pieceOf[i] = piece;
  });

  GEOMETRY = { normals, neighbours, pentagons, polygons, centroids, layers, cut, pieces, pieceOf };
  return GEOMETRY;
}

// ---------------------------------------------------------------- the moves

export interface MinxMove {
  /** The face turned, or -1 for a turn of the whole puzzle (about U). */
  face: number;
  /** Fifths clockwise as seen from outside the face: 1, 2, -1 or -2. */
  fifths: number;
}

export function parseMinx(move: string): MinxMove | null {
  const match = MOVE.exec(move);
  if (!match) return null;
  const fifths = { "": 1, "'": -1, "2": 2, "2'": -2 }[match[2] ?? ""] as number;
  return { face: match[1] === "y" ? -1 : MINX_FACES.indexOf(match[1] as (typeof MINX_FACES)[number]), fifths };
}

/** The axis a move turns about, and the angle by the right-hand rule (clockwise from outside is negative). */
export function minxRotation(move: string): { axis: Vec; angle: number } | null {
  const parsed = parseMinx(move);
  if (!parsed) return null;
  return { axis: minxGeometry().normals[Math.max(0, parsed.face)], angle: -FIFTH * parsed.fifths };
}

/** The stickers a move carries: a layer of 26, or all of them for a spin. */
export function minxCarried(move: string): number[] {
  const parsed = parseMinx(move);
  if (!parsed) return [];
  const shape = minxGeometry();
  return parsed.face < 0 ? shape.centroids.map((_, i) => i) : shape.layers[parsed.face];
}

const PERMS = new Map<string, Uint8Array>();

/** Where each sticker goes under a move: the colour at i is at perm[i] afterwards. */
export function minxPerm(move: string): Uint8Array | null {
  const known = PERMS.get(move);
  if (known) return known;
  const turn = minxRotation(move);
  if (!turn) return null;
  const shape = minxGeometry();
  const place = new Map(shape.centroids.map((centroid, i) => [keyOf(centroid), i]));
  const perm = Uint8Array.from(shape.centroids, (_, i) => i);
  const seen = new Set<number>();
  for (const i of minxCarried(move)) {
    const to = place.get(keyOf(rotated(shape.centroids[i], turn.axis, turn.angle)));
    if (to === undefined || seen.has(to)) throw new Error(`minx: ${move} does not carry sticker ${i} onto a sticker`);
    seen.add(to);
    perm[i] = to;
  }
  PERMS.set(move, perm);
  return perm;
}

function solved(): Cube {
  return { n: MEGAMINX, s: Uint8Array.from({ length: MINX_FACES.length * PER_FACE }, (_, i) => Math.floor(i / PER_FACE)), frame: new Uint8Array(6) };
}

function turn(cube: Cube, move: string): Cube | null {
  const perm = minxPerm(move);
  if (!perm) return null;
  const s = new Uint8Array(cube.s.length);
  for (let i = 0; i < s.length; i += 1) s[perm[i]] = cube.s[i];
  return { n: cube.n, s, frame: cube.frame.slice() };
}

/** The puzzle after a run of moves separated by spaces. Throws on a word that is not a move. */
export function minxApply(cube: Cube, moves: string): Cube {
  let now = cube;
  for (const move of moves.split(/\s+/).filter(Boolean)) {
    const next = turn(now, move);
    if (!next) throw new Error(`minx: "${move}" is not a move`);
    now = next;
  }
  return now;
}

/** A run of moves undone: backwards, each one inverted. */
export function minxInverse(moves: string): string {
  return moves.split(/\s+/).filter(Boolean).reverse().map(invertMove).join(" ");
}

function invertMove(move: string): string {
  return move.endsWith("'") ? move.slice(0, -1) : `${move}'`;
}

function presses(move: string): string[] {
  const parsed = parseMinx(move);
  if (!parsed || Math.abs(parsed.fifths) === 1) return [move];
  const single = move.replace(/2'?$/, "") + (parsed.fifths < 0 ? "'" : "");
  return [single, single];
}

const faceDone = (cube: Cube, face: number): boolean => {
  for (let k = 1; k < PER_FACE; k += 1) if (cube.s[face * PER_FACE + k] !== cube.s[face * PER_FACE]) return false;
  return true;
};

function isSolved(cube: Cube): boolean {
  return MINX_FACES.every((_, face) => faceDone(cube, face));
}

function scramble(random: () => number, length = 60): string {
  const amounts = ["", "'", "2", "2'"];
  const moves: string[] = [];
  let last = -1;
  while (moves.length < length) {
    const face = Math.floor(random() * MINX_FACES.length);
    if (face === last) continue;
    last = face;
    moves.push(MINX_FACES[face] + amounts[Math.floor(random() * amounts.length)]);
  }
  return moves.join(" ");
}

// ---------------------------------------------------------------- the facts

export interface MinxFacts {
  /** Faces that are all one colour. */
  sidesDone: number;
  /** Everything outside the U layer is home: only the last layer is left. */
  lowerDone: boolean;
  /** How many of the five edge stickers on U show U's centre colour (five: the star). */
  starEdges: number;
  /** How many of the five corner stickers on U show U's centre colour. */
  topCorners: number;
  /** How many of the five U edges, and of the five U corners, are wholly home (every sticker matching its face's centre). */
  edgesHome: number;
  cornersHome: number;
}

export function minxFacts(cube: Cube): MinxFacts {
  const shape = minxGeometry();
  const home = (i: number): boolean => cube.s[i] === cube.s[Math.floor(i / PER_FACE) * PER_FACE];
  const top = new Set(shape.layers[0]);
  const count = (from: number, to: number): number => {
    let sum = 0;
    for (let k = from; k <= to; k += 1) sum += home(k) ? 1 : 0;
    return sum;
  };
  const piecesHome = (kind: string): number => shape.pieces.filter((piece) => piece.kind === kind && top.has(piece.stickers[0]) && piece.stickers.every(home)).length;
  return {
    sidesDone: MINX_FACES.filter((_, face) => faceDone(cube, face)).length,
    lowerDone: shape.centroids.every((_, i) => top.has(i) || home(i)),
    starEdges: count(1, 5),
    topCorners: count(6, 10),
    edgesHome: piecesHome("edge"),
    cornersHome: piecesHome("corner"),
  };
}

export interface MinxEffect {
  /** The lower part (everything outside the U layer) is as it was. */
  lowerKept: boolean;
  /** U edges now somewhere else, and U edges turned over where they are. */
  edgesMoved: number;
  edgesFlipped: number;
  /** U corners now somewhere else, and U corners twisted where they are. */
  cornersMoved: number;
  cornersTwisted: number;
  /** Stickers on the U face that no longer show U's colour: all of them, then the edge ones (the star) and the corner ones. */
  topWrong: number;
  starWrong: number;
  topCornersWrong: number;
  /** How many times over it must be done to come back to the start. */
  order: number;
}

/** What a run of moves does to a solved puzzle, counted piece by piece in the U layer. Measured, never remembered. */
export function minxEffect(moves: string): MinxEffect {
  const shape = minxGeometry();
  const start = solved();
  const after = minxApply(start, moves);
  const top = new Set(shape.layers[0]);
  const tally = (kind: string): [number, number] => {
    let moved = 0, turned = 0;
    for (const piece of shape.pieces) {
      if (piece.kind !== kind || !top.has(piece.stickers[0])) continue;
      if (piece.stickers.every((i) => after.s[i] === start.s[i])) continue;
      const sameColours = [...piece.stickers.map((i) => after.s[i])].sort().join() === [...piece.stickers.map((i) => start.s[i])].sort().join();
      if (sameColours) turned += 1;
      else moved += 1;
    }
    return [moved, turned];
  };
  const [edgesMoved, edgesFlipped] = tally("edge");
  const [cornersMoved, cornersTwisted] = tally("corner");
  const wrong = (from: number, to: number): number => after.s.slice(from, to + 1).filter((colour) => colour !== 0).length;
  let order = 1;
  for (let now = after; !now.s.every((colour, i) => colour === start.s[i]); order += 1) now = minxApply(now, moves);
  return { lowerKept: minxFacts(after).lowerDone, edgesMoved, edgesFlipped, cornersMoved, cornersTwisted, topWrong: wrong(0, 10), starWrong: wrong(1, 5), topCornersWrong: wrong(6, 10), order };
}

/**
 * Last-layer algorithms, each measured on this model (see the tests): what is said of them is what `minxEffect` counts.
 * All four leave everything outside the U layer as it was.
 */
export const MINX_ALGS = {
  /**
   * On a solved top, two star stickers leave it (the U-F and U-R edges end up showing another colour upward); three U edges and four U corners change places.
   * Used the other way: a top whose only two wrong star stickers are at U-F and U-BR gets its star from one go. Six times over is nothing.
   */
  star: "F R U R' U' F'",
  /** Cycles three U edges and touches nothing else at all: the star stays whole. Three times over is nothing. */
  edges3: "R U R' U R' U' R2 U' R' U R' U R U2'",
  /** Cycles three U corners (U-F-L to U-BL-L to U-BR-BL) and touches nothing else; the three twist as they go, so their U stickers leave the top. Three times over is nothing. */
  corners3: "L' U2 R U2' L U2 R' U2'",
  /** Twists two U corners where they stand (the one at U-F-R and the one at U-R-BR, opposite ways) and touches nothing else. Three times over is nothing. */
  twist: "DR' R' DR R DR' R' DR R U R' DR' R DR R' DR' R DR U'",
} as const;

// ----------------------------------------------------------------- the pads

const HINTS: Record<string, Words> = {
  U: { vi: "Trên", en: "Top" },
  F: { vi: "Trước", en: "Front" },
  R: { vi: "Phải trước", en: "Front right" },
  L: { vi: "Trái trước", en: "Front left" },
  BR: { vi: "Phải sau", en: "Back right" },
  BL: { vi: "Trái sau", en: "Back left" },
  D: { vi: "Dưới", en: "Bottom" },
  DR: { vi: "Dưới phải", en: "Lower right" },
  DL: { vi: "Dưới trái", en: "Lower left" },
  DBR: { vi: "Dưới sau phải", en: "Lower back right" },
  DBL: { vi: "Dưới sau trái", en: "Lower back left" },
  B: { vi: "Sau dưới", en: "Lower back" },
};

const keys = (faces: readonly string[]): PadKey[] => faces.flatMap((face) => [face, `${face}'`].map((move) => ({ move, label: move, hint: HINTS[face] })));

const PADS: readonly Pad[] = [
  { id: "upper", name: { vi: "Nửa trên", en: "Upper half" }, keys: keys(["U", "F", "R", "L", "BR", "BL"]) },
  { id: "lower", name: { vi: "Nửa dưới", en: "Lower half" }, keys: keys(["D", "DR", "DL", "DBR", "DBL", "B"]) },
];

export const MINX: Exotic = {
  code: MEGAMINX,
  name: { vi: "Megaminx", en: "Megaminx" },
  solved,
  isMove: (text) => MOVE.test(text),
  turn,
  isSolved,
  invertMove,
  presses,
  isSpin: (move) => parseMinx(move)?.face === -1,
  scramble,
  pads: PADS,
  written: (move) => move,
  standing(cube) {
    if (isSolved(cube)) return { vi: "Hoàn thành!", en: "Solved!" };
    const done = minxFacts(cube).sidesDone;
    return { vi: `Mặt đã xong: ${done}/12`, en: `Sides done: ${done}/12` };
  },
};

/**
 * What can be said about a cube on the way to solving it: which pieces are
 * home, and which stage of the beginner's method has been reached.
 *
 * "Home" is always measured against the colour each side is meant to be
 * (model.frameOf): the centres of a 3x3, the centres of a 4x4 once they are
 * built, and for a 2x2 whichever way of holding it fits its corners best.
 * Nothing here cares how the cube is held, so a learner may turn it about freely.
 */
import { D, OPPOSITE, U, apply, frameOf, geometry, isSolved, solvedCube, stickerAt, type Cube, type Piece } from "./model";

export const WHITE = U;
export const YELLOW = D;

const faceOf = (n: number, sticker: number): number => Math.floor(sticker / (n * n));

/** The 24 ways a correctly coloured cube can be held, as the colours of its six sides. */
const HOLDS: readonly string[] = (() => {
  const seen = new Set<string>();
  for (const first of ["", "x", "x2", "x'", "z", "z'"]) {
    for (const second of ["", "y", "y2", "y'"]) seen.add(apply(solvedCube(3), `${first} ${second}`).s.filter((_, i) => i % 9 === 4).join(""));
  }
  return [...seen];
})();

/** True when six side colours are those of a real cube: opposites and handedness right. */
export const validFrame = (frame: ArrayLike<number>): boolean => HOLDS.includes(Array.from(frame).join(""));

/** The frame in which this corner, where it now sits, is home. */
function frameFromCorner(cube: Cube, corner: Piece): Uint8Array {
  const frame = new Uint8Array(6);
  for (const sticker of corner.stickers) {
    const face = faceOf(cube.n, sticker);
    frame[face] = cube.s[sticker];
    frame[OPPOSITE[face]] = OPPOSITE[cube.s[sticker]];
  }
  return frame;
}

/** The centre block of each side of a 4x4 (or larger even cube), as sticker numbers. */
export function centreBlock(n: number, face: number): number[] {
  const cells: number[] = [];
  for (let row = 1; row < n - 1; row += 1) for (let col = 1; col < n - 1; col += 1) cells.push(stickerAt(n, face, row, col));
  return cells;
}

/** How many sides of a big cube have their centre in one colour. */
export function centresBuilt(cube: Cube): number {
  let built = 0;
  for (let face = 0; face < 6; face += 1) {
    const block = centreBlock(cube.n, face);
    if (block.every((sticker) => cube.s[sticker] === cube.s[block[0]])) built += 1;
  }
  return built;
}

/** All six centres built, and in the order of colours a real cube has. */
export function centresDone(cube: Cube): boolean {
  if (cube.n < 4) return true;
  return centresBuilt(cube) === 6 && validFrame([0, 1, 2, 3, 4, 5].map((face) => cube.s[centreBlock(cube.n, face)[0]]));
}

/** The edge places of a cube, each with the pieces that fill it (one on a 3x3, two "wings" on a 4x4). */
export function edgeSlots(n: number): Piece[][] {
  const slots = new Map<string, Piece[]>();
  for (const piece of geometry(n).pieces) {
    if (piece.kind !== "edge") continue;
    const key = piece.stickers.map((sticker) => faceOf(n, sticker)).join("");
    slots.set(key, [...(slots.get(key) ?? []), piece]);
  }
  return [...slots.values()];
}

/** How many edge places hold pieces that match each other (always 12 on a 3x3). */
export function edgesPaired(cube: Cube): number {
  return edgeSlots(cube.n).filter((slot) => slot.every((piece) => piece.stickers.every((sticker, k) => cube.s[sticker] === cube.s[slot[0].stickers[k]]))).length;
}

/** A 4x4 whose centres and edges are built: from here it is solved like a 3x3. */
export const reduced = (cube: Cube): boolean => centresDone(cube) && edgesPaired(cube) === 12;

/**
 * The frames worth judging a cube by. A cube with centres has one. A 2x2 has
 * none of its own, so every frame that one of its corners suggests is tried.
 */
export function frames(cube: Cube): Uint8Array[] {
  if (cube.n % 2 === 1) return [frameOf(cube)];
  if (cube.n >= 4 && centresDone(cube)) return [Uint8Array.from([0, 1, 2, 3, 4, 5].map((face) => cube.s[centreBlock(cube.n, face)[0]]))];
  const seen = new Map<string, Uint8Array>();
  for (const piece of geometry(cube.n).pieces) {
    if (piece.kind !== "corner") continue;
    const frame = frameFromCorner(cube, piece);
    if (validFrame(frame)) seen.set(frame.join(""), frame);
  }
  return [...seen.values()];
}

// -------------------------------------------------------------------- stages

/** The stages of the beginner's method, in the order they are reached. */
export const STAGES = ["start", "cross", "layer1", "layer2", "topCross", "topEdges", "placed", "solved"] as const;
export type Stage = (typeof STAGES)[number];

const touches = (n: number, piece: Piece, face: number): boolean => piece.stickers.some((sticker) => faceOf(n, sticker) === face);
const pieceHome = (cube: Cube, frame: ArrayLike<number>, piece: Piece): boolean => piece.stickers.every((sticker) => cube.s[sticker] === frame[faceOf(cube.n, sticker)]);
/** In its place, though perhaps twisted: its colours are those of the sides it touches. */
const pieceInPlace = (cube: Cube, frame: ArrayLike<number>, piece: Piece): boolean => {
  const have = piece.stickers.map((sticker) => cube.s[sticker]).sort().join("");
  const want = piece.stickers.map((sticker) => frame[faceOf(cube.n, sticker)]).sort().join("");
  return have === want;
};

/** How far along the method a cube is, judged by one frame. Only outer pieces count: a 4x4 is read as the 3x3 it has become. */
export function stageIn(cube: Cube, frame: ArrayLike<number>): Stage {
  const n = cube.n;
  const white = Array.from(frame).indexOf(WHITE);
  const yellow = Array.from(frame).indexOf(YELLOW);
  const pieces = geometry(n).pieces.filter((piece) => piece.kind !== "centre");
  const edges = pieces.filter((piece) => piece.kind === "edge");
  const home = (list: Piece[]): boolean => list.every((piece) => pieceHome(cube, frame, piece));
  if (!home(edges.filter((piece) => touches(n, piece, white)))) return "start";
  if (!home(pieces.filter((piece) => touches(n, piece, white)))) return n === 2 ? "start" : "cross";
  if (!home(pieces.filter((piece) => !touches(n, piece, yellow)))) return "layer1";
  const top = pieces.filter((piece) => touches(n, piece, yellow));
  const topEdges = top.filter((piece) => piece.kind === "edge");
  if (!topEdges.every((piece) => piece.stickers.some((sticker) => faceOf(n, sticker) === yellow && cube.s[sticker] === YELLOW))) return "layer2";
  if (!home(topEdges)) return "topCross";
  if (!top.every((piece) => pieceInPlace(cube, frame, piece))) return "topEdges";
  if (!home(top)) return "placed";
  return "solved";
}

/** The frame that shows a cube at its best, and the stage it has reached in it. */
export function progress(cube: Cube): { stage: Stage; frame: Uint8Array } {
  let best: { stage: Stage; frame: Uint8Array; homes: number } | null = null;
  for (const frame of frames(cube)) {
    const stage = stageIn(cube, frame);
    let homes = 0;
    for (let i = 0; i < cube.s.length; i += 1) if (cube.s[i] === frame[faceOf(cube.n, i)]) homes += 1;
    if (!best || STAGES.indexOf(stage) > STAGES.indexOf(best.stage) || (stage === best.stage && homes > best.homes)) best = { stage, frame, homes };
  }
  return best ?? { stage: "start", frame: frameOf(cube) };
}

/** True when the cube has come at least this far. A 4x4 must first be reduced. */
export function reached(cube: Cube, stage: Stage): boolean {
  if (stage === "solved") return isSolved(cube);
  if (cube.n >= 4 && !reduced(cube)) return false;
  return STAGES.indexOf(progress(cube).stage) >= STAGES.indexOf(stage);
}

/** How many of the pieces of one side are home (the white edges while the cross is built, and so on). */
export function homeCount(cube: Cube, frame: ArrayLike<number>, kind: "corner" | "edge", where: "white" | "yellow" | "middle"): number {
  const n = cube.n;
  const white = Array.from(frame).indexOf(WHITE);
  const yellow = Array.from(frame).indexOf(YELLOW);
  return geometry(n).pieces.filter((piece) => {
    if (piece.kind !== kind) return false;
    const side = touches(n, piece, white) ? "white" : touches(n, piece, yellow) ? "yellow" : "middle";
    return side === where && pieceHome(cube, frame, piece);
  }).length;
}

/**
 * The 3x3 that a reduced 4x4 has become: its corners, one wing of each edge
 * and its centres. Outer turns and whole-cube turns do the same to both.
 */
export function asThree(cube: Cube): Cube {
  const n = cube.n;
  const three = solvedCube(3);
  const last = n - 1;
  const pick = (index: number): number => (index === 0 ? 0 : index === 2 ? last : 1);
  for (let face = 0; face < 6; face += 1) {
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) three.s[stickerAt(3, face, row, col)] = cube.s[stickerAt(n, face, pick(row), pick(col))];
    }
  }
  return three;
}

/**
 * Every algorithm the lessons teach, in one place: the lessons, the coach and
 * the examinations all read them from here, and algs.test.ts checks what each
 * one really does to a cube, so none is trusted from memory.
 */
import type { Words } from "../core/progress";

export const ALGS = {
  /** The four moves everything starts with. Six times over, the cube is as it was. */
  sexy: "R U R' U'",
  /** A top edge goes down into the middle layer, to the right of the front. */
  edgeRight: "U R U' R' U' F' U F",
  /** The same, to the left. */
  edgeLeft: "U' L' U L U F U' F'",
  /** Dot, L, line, cross: flips two top edges. */
  topCross: "F R U R' U' F'",
  /** Turns three top edges about, keeping the one at the front... and three corners with them. */
  sune: "R U R' U R U2 R'",
  /** Three top corners change places; the one at the front right stays. */
  niklas: "U R U' L' U R' U' L",
  /** Twists the corner at the front right of the top, a third of a turn; twice over, the other way. */
  twist: "R' D' R D R' D' R D",

  // 4x4
  /** Joins the two wings waiting at the front left and front right, and takes the pair up. */
  pair: "Uw' R U R' Uw",
  /** Joins the last two edges when both are at the front. */
  pairLast: "Uw' R U R' F R' F' R Uw",
  /** Flips the edge at the front of the top and nothing else: a case a 3x3 never shows. */
  flipParity: "2R2 B2 U2 2L U2 2R' U2 2R U2 F2 2R F2 2L' B2 2R2",
  /** Swaps the front and back edges of the top and nothing else. */
  swapParity: "2R2 U2 2R2 Uw2 2R2 Uw2 U2",
} as const;

/**
 * The two cases of an even cube, written for its size. On a 4x4 the inner half of the right side is the one layer
 * "2R"; on a 6x6 it is two layers, "2-3R", and "the two top layers" become three. An odd cube never shows these cases:
 * its middle edges and centres are a true 3x3.
 */
export function parityAlgs(n: number): { flip: string; swap: string } {
  const half = Math.floor(n / 2);
  if (half <= 2) return { flip: ALGS.flipParity, swap: ALGS.swapParity };
  const widen = (alg: string): string =>
    alg
      .split(" ")
      .map((move) => move.replace(/^2([RL])/, `2-${half}$1`).replace(/^Uw/, `${half}Uw`))
      .join(" ");
  return { flip: widen(ALGS.flipParity), swap: widen(ALGS.swapParity) };
}

/**
 * On a 5x5 and larger, the last edge may be left with its two outer pieces changed over while the rest of it is right.
 * The 4x4's flip, said with the layer those pieces are in, puts them back: `layer` is 2 for the pieces next to the
 * corners, 3 for the next ones in (a 7x7 has both).
 */
export const wingParity = (layer: number): string => ALGS.flipParity.split(" ").map((move) => move.replace(/^2([RL])/, `${layer}$1`)).join(" ");

export interface NamedAlg {
  id: string;
  name: Words;
  alg: string;
  /** What it is for. "oll": makes the top one colour. "pll": moves top pieces without turning them. "f2l": puts a corner and its edge in together. */
  group: "f2l" | "oll" | "pll";
  /** For "oll": how many of the four top edges, and of the four top corners, already show the top colour before it. */
  before?: [edges: number, corners: number];
  /** For "pll": how many times over it brings everything back. */
  order?: number;
}

/** The speed-solving algorithms of the advanced lessons (the "two-look" last layer and the first pairs). */
export const ADVANCED_ALGS: readonly NamedAlg[] = [
  { id: "f2l-right", name: { vi: "Đưa cặp vào bên phải", en: "Insert a pair on the right" }, alg: "U R U' R'", group: "f2l" },
  { id: "f2l-left", name: { vi: "Đưa cặp vào bên trái", en: "Insert a pair on the left" }, alg: "U' L' U L", group: "f2l" },
  { id: "f2l-split", name: { vi: "Góc và cạnh cùng màu mặt trên", en: "Corner and edge showing the same colour on top" }, alg: "R U R'", group: "f2l" },
  { id: "f2l-join", name: { vi: "Ghép cặp rồi đưa vào", en: "Make the pair, then insert it" }, alg: "U' R U' R' U R U R'", group: "f2l" },

  { id: "oll-dot", name: { vi: "Chấm vàng", en: "The dot" }, alg: "F R U R' U' F' f R U R' U' f'", group: "oll", before: [0, 0] },
  { id: "oll-l", name: { vi: "Chữ L", en: "The L" }, alg: "f R U R' U' f'", group: "oll", before: [2, 2] },
  { id: "oll-line", name: { vi: "Đường thẳng", en: "The line" }, alg: "F R U R' U' F'", group: "oll", before: [2, 2] },
  { id: "oll-sune", name: { vi: "Con cá (Sune)", en: "Sune (the fish)" }, alg: "R U R' U R U2 R'", group: "oll", before: [4, 1] },
  { id: "oll-antisune", name: { vi: "Con cá ngược (Anti-Sune)", en: "Anti-Sune" }, alg: "R U2 R' U' R U' R'", group: "oll", before: [4, 1] },
  { id: "oll-h", name: { vi: "Chữ H", en: "The H" }, alg: "R U R' U R U' R' U R U2 R'", group: "oll", before: [4, 0] },
  { id: "oll-pi", name: { vi: "Chữ Pi", en: "The Pi" }, alg: "R U2 R2 U' R2 U' R2 U2 R", group: "oll", before: [4, 0] },
  { id: "oll-headlights", name: { vi: "Đèn pha", en: "Headlights" }, alg: "R2 D R' U2 R D' R' U2 R'", group: "oll", before: [4, 2] },
  { id: "oll-t", name: { vi: "Chữ T", en: "The T" }, alg: "r U R' U' r' F R F'", group: "oll", before: [4, 2] },
  { id: "oll-bowtie", name: { vi: "Cái nơ", en: "The bowtie" }, alg: "F' r U R' U' r' F R", group: "oll", before: [4, 2] },

  { id: "pll-t", name: { vi: "Hoán vị chữ T", en: "T permutation" }, alg: "R U R' U' R' F R2 U' R' U' R U R' F'", group: "pll", order: 2 },
  { id: "pll-y", name: { vi: "Hoán vị chữ Y", en: "Y permutation" }, alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'", group: "pll", order: 2 },
  { id: "pll-ua", name: { vi: "Ba cạnh ngược chiều kim (Ua)", en: "Three edges anticlockwise (Ua)" }, alg: "R U' R U R U R U' R' U' R2", group: "pll", order: 3 },
  { id: "pll-ub", name: { vi: "Ba cạnh thuận chiều kim (Ub)", en: "Three edges clockwise (Ub)" }, alg: "R2 U R U R' U' R' U' R' U R'", group: "pll", order: 3 },
  { id: "pll-h", name: { vi: "Hoán vị chữ H", en: "H permutation" }, alg: "M2 U M2 U2 M2 U M2", group: "pll", order: 2 },
  { id: "pll-z", name: { vi: "Hoán vị chữ Z", en: "Z permutation" }, alg: "M' U M2 U M2 U M' U2 M2 U'", group: "pll", order: 2 },
];

export const namedAlg = (id: string): NamedAlg => {
  const found = ADVANCED_ALGS.find((entry) => entry.id === id);
  if (!found) throw new Error(`no algorithm "${id}"`);
  return found;
};

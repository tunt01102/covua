export type Side = "w" | "b";
export const SIZES: number[];
export const KOMI: number;
export const EMPTY: 0;
export const BLACK: 1;
export const WHITE: 2;

export function other(side: Side): Side;
export function pointName(index: number, size: number): string;
export function pointIndex(name: string, size: number): number;
export function neighbours(size: number): number[][];
export function chainAt(cells: Int8Array, size: number, index: number): { stones: number[]; liberties: number[] };
export function placeStone(cells: Int8Array, size: number, index: number, color: number): number[] | null;
export function areaOf(cells: Int8Array, size: number, dead?: Set<number>): Int8Array;
export class FastBoard {
  constructor(size: number);
  size: number;
  count: number;
  cells: Int8Array;
  /** Point barred by ko, or -1. */
  ko: number;
  copy(other: FastBoard): this;
  load(cells: Int8Array): this;
  legal(point: number, color: number): boolean;
  play(point: number, color: number): number;
  eye(point: number, color: number): boolean;
  random(color: number, random: () => number): number;
  playout(color: number, random: () => number): void;
  owner(point: number): number;
}
export function suggestDead(cells: Int8Array, size: number, rounds?: number): Set<number>;
export function emptyBoard(size: number, komi?: number): string;

export interface GoRecord {
  action: string;
  color: Side;
  kind: "s";
  type: "place" | "pass" | "accept" | "resume" | "mark";
  from: string | null;
  to: string | null;
  captured: { square: string; kind: "s"; color: Side }[];
  check: boolean;
  text: { vi: string; en: string };
}

export interface GoOutcome {
  winner: Side | null;
  reason: "score";
  score: { b: number; w: number };
}

export class Go {
  static id: "go";
  static first: "b";
  static isAction(value: unknown): value is string;
  constructor(code?: string);
  size: number;
  komi: number;
  cells: Int8Array;
  passes: number;
  dead: Set<number>;
  accepted: { w: boolean; b: boolean };
  /** Stones each side has captured. */
  prisoners: { w: number; b: number };
  start: string;
  moves: GoRecord[];
  load(code: string): boolean;
  turn(): Side;
  phase(): "play" | "scoring";
  fen(): string;
  get(square: string): { kind: "s"; color: Side } | null;
  pieces(): { square: string; kind: "s"; color: Side }[];
  inCheck(): boolean;
  probe(index: number, color?: number): { ok: true; captured: number[]; cells: Int8Array } | { ok: false; why: "taken" | "suicide" | "ko" };
  legal(from?: string): string[];
  play(action: string, side?: Side): GoRecord | null;
  undo(): GoRecord | null;
  score(): { b: number; w: number; komi: number; owner: Int8Array };
  outcome(): GoOutcome | null;
}

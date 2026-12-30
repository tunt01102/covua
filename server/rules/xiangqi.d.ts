export type Side = "w" | "b";
export type XiangqiKind = "k" | "a" | "b" | "n" | "r" | "c" | "p";

export const START_FEN: string;
export const QUIET_LIMIT: number;
export const KING: 1;
export const ADVISOR: 2;
export const ELEPHANT: 3;
export const HORSE: 4;
export const ROOK: 5;
export const CANNON: 6;
export const PAWN: 7;
export const RAYS: number[][][];

export function other(side: Side): Side;
export function kindOf(code: number): XiangqiKind;
export function sideOf(code: number): Side;
export function squareName(index: number): string;
export function squareIndex(name: string): number;
export function pseudoMoves(cells: Int8Array, black: 0 | 1, out?: number[], capturesOnly?: boolean): number[];
export function findKing(cells: Int8Array, black: 0 | 1): number;
export function kingInDanger(cells: Int8Array, black: 0 | 1, king?: number): boolean;
export function legalMoveCodes(cells: Int8Array, black: 0 | 1): number[];

export interface XiangqiPiece {
  square: string;
  kind: XiangqiKind;
  color: Side;
}

export interface XiangqiRecord {
  action: string;
  color: Side;
  kind: XiangqiKind;
  from: string;
  to: string;
  captured: XiangqiPiece[];
  check: boolean;
  text: { vi: string; en: string };
}

export interface XiangqiOutcome {
  winner: Side | null;
  reason: "checkmate" | "stalemate" | "material" | "perpetual" | "repetition" | "quiet";
}

export class Xiangqi {
  static id: "xiangqi";
  static first: "w";
  static isAction(value: unknown): value is string;
  constructor(code?: string);
  cells: Int8Array;
  start: string;
  moves: XiangqiRecord[];
  load(code: string): boolean;
  turn(): Side;
  phase(): "play";
  fen(): string;
  get(square: string): { kind: XiangqiKind; color: Side } | null;
  pieces(): XiangqiPiece[];
  inCheck(): boolean;
  /** Legal moves as from * 90 + to. */
  legalCodes(): number[];
  legal(from?: string): string[];
  play(action: string, side?: Side): XiangqiRecord | null;
  undo(): XiangqiRecord | null;
  canWin(side: Side): boolean;
  outcome(): XiangqiOutcome | null;
}

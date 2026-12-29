/**
 * Types shared by the board games built on the kit (xiangqi, Go).
 *
 * A game is a rules class from `server/rules/` - the same file the relay
 * runs. A move is always a short text, the "action" ("h3e3", "D4", "pass"), so
 * the controller, the ledger, saved games and the network never need to know
 * which game they are carrying.
 */

import type { ClockState, DemoOptions, Difficulty, GameMode, GameStatus, RuleSet, ViolationCount } from "../../core/types";

export type { ClockState, DemoOptions, Difficulty, GameMode, GameStatus, RuleSet, ViolationCount };

/** The two seats. Red is "w" in xiangqi; Black and White are themselves in Go. */
export type Side = "w" | "b";

export interface Piece {
  square: string;
  kind: string;
  color: Side;
}

/** One action as it was played. */
export interface MoveRecord {
  action: string;
  /** Go: "stone", "pass", "mark", "accept" or "resume". Absent in xiangqi. */
  type?: string;
  color: Side;
  kind: string;
  from: string;
  to: string;
  captured: Piece[];
  check: boolean;
  /** Notation as each language writes it. */
  text: { vi: string; en: string };
}

export interface Outcome {
  /** null for a draw. */
  winner: Side | null;
  reason: string;
  /** Go: points of each side, komi included. */
  score?: { b: number; w: number };
}

/** The contract every rules class honours. */
export interface BoardGame {
  play(action: string, side?: Side): MoveRecord | null;
  undo(): MoveRecord | null;
  turn(): Side;
  /** "scoring" only in Go: both sides passed and the count is being agreed. */
  phase(): "play" | "scoring";
  outcome(): Outcome | null;
  fen(): string;
  load(code: string): boolean;
  legal(from?: string): string[];
  get(square: string): { kind: string; color: Side } | null;
  pieces(): Piece[];
  inCheck(): boolean;
  readonly moves: MoveRecord[];
  readonly start: string;
}

export interface RulesClass<G extends BoardGame = BoardGame> {
  new (code?: string): G;
  readonly id: string;
  /** The side that opens the game. */
  readonly first: Side;
  isAction(value: unknown): boolean;
}

export const otherSide = (side: Side): Side => (side === "w" ? "b" : "w");

// ------------------------------------------------------------------ engines

/** What an engine is asked: a position given as its start and what was played since. */
export interface Position {
  start: string;
  actions: string[];
}

export interface Suggestion {
  action: string;
  /** The mover's chance of winning, 0..1, as the engine sees it after the search. */
  chance: number;
  /** Centipawns (xiangqi) or points (Go) ahead for the mover. */
  lead: number;
  depth: number;
}

/** The computer opponent of one game. One search at a time; a new one drops the last. */
export interface Engine<Level = unknown> {
  bestMove(position: Position, strength: Difficulty | Level): Promise<Suggestion | null>;
  /** Judges a position at full strength, for the analysis after the game. */
  analyse(position: Position, moveTimeMs: number): Promise<Suggestion | null>;
  cancel(): void;
  dispose(): void;
}

// ----------------------------------------------------------------- snapshot

export interface Scoring {
  /** Stones taken as dead. */
  dead: string[];
  /** Points, komi included. */
  b: number;
  w: number;
  /** Owner of every point: 0 nobody, 1 Black, 2 White. */
  owner: ArrayLike<number>;
  accepted: { w: boolean; b: boolean };
}

export interface KitResult extends Outcome {}

export interface KitSnapshot {
  status: GameStatus;
  mode: GameMode;
  difficulty: Difficulty;
  playerColor: Side;
  turn: Side;
  phase: "play" | "scoring";
  /** Position code the game started from. */
  start: string;
  fen: string;
  inCheck: boolean;
  thinking: boolean;
  busy: boolean;
  result: KitResult | null;
  moves: MoveRecord[];
  /** Everything taken so far, oldest first. */
  captured: Piece[];
  scoring: Scoring | null;
  clock: ClockState;
  canUndo: boolean;
  demo: DemoOptions | null;
  paused: boolean;
  demoRound: number;
  networkReady: boolean;
  rules: RuleSet;
  violations: ViolationCount;
}

/** Everything the renderer needs to perform one action. */
export interface KitMoveEvent {
  record: MoveRecord;
  ply: number;
  isGameOver: boolean;
}

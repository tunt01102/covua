/**
 * Shared, render-agnostic game types.
 * The chess core never imports anything from `src/scene` — the scene subscribes to it.
 */

export type Faction = "w" | "b";

export type PieceKind = "p" | "n" | "b" | "r" | "q" | "k";

export type SquareId = string;

/** Computer strength, weakest to strongest. See ai/levels.ts. */
export type Difficulty = "beginner" | "easy" | "medium" | "hard" | "expert";

export type GameMode = "ai" | "hotseat" | "attract" | "demo" | "online";

/** Computer-vs-computer showcase settings (used for recording demos). */
export interface DemoOptions {
  /** Engine strength for the ivory army. */
  white: Difficulty;
  /** Engine strength for the obsidian army. */
  black: Difficulty;
  /** Pacing multiplier for the pause between moves (1 = normal, 2 = twice as fast). */
  speed: number;
  /** Start a fresh game a few seconds after the last one ends. */
  autoRematch: boolean;
}

export type GameStatus = "idle" | "playing" | "over";

export type EndReason =
  | "checkmate"
  | "stalemate"
  | "resignation"
  | "timeout"
  | "threefold"
  | "insufficient"
  | "fiftymove"
  | "draw"
  /** Tournament play: a second illegal move loses the game (FIDE 7.5.5). */
  | "illegal"
  /** Tournament play: the game was never played or was walked away from. */
  | "forfeit"
  /** Xiangqi: neither side has a piece left that can cross the river. */
  | "material"
  /** Xiangqi: checking without end loses. */
  | "perpetual"
  | "repetition"
  | "quiet"
  /** Go: both sides agreed on the count. */
  | "score";

/** The six competitions, lowest first. See core/tournament.ts. */
export type TierId = "class" | "school" | "city" | "national" | "asia" | "world";

/** Which rule book a game is played under. */
export type RuleSet = "casual" | "tournament";

/** Rule breaches recorded against the human player in a tournament game. */
export interface ViolationCount {
  /** Illegal moves attempted. The second one loses the game. */
  illegal: number;
  /** Times the player tried to let go of a touched piece. */
  touch: number;
}

export interface GameResult {
  /** Winner, or null for a draw. */
  winner: Faction | null;
  reason: EndReason;
  /** Go: points of each side, komi included. */
  score?: { b: number; w: number };
}

export interface ClockState {
  enabled: boolean;
  initialMs: number;
  /** Added to the mover's clock after each move (Fischer increment). */
  incrementMs?: number;
  whiteMs: number;
  blackMs: number;
}

export interface CapturedPiece {
  kind: PieceKind;
  /** Colour of the piece that was captured. */
  color: Faction;
}

export interface HistoryRow {
  number: number;
  white: string | null;
  black: string | null;
}

/** One played ply in standard algebraic notation, plus what it touched. */
export interface LedgerMove {
  /** 0-based half-move index. */
  ply: number;
  /** 1-based full-move number. */
  number: number;
  color: Faction;
  kind: PieceKind;
  san: string;
  from: SquareId;
  to: SquareId;
  capture: boolean;
  castle: boolean;
  promotion: PieceKind | null;
  check: boolean;
  mate: boolean;
  /** Notation in each language, where `san` alone would not do. */
  text?: { vi: string; en: string };
  /** How many pieces the move took, where that can be more than one. */
  taken?: number;
}

export interface GameSnapshot {
  status: GameStatus;
  mode: GameMode;
  difficulty: Difficulty;
  /** Human player's colour in AI mode. */
  playerColor: Faction;
  turn: Faction;
  fen: string;
  pgn: string;
  inCheck: boolean;
  thinking: boolean;
  busy: boolean;
  result: GameResult | null;
  history: HistoryRow[];
  sanList: string[];
  /** Full move ledger in standard notation, oldest first. */
  moves: LedgerMove[];
  captured: CapturedPiece[];
  /** Positive = white is ahead by that many pawns. */
  materialDiff: number;
  lastMove: { from: SquareId; to: SquareId } | null;
  clock: ClockState;
  canUndo: boolean;
  /** Showcase settings when `mode === "demo"`. */
  demo: DemoOptions | null;
  /** Showcase playback is halted between moves. */
  paused: boolean;
  /** 1-based showcase game counter (auto-rematch increments it). */
  demoRound: number;
  /** Online only: both seats are filled and the relay is accepting moves. */
  networkReady: boolean;
  /** Rule book in force. "tournament" = clock, touch-move, no take-backs. */
  rules: RuleSet;
  /** Breaches by the human player so far (tournament rules only). */
  violations: ViolationCount;
  /** The starting setup chosen in the menu, for games that offer several (Go board sizes). */
  setup?: string;
  /** "scoring" = play has stopped and the sides are agreeing on the count (Go). */
  phase?: "play" | "scoring";
}

/** Everything the renderer needs to animate one played move. */
export interface MoveEvent {
  color: Faction;
  kind: PieceKind;
  from: SquareId;
  to: SquareId;
  san: string;
  /** Set when a piece leaves the board (normal capture or en passant). */
  capture: { square: SquareId; kind: PieceKind; color: Faction } | null;
  /** Set for castling — the rook's own trip. */
  rook: { from: SquareId; to: SquareId } | null;
  promotion: PieceKind | null;
  isCheck: boolean;
  isGameOver: boolean;
}

export type Animator = (event: MoveEvent) => Promise<void>;

export const PIECE_VALUE: Record<PieceKind, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export const PIECE_LABEL: Record<PieceKind, string> = {
  p: "Pawn",
  n: "Knight",
  b: "Bishop",
  r: "Rook",
  q: "Queen",
  k: "King",
};

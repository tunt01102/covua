/**
 * The five strengths of the computer opponent, weakest to strongest.
 *
 * The two top levels run Stockfish (GPL-3, shipped as a separate engine file
 * under public/engine and spoken to over UCI); the three lower ones run the
 * game's own small search, which is easier to make deliberately fallible.
 * If Stockfish cannot be started, the top levels fall back to the built-in
 * search at its deepest setting rather than failing the game.
 */
import type { Difficulty } from "../core/types";

export const DIFFICULTIES: readonly Difficulty[] = ["beginner", "easy", "medium", "hard", "expert"];

export interface BuiltinLevel {
  engine: "builtin";
  /** Plies searched. 0 = no search at all: a mostly random legal move. */
  depth: number;
  /** Thinking time ceiling, ms. */
  budgetMs: number;
  /** Search captures to quiet positions before evaluating. */
  quiescence: boolean;
  /** Chance of playing a random legal move instead of the best one found. */
  blunder: number;
}

export interface StockfishLevel {
  engine: "stockfish";
  /** UCI "Skill Level", 0..20. */
  skill: number;
  /** Thinking time, ms. */
  moveTimeMs: number;
  /** What to play with if Stockfish is unavailable. */
  fallback: BuiltinLevel;
}

export type Level = BuiltinLevel | StockfishLevel;

const DEEPEST: BuiltinLevel = { engine: "builtin", depth: 5, budgetMs: 3200, quiescence: true, blunder: 0 };

export const LEVELS: Record<Difficulty, Level> = {
  // Plays almost at random, but will take a free piece or an obvious mate.
  beginner: { engine: "builtin", depth: 0, budgetMs: 50, quiescence: false, blunder: 1 },
  // Sees one reply ahead and still slips now and then.
  easy: { engine: "builtin", depth: 2, budgetMs: 400, quiescence: false, blunder: 0.12 },
  // A steady club player: three plies and no gifts.
  medium: { engine: "builtin", depth: 3, budgetMs: 900, quiescence: true, blunder: 0 },
  // Stockfish held back to strong-amateur strength.
  hard: { engine: "stockfish", skill: 8, moveTimeMs: 500, fallback: { ...DEEPEST, depth: 4, budgetMs: 1800 } },
  // Stockfish at full strength.
  expert: { engine: "stockfish", skill: 20, moveTimeMs: 1500, fallback: DEEPEST },
};

/** The built-in settings a level runs on when only the built-in search is available. */
export function builtinFor(difficulty: Difficulty): BuiltinLevel {
  const level = LEVELS[difficulty] ?? LEVELS.medium;
  return level.engine === "builtin" ? level : level.fallback;
}

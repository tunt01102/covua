/**
 * The five strengths of the xiangqi computer. The two top levels run
 * Fairy-Stockfish (GPL-3, a separate engine file under engine/, spoken to over
 * UCI); the lower three run the game's own search (search.ts).
 */
import type { Difficulty } from "../../kit/core/types";
import type { SearchLevel } from "./search";

export type BuiltinLevel = SearchLevel & { engine: "builtin" };

export interface FairyLevel {
  engine: "fairy";
  /** "Skill Level", -20..20. */
  skill: number;
  moveTimeMs: number;
  fallback: BuiltinLevel;
}

export type XiangqiLevel = BuiltinLevel | FairyLevel;

const builtin = (depth: number, budgetMs: number, quiescence: boolean, blunder: number): BuiltinLevel => ({ engine: "builtin", depth, budgetMs, quiescence, blunder });
const DEEPEST = builtin(12, 2600, true, 0);

export const XIANGQI_LEVELS: Record<Difficulty, XiangqiLevel> = {
  // Plays almost at random, but takes what is left hanging.
  beginner: builtin(0, 50, false, 1),
  // Sees one reply ahead and still slips now and then.
  easy: builtin(2, 400, false, 0.12),
  // A steady club player.
  medium: builtin(4, 900, true, 0),
  // Fairy-Stockfish held back.
  hard: { engine: "fairy", skill: 4, moveTimeMs: 500, fallback: builtin(8, 1500, true, 0) },
  // Fairy-Stockfish at full strength.
  expert: { engine: "fairy", skill: 20, moveTimeMs: 1500, fallback: DEEPEST },
};

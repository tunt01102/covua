/** The strength of each grade of tournament opponent (core/tournament.ts). */
import { LEVELS, type Level } from "../ai/levels";
import type { GradeId } from "../core/tournament";

const DEEPEST = { engine: "builtin", depth: 5, budgetMs: 3200, quiescence: true, blunder: 0 } as const;

export const GRADE_LEVELS: Record<GradeId, Level> = {
  beginner: LEVELS.beginner,
  easy: LEVELS.easy,
  medium: LEVELS.medium,
  hard: LEVELS.hard,
  strong: { engine: "stockfish", skill: 14, moveTimeMs: 800, fallback: { ...DEEPEST, depth: 4, budgetMs: 2400 } },
  expert: LEVELS.expert,
  elite: { engine: "stockfish", skill: 20, moveTimeMs: 3000, fallback: { ...DEEPEST } },
};

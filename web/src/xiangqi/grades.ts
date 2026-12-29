/** The strength of each grade of tournament opponent (core/tournament.ts). */
import type { GradeId } from "../core/tournament";
import { XIANGQI_LEVELS, type BuiltinLevel, type XiangqiLevel } from "./ai/levels";

const spare = (depth: number, budgetMs: number): BuiltinLevel => ({ engine: "builtin", depth, budgetMs, quiescence: true, blunder: 0 });

export const GRADE_LEVELS: Record<GradeId, XiangqiLevel> = {
  beginner: XIANGQI_LEVELS.beginner,
  easy: XIANGQI_LEVELS.easy,
  medium: XIANGQI_LEVELS.medium,
  hard: XIANGQI_LEVELS.hard,
  strong: { engine: "fairy", skill: 12, moveTimeMs: 800, fallback: spare(10, 2000) },
  expert: XIANGQI_LEVELS.expert,
  elite: { engine: "fairy", skill: 20, moveTimeMs: 3000, fallback: spare(14, 3200) },
};

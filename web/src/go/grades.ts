/** The strength of each grade of tournament opponent (core/tournament.ts). */
import type { GradeId } from "../core/tournament";
import { GO_LEVELS, net, type GoLevel } from "./ai/levels";

export const GRADE_LEVELS: Record<GradeId, GoLevel> = {
  beginner: GO_LEVELS.beginner,
  easy: GO_LEVELS.easy,
  medium: GO_LEVELS.medium,
  hard: GO_LEVELS.hard,
  strong: net(120, 2200, 0.1),
  expert: GO_LEVELS.expert,
  elite: net(900, 6000, 0),
};

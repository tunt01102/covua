/**
 * The shared record book reads tournament grades from every game
 * (core/tournament.ts). The cube has no opponents and no tournaments: its
 * contests are the examinations, so every grade here is empty.
 */
import type { GradeId } from "../core/tournament";

export const GRADE_LEVELS: Record<GradeId, Record<string, never>> = { beginner: {}, easy: {}, medium: {}, hard: {}, strong: {}, expert: {}, elite: {} };

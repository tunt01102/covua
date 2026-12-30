/**
 * The five strengths of the Go computer. The three upper levels follow a small
 * KataGo network; the two lower ones play games out at random and count.
 */
import type { Difficulty } from "../../kit/core/types";
import type { GoLevel, NetLevel, PlayoutLevel } from "./search";

export type { GoLevel } from "./search";

const playout = (playouts: number, budgetMs: number, blunder: number): PlayoutLevel => ({ engine: "playout", playouts, budgetMs, blunder });
export const net = (visits: number, budgetMs: number, temperature: number): NetLevel => ({ engine: "net", visits, budgetMs, temperature, fallback: playout(20000, Math.max(budgetMs, 1200), 0) });

export const GO_LEVELS: Record<Difficulty, GoLevel> = {
  // Knows how to capture and little else.
  beginner: playout(60, 300, 0.35),
  // Plays every game out a few hundred times in its head.
  easy: playout(900, 900, 0.05),
  // The network's first impression, chosen freely among its good moves.
  medium: net(1, 800, 1),
  // It checks its first impression by reading ahead.
  hard: net(24, 1600, 0.25),
  expert: net(400, 3000, 0),
};

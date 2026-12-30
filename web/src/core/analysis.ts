/**
 * Post-game analysis: marks every move of a game as brilliant, best, good, an
 * inaccuracy, a mistake or a blunder.
 *
 * Pure: the engine is passed in as a function, so the grading itself is tested
 * without one. The method is the common one:
 *
 *  1. Every position of the game is given an engine score.
 *  2. Scores are turned into winning chances (0-100 %), because losing a pawn
 *     matters a lot in a level position and not at all when a queen up.
 *  3. A move is graded by how many points of winning chance it gave away
 *     compared with the engine's own choice.
 *
 * "Brilliant" is deliberately narrow: the engine's best move, AND it leaves a
 * piece where it can be taken for less, AND the game was not already won.
 */

import { Chess, type Move, type Square } from "chess.js";
import type { MoveLabel, MoveNote } from "./tournament";
import type { Faction } from "./types";

/** Engine verdict on one position. */
export interface Evaluation {
  /** Centipawns from the point of view of the side to move; mate is a very large number. */
  score: number;
  /** The engine's move in coordinate form ("e2e4", "e7e8q"), or null if it gave none. */
  best: string | null;
}

export type Evaluator = (fen: string) => Promise<Evaluation | null>;

export const MATE_SCORE = 100_000;

/** Winning chances, 0-100, for a centipawn score (the curve Lichess publishes). */
export function winChance(cp: number): number {
  const capped = Math.max(-2000, Math.min(2000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * capped)) - 1);
}

/** Accuracy of one move, 0-100, from the winning chances it gave away. */
export function moveAccuracy(loss: number): number {
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * Math.max(0, loss)) - 3.1669));
}

export interface GradeInput {
  /** Winning chances given away, percentage points (0 = as good as the engine's move). */
  loss: number;
  /** The move played is the engine's first choice. */
  isBest: boolean;
  /** The move leaves a piece to be taken for less than it is worth. */
  sacrifice: boolean;
  /** The mover's winning chances before and after the move. */
  before: number;
  after: number;
}

export const THRESHOLDS = { good: 5, inaccuracy: 10, mistake: 20 } as const;

export function grade(input: GradeInput): MoveLabel {
  const sound = input.isBest || input.loss <= 1;
  if (sound && input.sacrifice && input.before < 90 && input.after >= 45) return "brilliant";
  if (sound) return "best";
  if (input.loss < THRESHOLDS.good) return "good";
  if (input.loss < THRESHOLDS.inaccuracy) return "inaccuracy";
  if (input.loss < THRESHOLDS.mistake) return "mistake";
  return "blunder";
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/**
 * True when the move just played (on `after`) offers material: the piece that
 * moved is worth at least a minor piece, it won less than its own value, and
 * the opponent can take it with something cheaper or it is not defended.
 */
export function isSacrifice(after: Chess, move: Move): boolean {
  const piece = move.promotion ?? move.piece;
  const worth = VALUE[piece];
  if (worth < 3 || piece === "k") return false;
  const gained = move.captured ? VALUE[move.captured] : 0;
  if (gained >= worth) return false;
  const enemy = after.turn();
  const attackers = after.attackers(move.to as Square, enemy);
  if (attackers.length === 0) return false;
  const cheapest = Math.min(...attackers.map((square) => VALUE[after.get(square)?.type ?? "k"]));
  const defended = after.attackers(move.to as Square, move.color).length > 0;
  // Taken by something cheaper it is a real offer; taken by an equal piece only if undefended.
  if (cheapest < worth) return worth - gained - (defended ? cheapest : 0) >= 2;
  return !defended && worth - gained >= 2;
}

/** Score of a finished position for the side to move, or null if the game goes on. */
function terminalScore(chess: Chess): number | null {
  if (chess.isCheckmate()) return -MATE_SCORE;
  if (chess.isGameOver()) return 0;
  return null;
}

function toSan(fen: string, uci: string | null): string | null {
  if (!uci || uci.length < 4) return null;
  try {
    const chess = new Chess(fen);
    const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return move.san;
  } catch {
    return null;
  }
}

/**
 * Grades a whole game. Returns one note per move, or null if the moves do not
 * replay or the engine could not score a position. `onProgress` gets 0..1.
 */
export async function analyseGame(
  sans: readonly string[],
  evaluate: Evaluator,
  onProgress?: (done: number) => void,
  cancelled?: () => boolean,
): Promise<MoveNote[] | null> {
  const chess = new Chess();
  const fens: string[] = [chess.fen()];
  const moves: Move[] = [];
  const sacrifices: boolean[] = [];
  try {
    for (const san of sans) {
      const move = chess.move(san);
      moves.push(move);
      sacrifices.push(isSacrifice(chess, move));
      fens.push(chess.fen());
    }
  } catch {
    return null;
  }

  // Score of each position for the side to move there, and the engine's choice.
  const evaluations: Evaluation[] = [];
  for (let index = 0; index < fens.length; index += 1) {
    if (cancelled?.()) return null;
    const terminal = terminalScore(new Chess(fens[index]));
    if (terminal !== null) evaluations.push({ score: terminal, best: null });
    else {
      const result = await evaluate(fens[index]);
      if (!result) return null;
      evaluations.push(result);
    }
    onProgress?.((index + 1) / fens.length);
  }

  return moves.map((move, index) => {
    const before = evaluations[index];
    const after = evaluations[index + 1];
    // The position after the move is scored for the opponent: flip it.
    const beforeChance = winChance(before.score);
    const afterChance = winChance(-after.score);
    const played = `${move.from}${move.to}${move.promotion ?? ""}`;
    const isBest = before.best !== null && before.best === played;
    // The engine searched its own move; ours cannot honestly score higher than it.
    const loss = isBest ? 0 : Math.max(0, beforeChance - afterChance);
    const label = grade({ loss, isBest, sacrifice: sacrifices[index], before: beforeChance, after: afterChance });
    const whiteCp = (move.color as Faction) === "w" ? -after.score : after.score;
    return {
      label,
      loss: Math.round(loss * 10) / 10,
      cp: Math.max(-MATE_SCORE, Math.min(MATE_SCORE, Math.round(whiteCp))),
      better: isBest || label === "best" || label === "brilliant" ? null : toSan(fens[index], before.best),
    };
  });
}

export interface SideReport {
  accuracy: number;
  counts: Record<MoveLabel, number>;
  moves: number;
}

export const LABELS: readonly MoveLabel[] = ["brilliant", "best", "good", "inaccuracy", "mistake", "blunder"];

/** Tallies one side's moves: how many of each kind and the average accuracy. */
export function sideReport(notes: readonly MoveNote[], side: Faction): SideReport {
  const counts: Record<MoveLabel, number> = { brilliant: 0, best: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
  let total = 0;
  let moves = 0;
  notes.forEach((note, index) => {
    const by = note.by === undefined ? (index % 2 === 0 ? "w" : "b") : note.by;
    if (by !== side) return;
    counts[note.label] += 1;
    total += moveAccuracy(note.loss);
    moves += 1;
  });
  return { accuracy: moves > 0 ? Math.round((total / moves) * 10) / 10 : 0, counts, moves };
}

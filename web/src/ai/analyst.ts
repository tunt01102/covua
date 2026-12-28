/**
 * The engine behind the post-game analysis. It owns its own Stockfish worker,
 * separate from the one playing the game, and always runs at full strength.
 * If Stockfish cannot start, the game's built-in search stands in: weaker, so
 * the verdicts are rougher, but the feature still works offline on any machine.
 */
import { analyseGame, type Evaluation } from "../core/analysis";
import type { MoveNote } from "../core/tournament";
import { AiClient } from "./aiClient";
import { StockfishClient } from "./stockfishClient";

/** Thinking time per position. A 40-move game is 81 positions. */
const MOVE_TIME_MS = 140;
const BUILTIN = { engine: "builtin", depth: 3, budgetMs: 500, quiescence: true, blunder: 0 } as const;

export class Analyst {
  private stockfish = new StockfishClient();
  private builtin: AiClient | null = null;
  private run = 0;

  /** Which engine answered the last position: shown so a rough analysis is not mistaken for a deep one. */
  engine: "stockfish" | "builtin" = "stockfish";

  private async evaluate(fen: string): Promise<Evaluation | null> {
    if (this.stockfish.available) {
      const result = await this.stockfish.analyse(fen, MOVE_TIME_MS);
      if (result) {
        this.engine = "stockfish";
        return result;
      }
      if (this.stockfish.available) return null;
    }
    this.builtin ??= new AiClient();
    const move = await this.builtin.bestMove(fen, BUILTIN);
    if (!move) return null;
    this.engine = "builtin";
    return { score: move.score, best: `${move.from}${move.to}${move.promotion ?? ""}` };
  }

  /** Grades a game. Starting another analysis, or cancel(), abandons this one (it resolves null). */
  analyse(sans: readonly string[], onProgress?: (done: number) => void): Promise<MoveNote[] | null> {
    const run = ++this.run;
    return analyseGame(sans, (fen) => this.evaluate(fen), (done) => run === this.run && onProgress?.(done), () => run !== this.run);
  }

  cancel(): void {
    this.run += 1;
    this.stockfish.cancel();
    this.builtin?.cancel();
  }

  dispose(): void {
    this.cancel();
    this.stockfish.dispose();
    this.builtin?.dispose();
    this.builtin = null;
  }
}

/**
 * Browser-side handle for the Stockfish engine (the two top difficulty levels).
 *
 * The engine is a self-contained worker script + wasm under `engine/` in the
 * site root; it speaks plain UCI over postMessage. One search at a time.
 */
import type { PieceKind, SquareId } from "../core/types";
import type { EngineMove } from "./aiClient";
import type { StockfishLevel } from "./levels";

const ENGINE_FILE = "engine/stockfish-19-lite-single.js";
const START_TIMEOUT_MS = 10_000;
/** Never used by analyse(): the type asks for one. */
const ANALYSIS_FALLBACK = { engine: "builtin", depth: 3, budgetMs: 600, quiescence: true, blunder: 0 } as const;

function engineUrl(): string {
  const base = import.meta.env?.BASE_URL ?? "/";
  return (base.endsWith("/") ? base : base + "/") + ENGINE_FILE;
}

/** Parses a UCI `bestmove` line ("bestmove e7e8q ponder ...") into a move. */
export function parseBestMove(line: string): { from: SquareId; to: SquareId; promotion: PieceKind | null } | null {
  const match = /^bestmove\s+([a-h][1-8])([a-h][1-8])([qrbn])?/.exec(line);
  if (!match) return null;
  return { from: match[1] as SquareId, to: match[2] as SquareId, promotion: (match[3] as PieceKind) ?? null };
}

/** Reads depth and score (centipawns, mate as a large number) from an `info` line. */
export function parseInfo(line: string): { depth: number; score: number } | null {
  if (!line.startsWith("info ")) return null;
  const depth = /\bdepth (\d+)/.exec(line);
  const cp = /\bscore cp (-?\d+)/.exec(line);
  const mate = /\bscore mate (-?\d+)/.exec(line);
  if (!depth || (!cp && !mate)) return null;
  const score = cp ? Number(cp[1]) : Math.sign(Number(mate![1])) * (100000 - Math.abs(Number(mate![1])));
  return { depth: Number(depth[1]), score };
}

export class StockfishClient {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private listener: ((line: string) => void) | null = null;
  private searchId = 0;
  /** Set once the engine has failed to start, so we stop retrying every move. */
  private broken = false;

  get available(): boolean {
    return !this.broken;
  }

  private start(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = new Promise<void>((resolve, reject) => {
      let worker: Worker;
      try {
        worker = new Worker(engineUrl());
      } catch (error) {
        reject(error);
        return;
      }
      this.worker = worker;
      const timer = setTimeout(() => reject(new Error("stockfish did not start")), START_TIMEOUT_MS);
      worker.onerror = (event) => {
        clearTimeout(timer);
        reject(new Error(event.message || "stockfish worker error"));
      };
      worker.onmessage = (event: MessageEvent<unknown>) => {
        const line = typeof event.data === "string" ? event.data : "";
        if (line === "readyok") {
          clearTimeout(timer);
          resolve();
        } else if (line === "uciok") {
          worker.postMessage("isready");
        }
        this.listener?.(line);
      };
      worker.postMessage("uci");
    }).catch((error) => {
      console.warn("[ai] stockfish unavailable, using the built-in engine", error);
      this.broken = true;
      this.worker?.terminate();
      this.worker = null;
      throw error;
    });
    return this.ready;
  }

  /** Resolves with the engine's move, or null if cancelled or unavailable. */
  async bestMove(fen: string, level: StockfishLevel): Promise<EngineMove | null> {
    const id = ++this.searchId;
    try {
      await this.start();
    } catch {
      return null;
    }
    const worker = this.worker;
    if (!worker || id !== this.searchId) return null;

    // A cancelled search still prints its `bestmove` when it is told to stop.
    // Wait for the engine to acknowledge everything sent so far, so that stale
    // line can never be taken for the answer to THIS position.
    await this.settle(worker);
    if (id !== this.searchId) return null;

    return new Promise<EngineMove | null>((resolve) => {
      let depth = 0;
      let score = 0;
      // A search that never answers must not hang the turn.
      const timer = setTimeout(() => finish(null), level.moveTimeMs + 8000);
      const finish = (move: EngineMove | null) => {
        clearTimeout(timer);
        if (this.listener === onLine) this.listener = null;
        resolve(id === this.searchId ? move : null);
      };
      const onLine = (line: string) => {
        const info = parseInfo(line);
        if (info) {
          depth = info.depth;
          score = info.score;
          return;
        }
        const best = parseBestMove(line);
        if (best) finish({ ...best, score, depth });
        else if (line.startsWith("bestmove")) finish(null);
      };
      this.listener = onLine;
      worker.postMessage(`setoption name Skill Level value ${level.skill}`);
      worker.postMessage(`position fen ${fen}`);
      worker.postMessage(`go movetime ${level.moveTimeMs}`);
    });
  }

  /**
   * Scores a position at full strength for the post-game analysis: centipawns
   * for the side to move and the engine's own move in coordinate form.
   */
  async analyse(fen: string, moveTimeMs: number): Promise<{ score: number; best: string | null } | null> {
    const move = await this.bestMove(fen, { engine: "stockfish", skill: 20, moveTimeMs, fallback: ANALYSIS_FALLBACK });
    if (!move) return null;
    return { score: move.score, best: `${move.from}${move.to}${move.promotion ?? ""}` };
  }

  /** Resolves once the engine has drained every earlier command (UCI isready/readyok). */
  private settle(worker: Worker): Promise<void> {
    return new Promise<void>((resolve) => {
      const timer = setTimeout(done, 3000);
      const onLine = (line: string) => {
        if (line === "readyok") done();
      };
      const self = this;
      function done(): void {
        clearTimeout(timer);
        if (self.listener === onLine) self.listener = null;
        resolve();
      }
      this.listener = onLine;
      worker.postMessage("isready");
    });
  }

  cancel(): void {
    this.searchId += 1;
    this.listener = null;
    this.worker?.postMessage("stop");
  }

  dispose(): void {
    this.cancel();
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }
}

/**
 * Fairy-Stockfish, the engine behind the two top levels and the game analysis.
 *
 * It is a separate GPL-3 program under `engine/`, started in its own worker
 * threads and spoken to over UCI. It needs SharedArrayBuffer, so the page must
 * be cross-origin isolated; where it is not, `available` turns false and the
 * game's own search plays instead.
 */
import type { Position, Suggestion } from "../../kit/core/types";

interface FairyModule {
  addMessageListener(listener: (line: string) => void): void;
  removeMessageListener(listener: (line: string) => void): void;
  postMessage(command: string): void;
  terminate(): void;
}

type FairyFactory = (options: { locateFile: (file: string) => string }) => Promise<FairyModule>;

const START_TIMEOUT_MS = 12_000;
const MATE_CP = 30_000;

/** Winning chance for a centipawn score. A clean extra chariot is close to won. */
export const chanceOf = (cp: number): number => 1 / (1 + Math.exp(-cp / 260));

export function parseBest(line: string): string | null {
  return /^bestmove\s+([a-i](?:10|[1-9])[a-i](?:10|[1-9]))/.exec(line)?.[1] ?? null;
}

export function parseScore(line: string): { depth: number; score: number } | null {
  if (!line.startsWith("info ") || / (?:lower|upper)bound/.test(line)) return null;
  const depth = /\bdepth (\d+)/.exec(line);
  const cp = /\bscore cp (-?\d+)/.exec(line);
  const mate = /\bscore mate (-?\d+)/.exec(line);
  if (!depth || (!cp && !mate)) return null;
  const moves = mate ? Number(mate[1]) : 0;
  // "mate 0" and "mate -3" are both lost for the side to move.
  return { depth: Number(depth[1]), score: cp ? Number(cp[1]) : (moves > 0 ? 1 : -1) * (MATE_CP - Math.abs(moves)) };
}

function siteFile(path: string): string {
  return new URL(path, document.baseURI).href;
}

function loadFactory(): Promise<FairyFactory> {
  const scope = window as unknown as { Stockfish?: FairyFactory };
  if (scope.Stockfish) return Promise.resolve(scope.Stockfish);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = siteFile("engine/stockfish.js");
    script.onload = () => (scope.Stockfish ? resolve(scope.Stockfish) : reject(new Error("engine script had no factory")));
    script.onerror = () => reject(new Error("engine script did not load"));
    document.head.append(script);
  });
}

export class FairyClient {
  private engine: Promise<FairyModule> | null = null;
  private running: FairyModule | null = null;
  private searchId = 0;
  private broken = false;

  get available(): boolean {
    return !this.broken;
  }

  private start(): Promise<FairyModule> {
    this.engine ??= this.boot().catch((error) => {
      console.warn("[ai] Fairy-Stockfish unavailable, using the built-in engine", error);
      this.broken = true;
      throw error;
    });
    return this.engine;
  }

  private async boot(): Promise<FairyModule> {
    if (typeof SharedArrayBuffer === "undefined" || !globalThis.crossOriginIsolated) throw new Error("the page is not cross-origin isolated");
    const limit = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("engine did not start")), START_TIMEOUT_MS));
    const engine = await Promise.race([loadFactory().then((make) => make({ locateFile: (file) => siteFile(`engine/${file}`) })), limit]);
    this.running = engine;
    const say = (command: string, reply: string): Promise<void> => this.expect(engine, reply, () => engine.postMessage(command));
    await Promise.race([
      say("uci", "uciok").then(() => {
        engine.postMessage("setoption name UCI_Variant value xiangqi");
        engine.postMessage("setoption name Use NNUE value false");
        engine.postMessage(`setoption name Threads value ${Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2)))}`);
        engine.postMessage("setoption name Hash value 64");
        return say("isready", "readyok");
      }),
      limit,
    ]);
    return engine;
  }

  private expect(engine: FairyModule, reply: string, send: () => void): Promise<void> {
    return new Promise((resolve) => {
      const listener = (line: string): void => {
        if (!line.startsWith(reply)) return;
        engine.removeMessageListener(listener);
        resolve();
      };
      engine.addMessageListener(listener);
      send();
    });
  }

  async bestMove(position: Position, skill: number, moveTimeMs: number): Promise<Suggestion | null> {
    const id = ++this.searchId;
    let engine: FairyModule;
    try {
      engine = await this.start();
    } catch {
      return null;
    }
    // Let an earlier, stopped search print its answer before asking anew.
    await Promise.race([this.expect(engine, "readyok", () => engine.postMessage("isready")), new Promise((resolve) => setTimeout(resolve, 3000))]);
    if (id !== this.searchId) return null;
    return new Promise((resolve) => {
      let depth = 0;
      let score = 0;
      const finish = (action: string | null): void => {
        clearTimeout(timer);
        engine.removeMessageListener(listener);
        resolve(action && id === this.searchId ? { action, chance: chanceOf(score), lead: score, depth } : null);
      };
      const timer = setTimeout(() => finish(null), moveTimeMs + 8000);
      const listener = (line: string): void => {
        const info = parseScore(line);
        if (info) ({ depth, score } = info);
        else if (line.startsWith("bestmove")) finish(parseBest(line));
      };
      engine.addMessageListener(listener);
      engine.postMessage(`setoption name Skill Level value ${skill}`);
      engine.postMessage(`position fen ${position.start}${position.actions.length ? ` moves ${position.actions.join(" ")}` : ""}`);
      engine.postMessage(`go movetime ${moveTimeMs}`);
    });
  }

  cancel(): void {
    this.searchId += 1;
    this.running?.postMessage("stop");
  }

  dispose(): void {
    this.cancel();
    this.running?.terminate();
    this.running = null;
    this.engine = null;
  }
}

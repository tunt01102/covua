import { WorkerClient } from "../../kit/ai/workerClient";
import type { Difficulty, Engine, Position, Suggestion } from "../../kit/core/types";
import { FairyClient } from "./fairy";
import { XIANGQI_LEVELS, type BuiltinLevel, type XiangqiLevel } from "./levels";

/** The xiangqi computer: Fairy-Stockfish for the strong levels, the game's own search for the rest. */
export class XiangqiEngine implements Engine<XiangqiLevel> {
  private fairy = new FairyClient();
  private own = new WorkerClient<BuiltinLevel>(() => new Worker(new URL("./search.worker.ts", import.meta.url), { type: "module" }));
  private epoch = 0;

  async bestMove(position: Position, strength: Difficulty | XiangqiLevel): Promise<Suggestion | null> {
    this.cancel();
    const epoch = this.epoch;
    const level = typeof strength === "string" ? XIANGQI_LEVELS[strength] : strength;
    if (level.engine === "builtin") return this.own.ask("move", position, level);
    if (this.fairy.available) {
      const found = await this.fairy.bestMove(position, level.skill, level.moveTimeMs);
      if (epoch !== this.epoch) return null;
      if (found) return found;
    }
    return this.own.ask("move", position, level.fallback);
  }

  async analyse(position: Position, moveTimeMs: number): Promise<Suggestion | null> {
    const depth = { engine: "builtin", depth: 8, budgetMs: moveTimeMs * 2, quiescence: true, blunder: 0 } as const;
    return this.bestMove(position, { engine: "fairy", skill: 20, moveTimeMs, fallback: depth });
  }

  /** Which engine answered is worth knowing in the diagnostics. */
  get strongEngineReady(): boolean {
    return this.fairy.available;
  }

  cancel(): void {
    this.epoch += 1;
    this.fairy.cancel();
    this.own.cancel();
  }

  dispose(): void {
    this.cancel();
    this.fairy.dispose();
    this.own.dispose();
  }
}

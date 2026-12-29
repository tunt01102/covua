import { WorkerClient } from "../../kit/ai/workerClient";
import type { Difficulty, Engine, Position, Suggestion } from "../../kit/core/types";
import { GO_LEVELS, net, type GoLevel } from "./levels";

/** The Go computer. Everything happens in one worker. */
export class GoEngine implements Engine<GoLevel> {
  private client = new WorkerClient<GoLevel>(() => {
    const worker = new Worker(new URL("./net.worker.ts", import.meta.url), { type: "module" });
    worker.postMessage({ base: document.baseURI });
    return worker;
  });

  bestMove(position: Position, strength: Difficulty | GoLevel): Promise<Suggestion | null> {
    return this.client.ask("move", position, typeof strength === "string" ? GO_LEVELS[strength] : strength);
  }

  analyse(position: Position, moveTimeMs: number): Promise<Suggestion | null> {
    return this.client.ask("analyse", position, net(48, moveTimeMs, 0));
  }

  cancel(): void {
    this.client.cancel();
  }

  dispose(): void {
    this.client.dispose();
  }
}

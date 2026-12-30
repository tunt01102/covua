import type { Position, Suggestion } from "../core/types";

export interface Ask<Level> {
  id: number;
  kind: "move" | "analyse";
  position: Position;
  level: Level;
}

export interface Answer {
  id: number;
  suggestion: Suggestion | null;
  /** Set when the engine behind the worker failed, so the caller can fall back. */
  error?: string;
}

/**
 * Main-thread handle for a search worker. One question at a time: a new one
 * (or `cancel()`) drops the last, whose promise resolves with null.
 */
export class WorkerClient<Level> {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending: { id: number; resolve: (answer: Suggestion | null) => void } | null = null;

  constructor(private make: () => Worker) {}

  private ensure(): Worker {
    if (this.worker) return this.worker;
    const worker = this.make();
    worker.onmessage = (event: MessageEvent<Answer>) => {
      const { id, suggestion, error } = event.data;
      if (error) console.warn("[ai]", error);
      if (this.pending?.id !== id) return;
      const { resolve } = this.pending;
      this.pending = null;
      resolve(suggestion);
    };
    worker.onerror = (event) => {
      console.error("[ai] worker error", event.message);
      const pending = this.pending;
      this.pending = null;
      pending?.resolve(null);
    };
    this.worker = worker;
    return worker;
  }

  ask(kind: Ask<Level>["kind"], position: Position, level: Level): Promise<Suggestion | null> {
    this.cancel();
    const worker = this.ensure();
    const id = this.nextId++;
    return new Promise((resolve) => {
      this.pending = { id, resolve };
      worker.postMessage({ id, kind, position, level } satisfies Ask<Level>);
    });
  }

  cancel(): void {
    const pending = this.pending;
    this.pending = null;
    if (!pending) return;
    this.worker?.postMessage({ cancel: pending.id });
    pending.resolve(null);
  }

  dispose(): void {
    this.cancel();
    this.worker?.terminate();
    this.worker = null;
  }
}

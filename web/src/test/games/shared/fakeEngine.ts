import type { Engine, Position, Suggestion } from "../../../kit/core/types";

/** An engine that plays from a script, and remembers what it was asked. */
export class FakeEngine implements Engine {
  asked: { position: Position; strength: unknown }[] = [];
  constructor(private script: (position: Position, turn: number) => string | null = () => null) {}
  async bestMove(position: Position, strength: unknown): Promise<Suggestion | null> {
    this.asked.push({ position, strength });
    const action = this.script(position, this.asked.length - 1);
    return action ? { action, chance: 0.5, lead: 0, depth: 1 } : null;
  }
  async analyse(position: Position): Promise<Suggestion | null> {
    return this.bestMove(position, "analysis");
  }
  cancel(): void {}
  dispose(): void {}
}

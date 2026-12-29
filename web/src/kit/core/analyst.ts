/**
 * Analysis after a tournament game: every move is graded by how much of the
 * mover's winning chances it gave away against the engine's own choice. The
 * thresholds are the ones the chess analysis uses (core/analysis.ts).
 */
import { MATE_SCORE, grade } from "../../core/analysis";
import type { MoveNote } from "../../core/tournament";
import type { Faction, TierId } from "../../core/types";
import type { AnalystLike } from "../contract";
import { playEntry } from "./controller";
import type { BoardGame, Engine, RulesClass, Suggestion } from "./types";

export interface AnalystParts<G extends BoardGame> {
  rules: RulesClass<G>;
  createEngine(): Engine;
  /** Position code a competition starts from. */
  startOf(tier: TierId | undefined): string | undefined;
  /** Does the move just played offer something for the taking? Asked on the position after it. */
  isSacrifice(after: G): boolean;
  /** Seat ("w" opens the game) of a colour. */
  seatOf(side: Faction): Faction;
  moveTimeMs: number;
  /** True once the strong engine has been found missing. */
  isRough?(engine: Engine): boolean;
}

/** The side to move's winning chances where the game has ended, 0..1. */
function settled(game: BoardGame): number | null {
  const outcome = game.outcome();
  if (!outcome) return null;
  return outcome.winner === null ? 0.5 : outcome.winner === game.turn() ? 1 : 0;
}

export class KitAnalyst<G extends BoardGame> implements AnalystLike {
  private readonly worker: Engine;
  private run = 0;
  engine: "stockfish" | "builtin" = "stockfish";

  constructor(private readonly parts: AnalystParts<G>) {
    this.worker = parts.createEngine();
  }

  async analyse(record: readonly string[], onProgress?: (done: number) => void, tier?: TierId): Promise<MoveNote[] | null> {
    const run = ++this.run;
    const { parts } = this;
    const game = new parts.rules(parts.startOf(tier));
    // The final verdict of the game scores the positions no engine can be asked about.
    const whole = new parts.rules(parts.startOf(tier));
    for (const entry of record) if (!playEntry(whole, entry)) return null;
    const verdict = settled(whole);

    const judge = async (): Promise<Suggestion | null> => {
      const done = settled(game);
      if (done !== null) return { action: "", chance: done, lead: (done - 0.5) * 2 * MATE_SCORE, depth: 0 };
      if (game.phase() === "scoring") {
        const chance = verdict === null ? 0.5 : game.turn() === whole.turn() ? verdict : 1 - verdict;
        return { action: "", chance, lead: 0, depth: 0 };
      }
      // The engine is given the position itself: the game may have left and re-entered play.
      const replay = game.moves.some((move) => move.type === "resume") ? { start: game.fen(), actions: [] } : { start: game.start, actions: game.moves.map((move) => move.action) };
      return this.worker.analyse(replay, parts.moveTimeMs);
    };

    let before = await judge();
    const notes: MoveNote[] = [];
    for (let index = 0; index < record.length; index += 1) {
      if (run !== this.run || !before) return null;
      const better = before.action ? this.textOf(game, before.action) : null;
      const move = playEntry(game, record[index]);
      if (!move) return null;
      const after = await judge();
      if (run !== this.run || !after) return null;
      onProgress?.((index + 1) / record.length);
      if (move.type === "mark" || move.type === "accept" || move.type === "resume") {
        notes.push({ label: "good", loss: 0, cp: 0, better: null, by: null });
      } else {
        const start = before.chance * 100;
        // Chances after the move are the opponent's; after the last word of the game nobody moves next.
        const end = (game.turn() === move.color ? after.chance : 1 - after.chance) * 100;
        const isBest = before.action === move.action;
        const loss = isBest ? 0 : Math.max(0, start - end);
        const label = grade({ loss, isBest, sacrifice: parts.isSacrifice(game), before: start, after: end });
        const lead = game.turn() === "w" ? after.lead : -after.lead;
        const shown = isBest || label === "best" || label === "brilliant" ? null : better;
        notes.push({
          label,
          loss: Math.round(loss * 10) / 10,
          cp: Math.max(-MATE_SCORE, Math.min(MATE_SCORE, Math.round(lead))),
          better: shown?.en ?? null,
          ...(shown ? { betterText: shown } : {}),
          by: parts.seatOf(move.color),
        });
      }
      before = after;
    }
    this.engine = parts.isRough?.(this.worker) ? "builtin" : "stockfish";
    return notes;
  }

  /** The move in notation, read off a copy of the game. */
  private textOf(game: G, action: string): { vi: string; en: string } | null {
    const played = game.play(action);
    if (!played) return null;
    game.undo();
    return played.text;
  }
}

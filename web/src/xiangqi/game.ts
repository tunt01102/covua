/** Xiangqi as the shared controller and analyst take it. No screen, no 3D: everything here runs in a test. */
import { Xiangqi, START_FEN } from "../../../server/rules/xiangqi.js";
import { KitAnalyst } from "../kit/core/analyst";
import { KitController, type GameParts } from "../kit/core/controller";
import type { Engine, RulesClass } from "../kit/core/types";
import { getLang } from "../i18n";
import type { GameResult } from "../core/types";
import { resultToken } from "./pieces";

export const VALUE: Record<string, number> = { k: 0, a: 2, b: 2, n: 4, c: 4.5, r: 9, p: 1 };
/** Values as whole numbers for the running tally on screen. */
const TALLY: Record<string, number> = { ...VALUE, c: 5 };

/** Moves two to a line, then the position reached. */
export function exportRecord(game: Xiangqi, result: GameResult | null): string {
  if (game.moves.length === 0) return "";
  const lang = getLang();
  const offset = game.moves[0].color === "b" ? 1 : 0;
  const cells = [...Array<string>(offset).fill("…"), ...game.moves.map((move) => move.text[lang])];
  const lines: string[] = [];
  for (let i = 0; i < cells.length; i += 2) lines.push(`${i / 2 + 1}. ${cells.slice(i, i + 2).join(" ")}`);
  if (result) lines.push(resultToken(result).replace(/ /g, ""));
  const from = game.start === START_FEN ? [] : [`FEN ${game.start}`];
  return [...from, lines.join("\n"), `FEN ${game.fen()}`].join("\n");
}

export const parts = (createEngine: () => Engine): GameParts<Xiangqi> => ({
  rules: Xiangqi as unknown as RulesClass<Xiangqi>,
  createEngine,
  value: (kind) => TALLY[kind] ?? 0,
  startOf: () => undefined,
  canWin: (game, side) => game.canWin(side),
  exportRecord,
});

/** The piece just moved is worth a horse or more, won less than that, and stands where it can be taken. */
export function isSacrifice(game: Xiangqi): boolean {
  const last = game.moves[game.moves.length - 1];
  if (!last || last.kind === "k") return false;
  const worth = VALUE[last.kind];
  const gained = last.captured[0] ? VALUE[last.captured[0].kind] : 0;
  if (worth < 4 || gained >= worth) return false;
  const takers = game.legal().filter((action) => action.endsWith(last.to) && action.slice(0, -last.to.length) !== last.to);
  if (takers.length === 0) return false;
  let cheapest = Infinity;
  let guarded = false;
  for (const action of takers) {
    const taker = VALUE[game.get(action.slice(0, -last.to.length))?.kind ?? "k"] || 100;
    if (!game.play(action)) continue;
    if (game.legal().some((reply) => reply.endsWith(last.to))) guarded = true;
    game.undo();
    cheapest = Math.min(cheapest, taker);
  }
  return worth - gained - (guarded ? cheapest : 0) >= 2;
}

export const createController = (createEngine: () => Engine): KitController<Xiangqi> => new KitController(parts(createEngine));

export const createAnalyst = (createEngine: () => Engine, isRough?: (engine: Engine) => boolean): KitAnalyst<Xiangqi> =>
  new KitAnalyst({
    rules: Xiangqi as unknown as RulesClass<Xiangqi>,
    createEngine,
    startOf: () => undefined,
    isSacrifice,
    seatOf: (side) => side,
    moveTimeMs: 160,
    isRough,
  });

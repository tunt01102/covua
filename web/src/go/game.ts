/** Go as the shared controller and analyst take it. No screen, no 3D: everything here runs in a test. */
import { Go, chainAt, emptyBoard, pointIndex, pointName } from "../../../server/rules/go.js";
import { KitAnalyst } from "../kit/core/analyst";
import { KitController, type GameParts } from "../kit/core/controller";
import type { Engine, RulesClass, Scoring } from "../kit/core/types";
import type { GameResult, TierId } from "../core/types";
import { resultToken } from "./pieces";

export const DEFAULT_SIZE = 9;
export const SIZE_IDS = ["9", "13", "19"] as const;

const startOf = (setup: string | undefined): string => emptyBoard(Number(setup) || DEFAULT_SIZE);

/** Competitions grow with their rank: the classroom plays 9x9, the national title is fought on 13x13. */
export const TIER_SIZE: Record<TierId, string> = { class: "9", school: "9", city: "13", national: "13", asia: "19", world: "19" };

/** Column letters skip I; SGF counts plainly from the top left. */
function sgfPoint(point: string, size: number): string {
  const index = pointIndex(point, size);
  const letter = (n: number): string => String.fromCharCode(97 + n);
  return letter(index % size) + letter(size - 1 - Math.floor(index / size));
}

export function exportRecord(game: Go, result: GameResult | null): string {
  if (game.moves.length === 0) return "";
  const setup: Record<string, string> = { b: "", w: "" };
  const opening = new Go(game.start);
  for (const piece of opening.pieces()) setup[piece.color] += `[${sgfPoint(piece.square, game.size)}]`;
  let text = `(;GM[1]FF[4]CA[UTF-8]RU[Chinese]SZ[${game.size}]KM[${game.komi}]`;
  if (setup.b) text += `AB${setup.b}`;
  if (setup.w) text += `AW${setup.w}`;
  if (setup.b || setup.w) text += `PL[${opening.turn().toUpperCase()}]`;
  if (result) text += `RE[${resultToken(result)}]`;
  for (const move of game.moves) {
    if (move.type === "place") text += `;${move.color.toUpperCase()}[${sgfPoint(move.to as string, game.size)}]`;
    else if (move.type === "pass") text += `;${move.color.toUpperCase()}[]`;
  }
  return `${text})`;
}

export function scoring(game: Go): Scoring | null {
  if (game.phase() !== "scoring") return null;
  const { b, w, owner } = game.score();
  return { dead: [...game.dead].map((index) => pointName(index, game.size)), b, w, owner, accepted: { ...game.accepted } };
}

export const parts = (createEngine: () => Engine): GameParts<Go> => ({
  rules: Go as unknown as RulesClass<Go>,
  createEngine,
  value: () => 1,
  startOf,
  exportRecord,
  scoring,
});

/** Go's own kind of sacrifice: a stone put where it can be taken at once. */
export function isSacrifice(game: Go): boolean {
  const last = game.moves[game.moves.length - 1];
  if (!last || last.type !== "place" || last.captured.length > 0) return false;
  const chain = chainAt(game.cells, game.size, pointIndex(last.to as string, game.size));
  return chain.liberties.length === 1;
}

export const createController = (createEngine: () => Engine): KitController<Go> => new KitController(parts(createEngine));

export const createAnalyst = (createEngine: () => Engine, isRough?: (engine: Engine) => boolean): KitAnalyst<Go> =>
  new KitAnalyst({
    rules: Go as unknown as RulesClass<Go>,
    createEngine,
    startOf: (tier) => startOf(tier ? TIER_SIZE[tier] : undefined),
    isSacrifice,
    seatOf: (side) => (side === "b" ? "w" : "b"),
    moveTimeMs: 260,
    isRough,
  });

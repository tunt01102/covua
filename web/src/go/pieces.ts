/** How stones and moves are written in the interface. */
import { getLang } from "../i18n";
import type { CrestColours, NotationParts } from "../kit/contract";
import type { Faction, GameResult, LedgerMove } from "../core/types";

/** Black opens the game. */
export const SIDES: readonly [Faction, Faction] = ["b", "w"];

export const CREST: CrestColours = {
  w: { field: "#efe9dc", charge: "#4c5d78" },
  b: { field: "#16171b", charge: "#c79a4b" },
};

export function pieceGlyph(_kind: string, side: Faction = "b"): string {
  return side === "b" ? "●" : "○";
}

/** Prisoners are counted, not lined up. */
export function spoils(kinds: string[], side: Faction): string[] {
  return kinds.length ? [`${pieceGlyph("s", side)} ${kinds.length}`] : [];
}

export function splitMove(move: LedgerMove): NotationParts {
  const text = move.text?.[getLang()] ?? move.san;
  return {
    glyph: pieceGlyph("s", move.color),
    letter: "",
    body: text,
    suffix: move.taken ? ` ×${move.taken}` : "",
    suffixKind: move.taken ? "check" : null,
    tail: null,
  };
}

export const FIGURINE_SAMPLE = "●";

const POINTS = (n: number): string => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** "B+3.5", "W+R" (resignation), "B+T" (time): how Go results are written. */
export function resultToken(result: GameResult): string {
  if (!result.winner) return "0";
  const side = result.winner.toUpperCase();
  if (result.score) return `${side}+${POINTS(Math.abs(result.score.b - result.score.w))}`;
  return `${side}+${result.reason === "timeout" ? "T" : result.reason === "resignation" ? "R" : "F"}`;
}

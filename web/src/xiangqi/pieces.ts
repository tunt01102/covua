/** How xiangqi pieces and moves are written in the interface. */
import { getLang } from "../i18n";
import type { CrestColours, NotationParts } from "../kit/contract";
import type { Faction, GameResult, LedgerMove } from "../core/types";

export const SIDES: readonly [Faction, Faction] = ["w", "b"];

export const CREST: CrestColours = {
  w: { field: "#8e2418", charge: "#f0d9a0" },
  b: { field: "#17191d", charge: "#b9c2cf" },
};

/** The character on each piece; the two sides write most of them differently. */
export const HANZI: Record<Faction, Record<string, string>> = {
  w: { k: "帥", a: "仕", b: "相", n: "傌", r: "俥", c: "炮", p: "兵" },
  b: { k: "將", a: "士", b: "象", n: "馬", r: "車", c: "砲", p: "卒" },
};

export function pieceGlyph(kind: string, side: Faction = "w"): string {
  return HANZI[side][kind] ?? "";
}

export function spoils(kinds: string[], side: Faction): string[] {
  return kinds.map((kind) => pieceGlyph(kind, side));
}

/** "Tg5.1" / "+R+1": the piece in front, then where it goes. */
export function splitMove(move: LedgerMove): NotationParts {
  const text = move.text?.[getLang()] ?? move.san;
  const letter = /^[+\-.\d]?[A-Z][g]?/.exec(text)?.[0] ?? "";
  // "+R", "-C": which of two pieces on a file; the figure stands in for the letter only.
  const place = /^[+\-.\d]/.exec(letter)?.[0] ?? "";
  return {
    glyph: letter ? place + pieceGlyph(move.kind, move.color) : null,
    letter,
    body: text.slice(letter.length),
    suffix: move.mate ? "#" : move.check ? "+" : "",
    suffixKind: move.mate ? "mate" : move.check ? "check" : null,
    tail: null,
  };
}

export const FIGURINE_SAMPLE = "炮";

export function resultToken(result: GameResult): string {
  if (result.winner === "w") return "1 – 0";
  if (result.winner === "b") return "0 – 1";
  return "½ – ½";
}

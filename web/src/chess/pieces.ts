/** How chess pieces and moves are written in the interface. */
import type { CrestColours, NotationParts } from "../kit/contract";
import type { Faction, GameResult, LedgerMove, PieceKind } from "../core/types";

/** The two sides, the one that opens the game first. */
export const SIDES: readonly [Faction, Faction] = ["w", "b"];

export const CREST: CrestColours = {
  w: { field: "#e9dfc8", charge: "#3c5fa8" },
  b: { field: "#1d1e24", charge: "#a8342a" },
};

const GLYPHS: Record<PieceKind, string> = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };

export function pieceGlyph(kind: PieceKind, _side?: Faction): string {
  return GLYPHS[kind];
}

/** What is written for a pile of captured pieces: one figurine each. */
export function spoils(kinds: PieceKind[], _side: Faction): string[] {
  return kinds.map((kind) => pieceGlyph(kind));
}

const FIGURINES: Record<string, string> = { K: GLYPHS.k, Q: GLYPHS.q, R: GLYPHS.r, B: GLYPHS.b, N: GLYPHS.n };

/** Splits SAN into a leading piece figurine, the body, and the check/mate suffix. */
export function splitMove(move: LedgerMove): NotationParts {
  const { san } = move;
  const match = /([+#])$/.exec(san);
  const suffix = match ? match[1] : "";
  const core = suffix ? san.slice(0, -1) : san;
  const figurine = !core.startsWith("O-O") && FIGURINES[core[0]] ? FIGURINES[core[0]] : null;
  return {
    glyph: figurine,
    letter: figurine ? core[0] : "",
    body: figurine ? core.slice(1) : core,
    suffix,
    suffixKind: suffix === "#" ? "mate" : suffix ? "check" : null,
    tail: move.promotion ? pieceGlyph(move.promotion) : null,
  };
}

/** The figurine on the button that switches between figurines and letters. */
export const FIGURINE_SAMPLE = "♞";

export function resultToken(result: GameResult): string {
  if (result.winner === "w") return "1 – 0";
  if (result.winner === "b") return "0 – 1";
  return "½ – ½";
}

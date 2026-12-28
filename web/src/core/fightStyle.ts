/**
 * Fighting styles: how the pieces look and strike once a capture turns them
 * from chess pieces into fighters.
 *
 *   warriors - the original: every rank a soldier of its army.
 *   warhost  - an army of the field: the rook a war chariot with a cannon, the
 *              knight a war horse, the bishop a war elephant, the queen a
 *              sorceress throwing spell after spell, the king a crowned knight
 *              in golden armour. The pawn stays a foot soldier.
 *
 * A style is dressing only. Who strikes when, how long the fight lasts and who
 * falls are decided by core/duel.ts and never read this file, so the two seats
 * of a LAN game may even use different styles and still see the same fight.
 */

import type { PieceKind } from "./types";

export type FightStyle = "warriors" | "warhost";
export const FIGHT_STYLES: readonly FightStyle[] = ["warriors", "warhost"];
export const DEFAULT_FIGHT_STYLE: FightStyle = "warriors";

/** What stands on the square during a duel. */
export type FighterBody = "soldier" | "chariot" | "horse" | "elephant" | "sorceress" | "goldKing";

/** How the blow is delivered on screen. "form" is the rank's own strike from core/duel.ts. */
export type FightAttack = "form" | "cannon" | "charge" | "tusk" | "barrage";

export interface FighterLook {
  body: FighterBody;
  attack: FightAttack;
}

const SOLDIER: FighterLook = { body: "soldier", attack: "form" };

const WARHOST: Record<PieceKind, FighterLook> = {
  p: SOLDIER,
  r: { body: "chariot", attack: "cannon" },
  n: { body: "horse", attack: "charge" },
  b: { body: "elephant", attack: "tusk" },
  q: { body: "sorceress", attack: "barrage" },
  k: { body: "goldKing", attack: "form" },
};

export function fighterLook(style: FightStyle, kind: PieceKind): FighterLook {
  return style === "warhost" ? WARHOST[kind] : SOLDIER;
}

/** Bodies built in code that replace the soldier's sculpt outright. */
export type BeastBody = "chariot" | "horse" | "elephant";

export function beastOf(style: FightStyle, kind: PieceKind): BeastBody | null {
  const body = fighterLook(style, kind).body;
  return body === "chariot" || body === "horse" || body === "elephant" ? body : null;
}

export function parseFightStyle(value: unknown): FightStyle | null {
  return value === "warriors" || value === "warhost" ? value : null;
}

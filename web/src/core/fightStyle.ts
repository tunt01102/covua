/**
 * Fighting styles: how the pieces look and strike once a capture turns them
 * from chess pieces into fighters.
 *
 *   warriors - the original: every rank a soldier of its army.
 *   warhost  - living chess pieces of bright metal, each rank its own champion:
 *              the pawn a bare-handed footman, the knight a horse-helmed
 *              lancer, the bishop a mitred blademaster, the rook a walking
 *              tower with a gun in its chest, the queen a sorceress throwing
 *              spell after spell, the king a crowned sovereign with a greatsword.
 *
 * A style is dressing only. Who strikes when, how long the fight lasts and who
 * falls are decided by core/duel.ts and never read this file, so the two seats
 * of a LAN game may even use different styles and still see the same fight.
 */

import type { PieceKind } from "./types";

export type FightStyle = "warriors" | "warhost";
export const FIGHT_STYLES: readonly FightStyle[] = ["warriors", "warhost"];
export const DEFAULT_FIGHT_STYLE: FightStyle = "warriors";

/** Bodies built in code (scene/beasts.ts) that replace the soldier's sculpt outright. */
export type BeastBody = "footman" | "lancer" | "blademaster" | "bastion" | "sorceress" | "sovereign";

/** What stands on the square during a duel. */
export type FighterBody = "soldier" | BeastBody;

/**
 * How the blow is delivered on screen. "form" is the rank's own strike from
 * core/duel.ts; "cannon" a shot from the body's gun; "charge" a run-up on iron
 * hooves; "rush" a sprint across the gap into a cut; "barrage" a storm of spells.
 */
export type FightAttack = "form" | "cannon" | "charge" | "rush" | "barrage";

export interface FighterLook {
  body: FighterBody;
  attack: FightAttack;
}

const SOLDIER: FighterLook = { body: "soldier", attack: "form" };

const WARHOST: Record<PieceKind, FighterLook> = {
  p: { body: "footman", attack: "form" },
  n: { body: "lancer", attack: "charge" },
  b: { body: "blademaster", attack: "rush" },
  r: { body: "bastion", attack: "cannon" },
  q: { body: "sorceress", attack: "barrage" },
  k: { body: "sovereign", attack: "form" },
};

export function fighterLook(style: FightStyle, kind: PieceKind): FighterLook {
  return style === "warhost" ? WARHOST[kind] : SOLDIER;
}

export function beastOf(style: FightStyle, kind: PieceKind): BeastBody | null {
  const body = fighterLook(style, kind).body;
  return body === "soldier" ? null : body;
}

export function parseFightStyle(value: unknown): FightStyle | null {
  return value === "warriors" || value === "warhost" ? value : null;
}

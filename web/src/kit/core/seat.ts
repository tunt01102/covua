/**
 * Tournaments think in seats: "w" opens the game and "b" answers. In chess and
 * xiangqi that is also the colour; in Go Black opens. The mapping is its own
 * inverse, so one function serves both ways.
 */
import { SIDES } from "@game/pieces";
import type { Faction } from "../../core/types";

export function toSide(seat: Faction): Faction {
  return seat === "w" ? SIDES[0] : SIDES[1];
}

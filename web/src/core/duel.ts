/**
 * Duel choreography, as data.
 *
 * A capture is staged as a short two-sided fight between the capturing piece
 * and the captured one. This module decides WHAT happens in that fight - who
 * swings when, how the other answers, how it ends - and nothing about how it is
 * drawn. It is pure TypeScript (no three.js, no DOM) so the rules below are
 * unit-tested at full speed.
 *
 * LAWS
 * ----
 * - Chess decides the winner, never the fight: the capturing piece ALWAYS lands
 *   the final blow and the captured piece ALWAYS falls. The defender may strike
 *   back, but a defender's strike is always answered by a guard.
 * - Every rank fights in its own way (strike form, guard, footwork, stance), so
 *   the six ranks are told apart by how they move, not only by their sculpt.
 * - The two armies fight by different doctrines. White is ORDER: it holds its
 *   ground, lets the enemy commit, guards, then answers with one measured blow.
 *   Black is FURY: it opens the fight itself, strikes in flurries and slips
 *   blows instead of blocking them.
 * - A plan is bounded: at most MAX_EXCHANGES answered strikes before the
 *   finisher, and its estimated length stays inside the cutscene budget.
 * - Plans are deterministic for a given seed, so both seats of a LAN game watch
 *   the same fight.
 */

import type { Faction, PieceKind } from "./types";

export type Doctrine = "order" | "fury";

export const DOCTRINE: Record<Faction, Doctrine> = { w: "order", b: "fury" };

/** How a rank delivers a blow. */
export type StrikeForm =
  /** Footsoldier: a short, quick thrust off the front foot. */
  | "jab"
  /** Rider: a leaping cut delivered in the air, landing past the target. */
  | "leap"
  /** Cleric: one bolt thrown from the staff. */
  | "bolt"
  /** Tower guardian: an overhead hammer blow that carries into the floor. */
  | "slam"
  /** Sorceress: a volley of bolts, one after another. */
  | "volley"
  /** Crown: a slow, deliberate execution stroke. */
  | "judgment";

/** How a rank answers a blow that does not kill it. */
export type Guard =
  /** Blade or shield meets blade: sparks, a ring of steel, half a step back. */
  | "parry"
  /** A sidestep: the blow cuts air. */
  | "dodge"
  /** Takes it on the shield without giving ground. */
  | "brace"
  /** A warding sigil flares and the blow breaks on it. */
  | "ward"
  /** Vanishes for the instant the blow passes, and is back where it stood. */
  | "blink";

/** How a rank carries itself between blows. */
export type Footwork =
  /** Edges forward, always closing. */
  | "press"
  /** Circles the opponent looking for the flank. */
  | "circle"
  /** Keeps its distance and its composure. */
  | "hold"
  /** Planted: does not move until it swings. */
  | "plant"
  /** Drifts, feet barely touching the stone. */
  | "glide"
  /** Stands at full height and waits to be approached. */
  | "stately";

/** Procedural pose held between blows; applied on top of the idle clip. */
export interface Stance {
  /** Forward (+) or backward (-) lean of the torso, radians. */
  lean: number;
  /** How far the figure sinks into its knees, 0..1. */
  crouch: number;
  /** Vertical bob amplitude, world units. */
  bob: number;
  /** Bob frequency, Hz. */
  tempo: number;
  /** Hover height above the stone, world units (casters). */
  hover: number;
}

export interface FighterStyle {
  kind: PieceKind;
  form: StrikeForm;
  guard: Record<Doctrine, Guard>;
  footwork: Footwork;
  stance: Stance;
  /** True when the rank fights from a distance. */
  ranged: boolean;
  /** How hard a rank is to put down: tougher ranks get one more exchange. */
  grit: number;
}

export const FIGHTERS: Record<PieceKind, FighterStyle> = {
  p: {
    kind: "p",
    form: "jab",
    guard: { order: "parry", fury: "dodge" },
    footwork: "press",
    stance: { lean: 0.14, crouch: 0.1, bob: 0.02, tempo: 2.6, hover: 0 },
    ranged: false,
    grit: 0,
  },
  n: {
    kind: "n",
    form: "leap",
    guard: { order: "parry", fury: "dodge" },
    footwork: "circle",
    stance: { lean: 0.1, crouch: 0.16, bob: 0.045, tempo: 3.4, hover: 0 },
    ranged: false,
    grit: 1,
  },
  b: {
    kind: "b",
    form: "bolt",
    guard: { order: "ward", fury: "dodge" },
    footwork: "hold",
    stance: { lean: -0.08, crouch: 0, bob: 0.012, tempo: 1.2, hover: 0 },
    ranged: true,
    grit: 1,
  },
  r: {
    kind: "r",
    form: "slam",
    guard: { order: "brace", fury: "brace" },
    footwork: "plant",
    stance: { lean: 0.06, crouch: 0.22, bob: 0.006, tempo: 0.9, hover: 0 },
    ranged: false,
    grit: 2,
  },
  q: {
    kind: "q",
    form: "volley",
    guard: { order: "ward", fury: "blink" },
    footwork: "glide",
    stance: { lean: -0.05, crouch: 0, bob: 0.03, tempo: 1.0, hover: 0.07 },
    ranged: true,
    grit: 2,
  },
  k: {
    kind: "k",
    form: "judgment",
    guard: { order: "parry", fury: "brace" },
    footwork: "stately",
    stance: { lean: 0, crouch: 0, bob: 0.004, tempo: 0.7, hover: 0 },
    ranged: false,
    grit: 2,
  },
};

export type DuelSide = "attacker" | "defender";

export type DuelBeat =
  /** Both fighters take their stance and size each other up. */
  | { type: "faceoff"; seconds: number; cry: DuelSide | null }
  /** A blow that does not kill: `by` strikes, the other answers with `guard`. */
  | {
      type: "strike";
      by: DuelSide;
      form: StrikeForm;
      guard: Guard;
      /** Number of hits in the strike: fury throws its melee blows in pairs. */
      hits: number;
      /** A riposte follows a guard without a pause - order's answer. */
      riposte: boolean;
    }
  /** The killing blow. Always the attacker's, always last. */
  | { type: "finisher"; by: "attacker"; form: StrikeForm };

export interface DuelFighter {
  kind: PieceKind;
  color: Faction;
}

export interface DuelPlan {
  attacker: DuelFighter & { style: FighterStyle; doctrine: Doctrine };
  defender: DuelFighter & { style: FighterStyle; doctrine: Doctrine };
  beats: DuelBeat[];
  /** Estimated running time of the fight itself, seconds. */
  seconds: number;
}

/** Answered strikes before the finisher, at most. */
export const MAX_EXCHANGES = 3;

/** The fight (without the transformation in and out) must fit in this window. */
export const DUEL_SECONDS = { min: 2.5, max: 8.5 } as const;

const MELEE_FORMS: readonly StrikeForm[] = ["jab", "leap", "slam", "judgment"];

/** Authored running time of one strike of each form, seconds. */
export const FORM_SECONDS: Record<StrikeForm, number> = {
  jab: 0.8,
  leap: 1.0,
  bolt: 1.05,
  slam: 1.15,
  volley: 1.25,
  judgment: 1.3,
};

/** The finisher adds the fall of the loser on top of the strike itself. */
const FALL_SECONDS = 1.15;

/** Small deterministic generator, so a plan is a pure function of its seed. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit hash of a move id, used as the plan seed. */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function strike(
  by: DuelSide,
  plan: Pick<DuelPlan, "attacker" | "defender">,
  riposte: boolean,
): Extract<DuelBeat, { type: "strike" }> {
  const striker = by === "attacker" ? plan.attacker : plan.defender;
  const guarder = by === "attacker" ? plan.defender : plan.attacker;
  const melee = MELEE_FORMS.includes(striker.style.form);
  return {
    type: "strike",
    by,
    form: striker.style.form,
    guard: guarder.style.guard[guarder.doctrine],
    // Fury does not throw one blow where two will do; the crown never hurries.
    hits: striker.doctrine === "fury" && melee && striker.style.form !== "judgment" ? 2 : 1,
    riposte,
  };
}

function beatSeconds(beat: DuelBeat): number {
  if (beat.type === "faceoff") return beat.seconds;
  if (beat.type === "finisher") return FORM_SECONDS[beat.form] + FALL_SECONDS;
  const base = FORM_SECONDS[beat.form] + (beat.hits - 1) * 0.32;
  // A riposte comes straight off the guard, with no reset between the two.
  return beat.riposte ? base * 0.8 : base;
}

/**
 * Builds the fight for one capture.
 *
 * The opening is the doctrine of whoever is ATTACKING on the board:
 *   fury  attacks  -> it opens with its own (answered) strike;
 *   order attacks  -> it draws the defender's strike first, guards, ripostes.
 * A defender with grit then gets to hit back once more before the end, so
 * taking a queen is a longer fight than taking a pawn.
 */
export function buildDuel(attacker: DuelFighter, defender: DuelFighter, seed = 1): DuelPlan {
  const random = mulberry32(seed);
  const sides = {
    attacker: { ...attacker, style: FIGHTERS[attacker.kind], doctrine: DOCTRINE[attacker.color] },
    defender: { ...defender, style: FIGHTERS[defender.kind], doctrine: DOCTRINE[defender.color] },
  };
  const beats: DuelBeat[] = [];

  // Fury announces itself; order says nothing.
  const cry: DuelSide | null =
    sides.attacker.doctrine === "fury" ? "attacker" : sides.defender.doctrine === "fury" ? "defender" : null;
  beats.push({ type: "faceoff", seconds: 0.45 + random() * 0.15, cry });

  if (sides.attacker.doctrine === "fury") {
    beats.push(strike("attacker", sides, false));
  } else {
    beats.push(strike("defender", sides, false));
  }

  // A tough defender is not put down by the first exchange.
  if (sides.defender.style.grit >= 1) {
    const last = beats[beats.length - 1];
    const lastBy = last.type === "strike" ? last.by : "attacker";
    const next: DuelSide = lastBy === "attacker" ? "defender" : "attacker";
    // Order answers straight off its guard.
    const answering = next === "attacker" ? sides.attacker : sides.defender;
    beats.push(strike(next, sides, answering.doctrine === "order"));
  }
  if (sides.defender.style.grit >= 2 && sides.attacker.style.grit < 2) {
    // The great pieces make a lesser attacker work for it: one last rally.
    beats.push(strike("defender", sides, false));
  }

  const exchanges = beats.filter((beat) => beat.type === "strike");
  if (exchanges.length > MAX_EXCHANGES) beats.splice(1 + MAX_EXCHANGES);

  beats.push({ type: "finisher", by: "attacker", form: sides.attacker.style.form });

  const seconds = beats.reduce((sum, beat) => sum + beatSeconds(beat), 0);
  return { attacker: sides.attacker, defender: sides.defender, beats, seconds };
}

/** A one-line fingerprint of how a rank fights, used to prove ranks differ. */
export function styleSignature(kind: PieceKind): string {
  const style = FIGHTERS[kind];
  return [style.form, style.guard.order, style.guard.fury, style.footwork].join("/");
}

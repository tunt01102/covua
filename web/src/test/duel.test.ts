import { describe, expect, it } from "vitest";
import {
  buildDuel,
  DOCTRINE,
  DUEL_SECONDS,
  FIGHTERS,
  MAX_EXCHANGES,
  seedOf,
  styleSignature,
  type DuelBeat,
} from "../core/duel";
import type { Faction, PieceKind } from "../core/types";

const KINDS: PieceKind[] = ["p", "n", "b", "r", "q", "k"];
/** A king is never captured, so it never defends. */
const VICTIMS: PieceKind[] = ["p", "n", "b", "r", "q"];
const COLORS: Faction[] = ["w", "b"];

function everyDuel() {
  const out = [];
  for (const color of COLORS) {
    for (const attacker of KINDS) {
      for (const victim of VICTIMS) {
        const other: Faction = color === "w" ? "b" : "w";
        out.push(buildDuel({ kind: attacker, color }, { kind: victim, color: other }, 7));
      }
    }
  }
  return out;
}

describe("duel plan", () => {
  it("always ends with the capturing piece landing the killing blow", () => {
    for (const plan of everyDuel()) {
      const last = plan.beats[plan.beats.length - 1];
      expect(last.type).toBe("finisher");
      expect(last.type === "finisher" && last.by).toBe("attacker");
      // Exactly one finisher, and nothing after it.
      expect(plan.beats.filter((beat) => beat.type === "finisher")).toHaveLength(1);
    }
  });

  it("never lets the captured piece win an exchange", () => {
    for (const plan of everyDuel()) {
      for (const beat of plan.beats) {
        if (beat.type !== "strike") continue;
        // Every non-fatal strike is answered by the guard of whoever it is aimed at.
        const target = beat.by === "attacker" ? plan.defender : plan.attacker;
        expect(beat.guard).toBe(target.style.guard[target.doctrine]);
      }
    }
  });

  it("opens with a face-off and stays inside the exchange and time budget", () => {
    for (const plan of everyDuel()) {
      expect(plan.beats[0].type).toBe("faceoff");
      const exchanges = plan.beats.filter((beat) => beat.type === "strike");
      expect(exchanges.length).toBeGreaterThanOrEqual(1);
      expect(exchanges.length).toBeLessThanOrEqual(MAX_EXCHANGES);
      expect(plan.seconds).toBeGreaterThanOrEqual(DUEL_SECONDS.min);
      expect(plan.seconds).toBeLessThanOrEqual(DUEL_SECONDS.max);
    }
  });

  it("gives every rank its own way of fighting", () => {
    const signatures = KINDS.map(styleSignature);
    expect(new Set(signatures).size).toBe(KINDS.length);
    // Strike form and footwork alone already tell the six ranks apart.
    expect(new Set(KINDS.map((kind) => FIGHTERS[kind].form)).size).toBe(KINDS.length);
    expect(new Set(KINDS.map((kind) => FIGHTERS[kind].footwork)).size).toBe(KINDS.length);
  });

  it("makes white and black fight by different doctrines", () => {
    expect(DOCTRINE.w).not.toBe(DOCTRINE.b);
    for (const kind of KINDS) {
      for (const victim of VICTIMS) {
        const white = buildDuel({ kind, color: "w" }, { kind: victim, color: "b" }, 3);
        const black = buildDuel({ kind, color: "b" }, { kind: victim, color: "w" }, 3);
        const first = (beats: DuelBeat[]) => beats.find((beat) => beat.type === "strike");
        const whiteFirst = first(white.beats);
        const blackFirst = first(black.beats);
        // Order draws the first blow and answers it; fury throws the first blow.
        expect(whiteFirst?.type === "strike" && whiteFirst.by).toBe("defender");
        expect(blackFirst?.type === "strike" && blackFirst.by).toBe("attacker");
      }
    }
  });

  it("has fury strike in flurries and order answer with ripostes", () => {
    const fury = buildDuel({ kind: "n", color: "b" }, { kind: "r", color: "w" }, 1);
    const furyStrikes = fury.beats.filter((beat) => beat.type === "strike" && beat.by === "attacker");
    expect(furyStrikes.length).toBeGreaterThan(0);
    for (const beat of furyStrikes) expect(beat.type === "strike" && beat.hits).toBe(2);

    const order = buildDuel({ kind: "n", color: "w" }, { kind: "r", color: "b" }, 1);
    const orderStrikes = order.beats.filter((beat) => beat.type === "strike" && beat.by === "attacker");
    expect(orderStrikes.length).toBeGreaterThan(0);
    for (const beat of orderStrikes) {
      expect(beat.type === "strike" && beat.hits).toBe(1);
      expect(beat.type === "strike" && beat.riposte).toBe(true);
    }
  });

  it("makes a great piece a longer fight than a footsoldier", () => {
    const pawn = buildDuel({ kind: "p", color: "w" }, { kind: "p", color: "b" }, 5);
    const queen = buildDuel({ kind: "p", color: "w" }, { kind: "q", color: "b" }, 5);
    const count = (beats: DuelBeat[]) => beats.filter((beat) => beat.type === "strike").length;
    expect(count(queen.beats)).toBeGreaterThan(count(pawn.beats));
    expect(queen.seconds).toBeGreaterThan(pawn.seconds);
  });

  it("is deterministic for a seed so both LAN seats watch the same fight", () => {
    const seed = seedOf("12:e4xd5");
    const a = buildDuel({ kind: "b", color: "w" }, { kind: "n", color: "b" }, seed);
    const b = buildDuel({ kind: "b", color: "w" }, { kind: "n", color: "b" }, seed);
    expect(a).toEqual(b);
    expect(seedOf("12:e4xd5")).not.toBe(seedOf("13:e4xd5"));
  });
});

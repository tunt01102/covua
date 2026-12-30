import { describe, expect, it } from "vitest";

import { apply, nameOfTurn, parseMove, sameCube, solvedCube } from "../../../cube/model";
import { finished, follower, nextQuarter, quarters, sameTurn, sideTurns, take } from "../../../cube/play";

describe("following an algorithm", () => {
  it("takes the right turn and refuses a wrong one", () => {
    const state = follower("R U R' U'", 4);
    expect(nextQuarter(state)).toBe("R");
    expect(take(state, "U")).toBe(false);
    expect(state.at).toBe(0);
    for (const move of ["R", "U", "R'"]) expect(take(state, move)).toBe(true);
    expect(nextQuarter(state)).toBe("U'");
    expect(take(state, "U")).toBe(false);
    expect(take(state, "U'")).toBe(true);
    expect(finished(state)).toBe(true);
    expect(take(state, "R")).toBe(false);
  });

  it("takes a half turn as two quarter turns the same way, either way round", () => {
    for (const way of ["U", "U'"]) {
      const state = follower("U2 R", 4);
      expect(nextQuarter(state)).toBe("U");
      expect(take(state, way)).toBe(true);
      expect(finished(state) || state.at).toBe(0);
      expect(nextQuarter(state)).toBe(way);
      expect(take(state, way === "U" ? "U'" : "U")).toBe(false);
      expect(take(state, way)).toBe(true);
      expect(nextQuarter(state)).toBe("R");
    }
    const wide = follower("Uw2 2R2 x2", 4);
    for (const move of ["Uw'", "Uw'", "2R", "2R", "x", "x"]) expect(take(wide, move), move).toBe(true);
    expect(finished(wide)).toBe(true);
    expect(take(follower("U2", 4), "U2")).toBe(false);
  });

  it("takes a turn by what it does, however it is written", () => {
    // On a 3x3 the buttons write "Rw" where an algorithm writes "r", and a drag across the middle gives M, E or S.
    const wide = follower("r U R' U' r' F R F'", 3);
    for (const move of ["Rw", "U", "R'", "U'", "Rw'", "F", "R", "F'"]) expect(take(wide, move), move).toBe(true);
    expect(finished(wide)).toBe(true);
    const slices = follower("M2 U M'", 3);
    expect(take(slices, "R")).toBe(false);
    for (const move of ["M'", "M'", "U", "M'"]) expect(take(slices, move), move).toBe(true);
    expect(sameTurn(3, "f", "Fw") && sameTurn(3, "M", "M") && sameTurn(4, "Rw", "r")).toBe(true);
    expect(sameTurn(3, "r", "R") || sameTurn(3, "M", "M'") || sameTurn(3, "x", "r") || sameTurn(3, "Q", "Q2")).toBe(false);
  });

  it("splits an algorithm into quarter turns that do the same to the cube", () => {
    const alg = "R U2 F' Rw2 x2 2R2 M";
    expect(sameCube(apply(solvedCube(4), "R U2 F' Rw2 x2 2R2"), apply(solvedCube(4), quarters("R U2 F' Rw2 x2 2R2")))).toBe(true);
    expect(quarters(alg).some((move) => move.includes("2'") || /[A-Za-z]2$/.test(move))).toBe(false);
    expect(sideTurns(["R", "x", "U2", "y'"])).toBe(2);
  });

  it("names the turn of any layer the way the notation reads it back", () => {
    for (const n of [2, 3, 4]) {
      for (let axis = 0; axis < 3; axis += 1) {
        for (let layer = 0; layer < n; layer += 1) {
          for (const turns of [1, 3]) {
            const name = nameOfTurn(n, axis, layer, turns);
            const move = parseMove(n, name);
            expect(move, `${n} ${name}`).not.toBeNull();
            expect([move!.axis, move!.layers, move!.turns], `${n} ${name}`).toEqual([axis, [layer], turns]);
          }
        }
      }
    }
  });
});

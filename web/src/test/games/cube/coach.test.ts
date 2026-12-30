import { describe, expect, it } from "vitest";

import { ALGS } from "../../../cube/algs";
import { hint, plan, solution } from "../../../cube/coach";
import { asThree, edgesPaired, centresDone, progress, reached, reduced } from "../../../cube/facts";
import { apply, isSolved, scramble, seeded, solvedCube, tokens } from "../../../cube/model";

/** The moves a learner of the beginner's method knows. */
const TAUGHT = new Set(["U", "U'", "U2", "D", "D'", "D2", "R", "R'", "R2", "L", "L'", "L2", "F", "F'", "F2", "B", "B'", "B2", "x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"]);

describe("the coach", () => {
  it("has nothing to say about a solved cube", () => {
    for (const n of [2, 3, 4]) expect(plan(solvedCube(n))).toEqual([]);
    expect(plan(apply(solvedCube(3), "x y"))).toEqual([]);
  });

  it("solves mixed 2x2 cubes with the lessons' method", () => {
    const random = seeded(11);
    let longest = 0;
    for (let i = 0; i < 300; i += 1) {
      const cube = apply(solvedCube(2), scramble(2, random));
      const moves = solution(cube);
      expect(isSolved(apply(cube, moves)), `2x2 #${i}`).toBe(true);
      expect(moves.every((move) => TAUGHT.has(move))).toBe(true);
      longest = Math.max(longest, moves.length);
    }
    expect(longest).toBeLessThan(140);
  });

  it("solves mixed 3x3 cubes with the lessons' method, in the lessons' order", () => {
    const random = seeded(5);
    for (let i = 0; i < 150; i += 1) {
      const cube = apply(solvedCube(3), `${["", "x", "z y", "x2 y'"][i % 4]} ${scramble(3, random)}`);
      const steps = plan(cube);
      const stages = steps.map((step) => step.stage).filter((stage, k, all) => stage !== all[k - 1]);
      const order = ["hold", "cross", "flip", "corners", "edges", "topCross", "topEdges", "place", "twist"];
      expect(stages.map((stage) => order.indexOf(stage)).every((at, k, all) => at >= 0 && (k === 0 || at > all[k - 1])), stages.join(" ")).toBe(true);
      const moves = steps.flatMap((step) => step.moves);
      expect(isSolved(apply(cube, moves)), `3x3 #${i}`).toBe(true);
      expect(moves.every((move) => TAUGHT.has(move))).toBe(true);
    }
  });

  it("brings a 2x2 home by its hints alone, however it is mixed", () => {
    // A learner who presses Hint again and again must get there: no hint may undo the one before it.
    const random = seeded(13);
    for (let i = 0; i < 400; i += 1) {
      let cube = apply(solvedCube(2), scramble(2, random));
      let turns = 0;
      for (let guard = 0; guard < 40 && !isSolved(cube); guard += 1) {
        const next = hint(cube)!;
        expect(next.moves.length, `2x2 #${i}`).toBeGreaterThan(0);
        cube = apply(cube, next.moves);
        turns += next.moves.length;
      }
      expect(isSolved(cube), `2x2 #${i} after ${turns} turns`).toBe(true);
      expect(turns).toBeLessThan(200);
    }
  });

  it("carries on from wherever a learner has got to", () => {
    const random = seeded(9);
    for (let i = 0; i < 20; i += 1) {
      let cube = apply(solvedCube(3), scramble(3, random));
      // Follow the hints only: each one must bring the cube further, never back.
      for (let guard = 0; guard < 30 && !isSolved(cube); guard += 1) {
        const before = progress(cube).stage;
        const next = hint(cube)!;
        expect(next.moves.length).toBeGreaterThan(0);
        cube = apply(cube, next.moves);
        expect(reached(cube, before)).toBe(true);
      }
      expect(isSolved(cube)).toBe(true);
    }
  });

  it("knows the two cases only a 4x4 shows, and the algorithms that mend them do only that", () => {
    const flipped = apply(solvedCube(4), ALGS.flipParity);
    expect(reduced(flipped) && !isSolved(flipped)).toBe(true);
    // One edge of the top is flipped, at the front; nothing else has moved.
    const three = asThree(flipped);
    expect([...three.s].filter((colour, i) => colour !== Math.floor(i / 9)).length).toBe(2);
    expect(three.s[7]).toBe(2);
    expect(plan(flipped).map((step) => step.stage)).toContain("flipParity");
    expect(isSolved(apply(flipped, solution(flipped)))).toBe(true);

    const swapped = apply(solvedCube(4), ALGS.swapParity);
    expect(reduced(swapped) && !isSolved(swapped)).toBe(true);
    expect([...asThree(swapped).s].filter((colour, i) => colour !== Math.floor(i / 9)).length).toBe(2);
    expect(plan(swapped).map((step) => step.stage)).toContain("swapParity");
    expect(isSolved(apply(swapped, solution(swapped)))).toBe(true);
  });

  it("solves a 4x4 once its centres and edges are built, whatever the 3x3 inside it looks like", () => {
    const random = seeded(21);
    const outer = (n: number) => tokens(scramble(3, random, n)).join(" ");
    let parities = 0;
    for (let i = 0; i < 60; i += 1) {
      // Outer turns keep a 4x4 reduced; the parity algorithms add the cases outer turns cannot make.
      const alg = [outer(20), i % 2 ? ALGS.flipParity : "", outer(8), i % 3 ? ALGS.swapParity : "", outer(8)].join(" ");
      const cube = apply(solvedCube(4), alg);
      expect(reduced(cube)).toBe(true);
      const steps = plan(cube);
      if (steps.some((step) => step.stage.endsWith("Parity"))) parities += 1;
      expect(isSolved(apply(cube, steps.flatMap((step) => step.moves))), `4x4 #${i}`).toBe(true);
    }
    expect(parities).toBeGreaterThan(20);
  });

  it("names the building stage of a 4x4 without pretending to solve it", () => {
    const cube = apply(solvedCube(4), "Rw U Rw'");
    expect(centresDone(cube)).toBe(false);
    expect(edgesPaired(cube)).toBeLessThan(12);
    expect(plan(cube)).toEqual([{ stage: "build", moves: [] }]);
  });
});

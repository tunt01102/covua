import { describe, expect, it } from "vitest";

import { ALGS, parityAlgs, wingParity } from "../../../cube/algs";
import { plan, solves } from "../../../cube/coach";
import { centresDone, edgesPaired, reduced } from "../../../cube/facts";
import { EXAMS } from "../../../cube/exams";
import { exoticOf } from "../../../cube/exotic/registry";
import { LESSONS } from "../../../cube/lessons";
import { apply, geometry, isSolved, parseMove, sameCube, scramble, seeded, solvedCube, tokens, type Cube } from "../../../cube/model";
import { depthOf, depthsOf, onPad, written } from "../../../cube/pads";

const BIG = [5, 6, 7];
const changed = (a: Cube, b: Cube): number => a.s.reduce((sum, colour, i) => sum + (colour === b.s[i] ? 0 : 1), 0);
const same = (n: number, a: string, b: string) => expect(sameCube(apply(solvedCube(n), a), apply(solvedCube(n), b)), `${n}: ${a} = ${b}`).toBe(true);

describe("the big cubes", () => {
  it("have the pieces a real one has", () => {
    const count = (n: number, kind: string) => geometry(n).pieces.filter((piece) => piece.kind === kind).length;
    expect([count(5, "corner"), count(5, "edge"), count(5, "centre")]).toEqual([8, 36, 54]);
    expect([count(6, "corner"), count(6, "edge"), count(6, "centre")]).toEqual([8, 48, 96]);
    expect([count(7, "corner"), count(7, "edge"), count(7, "centre")]).toEqual([8, 60, 150]);
  });

  it("read a number before the letter, before the w, and a range of inner layers", () => {
    same(5, "M'", "2-4R");
    same(5, "3R", "3Rw Rw'");
    same(5, "2-4R", "4Rw R'");
    same(6, "2-3R", "3Rw R'");
    same(6, "3Rw", "R 2R 3R");
    same(6, "3Rw 3Lw'", "x");
    same(7, "4R", "4Rw 3Rw'");
    same(7, "2-3L", "3Lw L'");
    expect(parseMove(6, "2-3R")?.layers).toEqual([1, 2]);
    expect(parseMove(6, "2-3L")?.layers).toEqual([4, 3]);
    for (const bad of ["1-3R", "3-2R", "2-3Rw", "2-3M", "2-3x", "2-R"]) expect(parseMove(7, bad), bad).toBeNull();
    expect(parseMove(5, "2-5R")).not.toBeNull();
    expect(parseMove(5, "2-6R")).toBeNull();
  });

  it("are mixed through every layer: each cut between two layers is turned apart somewhere in a scramble", () => {
    const random = seeded(11);
    for (const n of BIG) {
      const cuts = new Set<number>();
      for (const move of tokens(scramble(n, random))) {
        const layers = parseMove(n, move)!.layers;
        // Turning layers 0..k-1 (or the far k) parts them from the rest at cut k.
        cuts.add(Math.min(layers.length, n - layers.length));
      }
      for (let cut = 1; cut <= Math.floor(n / 2); cut += 1) expect(cuts.has(cut), `${n}x${n} cut ${cut}`).toBe(true);
    }
  });

  it("have a parity algorithm for each pair of wings, which changes those two pieces and nothing else", () => {
    for (const [n, layer] of [[5, 2], [6, 2], [6, 3], [7, 2], [7, 3]] as const) {
      const after = apply(solvedCube(n), wingParity(layer));
      expect(centresDone(after), `${n} ${layer}`).toBe(true);
      expect(edgesPaired(after), `${n} ${layer}`).toBe(11);
      expect(changed(solvedCube(n), after), `${n} ${layer}`).toBe(4);
      expect(isSolved(apply(after, wingParity(layer))), `${n} ${layer}`).toBe(true);
    }
    expect(sameCube(apply(solvedCube(7), wingParity(2)), apply(solvedCube(7), wingParity(3)))).toBe(false);
  });

  it("have, when even, the two cases of the 4x4 written for their own layers", () => {
    expect(parityAlgs(4)).toEqual({ flip: ALGS.flipParity, swap: ALGS.swapParity });
    const six = parityAlgs(6);
    for (const alg of [six.flip, six.swap]) {
      const after = apply(solvedCube(6), alg);
      // Still a 3x3 in every way, yet not solved: a whole edge is flipped, or two whole edges have changed places.
      expect(reduced(after)).toBe(true);
      expect(isSolved(after)).toBe(false);
      expect(isSolved(apply(after, alg))).toBe(true);
    }
    expect(changed(solvedCube(6), apply(solvedCube(6), six.flip))).toBe(8);
    expect(changed(solvedCube(6), apply(solvedCube(6), six.swap))).toBe(8);
    // The 4x4's own algorithms, said on a 6x6, are not these: they turn one inner layer of the two.
    expect(reduced(apply(solvedCube(6), ALGS.flipParity))).toBe(false);
  });

  it("are solved by the coach once their centres and edges are built, parity and all", () => {
    const random = seeded(21);
    for (const n of BIG) {
      const parity = parityAlgs(n);
      for (let i = 0; i < 8; i += 1) {
        // An even cube may be handed over with either case, or both; an odd one never has them.
        const cases = n % 2 === 0 ? [i % 2 === 1 ? parity.flip : "", i % 4 >= 2 ? parity.swap : ""].join(" ") : "";
        const cube = apply(solvedCube(n), `${cases} ${scramble(3, random, 20)}`);
        expect(reduced(cube), `${n}`).toBe(true);
        const steps = plan(cube);
        expect(solves(cube, steps.flatMap((step) => step.moves)), `${n} #${i}`).toBe(true);
        const named = steps.map((step) => step.stage);
        if (n % 2 === 1) expect(named.some((stage) => stage.endsWith("Parity")), `${n} #${i}`).toBe(false);
        if (n === 6 && i % 2 === 1) expect(named, `${n} #${i}`).toContain("flipParity");
      }
      // Before that the coach names the stage and shows no turns.
      expect(plan(apply(solvedCube(n), "Rw U 2R"))).toEqual([{ stage: "build", moves: [] }]);
    }
  });

  it("have a button for every turn a lesson or an examination asks for", () => {
    const check = (size: number, alg: string, where: string) => {
      const other = exoticOf(size);
      if (other) {
        // A puzzle that is not a cube: every press of every move is a key on one of its pads (or a turn of the whole puzzle).
        const keys = other.pads.flatMap((pad) => pad.keys.map((key) => key.move));
        for (const asked of tokens(alg)) for (const press of other.presses(asked)) expect(other.isSpin(press) || keys.includes(press), `${where}: no button for ${press}`).toBe(true);
        return;
      }
      for (const asked of tokens(alg)) {
        if ("xyz".includes(asked[0])) continue;
        const move = onPad(asked)!;
        const depth = depthOf(move);
        expect(depthsOf(size), `${where}: no pad for ${move}`).toContain(depth);
        if (depth === "middle") continue;
        const side = /[URFDLB]/.exec(move)![0];
        // A half turn is two presses of the same button.
        expect(written(side, depth, move.endsWith("'")), where).toBe(move.replace(/2'?$/, ""));
      }
    };
    for (const lesson of LESSONS) lesson.steps.forEach((step, index) => check(lesson.size, step.alg, `${lesson.id} step ${index + 1}`));
    for (const exam of EXAMS) exam.tasks.forEach((task, index) => task.kind !== "solve" && check(exam.size, task.alg, `${exam.id} task ${index + 1}`));
    expect(depthsOf(7)).toEqual(["outer", "wide", "wide3", "inner", "inner3", "inner4", "range3"]);
    expect(depthsOf(4)).toEqual(["outer", "wide", "inner"]);
  });
});

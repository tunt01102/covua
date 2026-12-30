import { describe, expect, it } from "vitest";

import { F, L, R, U, apply, geometry, invert, isSolved, parseMove, sameCube, scramble, seeded, solvedCube, stickerAt, times, tokens } from "../../../cube/model";

const SIZES = [2, 3, 4, 5, 6, 7];
const colours = (n: number, alg: string, face: number, cells: [number, number][]): number[] => {
  const cube = apply(solvedCube(n), alg);
  return cells.map(([row, col]) => cube.s[stickerAt(n, face, row, col)]);
};

describe("the cube's moves", () => {
  it("has the right pieces", () => {
    const count = (n: number, kind: string) => geometry(n).pieces.filter((piece) => piece.kind === kind).length;
    expect([count(2, "corner"), count(2, "edge"), count(2, "centre")]).toEqual([8, 0, 0]);
    expect([count(3, "corner"), count(3, "edge"), count(3, "centre")]).toEqual([8, 12, 6]);
    expect([count(4, "corner"), count(4, "edge"), count(4, "centre")]).toEqual([8, 24, 24]);
  });

  it("turns each side the way the notation says", () => {
    // R: the front goes up. U: the front goes left. F: the top goes right.
    expect(colours(3, "R", U, [[0, 2], [1, 2], [2, 2]])).toEqual([F, F, F]);
    expect(colours(3, "R", U, [[0, 0], [1, 1]])).toEqual([U, U]);
    expect(colours(3, "U", L, [[0, 0], [0, 1], [0, 2]])).toEqual([F, F, F]);
    expect(colours(3, "U", F, [[0, 0], [0, 2]])).toEqual([R, R]);
    expect(colours(3, "F", R, [[0, 0], [1, 0], [2, 0]])).toEqual([U, U, U]);
    expect(colours(3, "F", U, [[2, 0], [2, 2]])).toEqual([L, L]);
    expect(colours(3, "L", F, [[0, 0], [2, 0]])).toEqual([U, U]);
    expect(colours(3, "D", R, [[2, 0], [2, 2]])).toEqual([F, F]);
    expect(colours(3, "B", L, [[0, 0], [2, 0]])).toEqual([U, U]);
  });

  it("comes back after four turns of anything, on every size", () => {
    for (const n of SIZES) {
      const moves = ["U", "D", "R", "L", "F", "B", "x", "y", "z", ...(n > 2 ? ["M", "E", "S", "Rw", "Uw", "Fw", "Lw", "Dw", "Bw", "r", "u", "2R"] : [])];
      for (const move of moves) {
        expect(isSolved(apply(solvedCube(n), move)) && !"xyz".includes(move), `${n} ${move}`).toBe(false);
        expect(sameCube(apply(solvedCube(n), times(move, 4)), solvedCube(n)), `${n} ${move}`).toBe(true);
        expect(sameCube(apply(solvedCube(n), `${move} ${move}`), apply(solvedCube(n), `${move}2`)), `${n} ${move}2`).toBe(true);
        expect(sameCube(apply(solvedCube(n), `${move} ${move}'`), solvedCube(n)), `${n} ${move}'`).toBe(true);
      }
    }
  });

  it("knows the orders of well-known sequences", () => {
    for (const n of SIZES) expect(sameCube(apply(solvedCube(n), times("R U R' U'", 6)), solvedCube(n))).toBe(true);
    expect(sameCube(apply(solvedCube(3), times("R U R' U'", 3)), solvedCube(3))).toBe(false);
    expect(sameCube(apply(solvedCube(3), times("R U", 105)), solvedCube(3))).toBe(true);
    expect(sameCube(apply(solvedCube(3), times("R U", 35)), solvedCube(3))).toBe(false);
    expect(sameCube(apply(solvedCube(2), times("R U", 15)), solvedCube(2))).toBe(true);
    expect(sameCube(apply(solvedCube(3), times("R U R' U R U2 R'", 6)), solvedCube(3))).toBe(true);
  });

  it("relates slices, wide turns and whole-cube turns as the notation defines them", () => {
    const same = (n: number, a: string, b: string) => expect(sameCube(apply(solvedCube(n), a), apply(solvedCube(n), b)), `${a} = ${b}`).toBe(true);
    same(3, "x", "R M' L'");
    same(3, "y", "U E' D'");
    same(3, "z", "F S B'");
    same(3, "r", "R M'");
    same(3, "Rw", "r");
    same(3, "f", "F S");
    same(4, "Rw", "R 2R");
    same(4, "x", "Rw Lw'");
    same(4, "y", "Uw Dw'");
    same(4, "3Rw", "x L");
    same(2, "x", "R L'");
    same(3, "x2 y2", "z2");
  });

  it("undoes any algorithm with its inverse", () => {
    const random = seeded(7);
    for (const n of SIZES) {
      for (let i = 0; i < 20; i += 1) {
        const alg = scramble(n, random);
        expect(isSolved(apply(solvedCube(n), alg))).toBe(false);
        expect(sameCube(apply(solvedCube(n), `${alg} ${invert(alg)}`), solvedCube(n))).toBe(true);
      }
    }
    expect(invert("R U2 F' Rw x")).toBe("x' Rw' F U2 R'");
  });

  it("carries the frame of a 2x2 with whole-cube turns only", () => {
    expect([...apply(solvedCube(2), "R U F").frame]).toEqual([0, 1, 2, 3, 4, 5]);
    expect([...apply(solvedCube(2), "y").frame]).toEqual([...apply(solvedCube(3), "y").s.filter((_, i) => i % 9 === 4)]);
    expect([...apply(solvedCube(4), "x z'").frame]).toEqual([...apply(solvedCube(3), "x z'").s.filter((_, i) => i % 9 === 4)]);
  });

  it("refuses what is not a move", () => {
    for (const bad of ["Q", "R3", "2x", "Mw", "R''"]) expect(parseMove(3, bad), bad).toBeNull();
    expect(parseMove(2, "Rw")).toBeNull();
    expect(parseMove(2, "M")).toBeNull();
    expect(parseMove(3, "3R")).not.toBeNull();
    expect(parseMove(3, "4R")).toBeNull();
    expect(tokens("(R U R' U') x2  [F]")).toEqual(["R", "U", "R'", "U'", "x2", "F"]);
  });

  it("writes scrambles of the asked length that never turn one side twice running", () => {
    const random = seeded(3);
    for (const n of SIZES) {
      const moves = tokens(scramble(n, random));
      expect(moves.length).toBe({ 2: 11, 3: 22, 4: 40, 5: 60, 6: 80, 7: 100 }[n]);
      moves.forEach((move, i) => i > 0 && expect(move.replace(/2?'?$/, "")).not.toBe(moves[i - 1].replace(/2?'?$/, "")));
    }
  });
});

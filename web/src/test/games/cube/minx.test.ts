import { describe, expect, it } from "vitest";

import { MEGAMINX } from "../../../cube/exotic/kit";
import { MINX, MINX_ALGS, MINX_FACES, PER_FACE, minxApply, minxCarried, minxEffect, minxFacts, minxGeometry, minxInverse, minxPerm } from "../../../cube/exotic/minx";
import type { Cube } from "../../../cube/model";

const FACES = [...MINX_FACES] as string[];
const AMOUNTS = ["", "'", "2", "2'"];
const face = (name: string): number => FACES.indexOf(name);
const done = (moves: string): Cube => minxApply(MINX.solved(), moves);
const same = (a: string, b: string) => expect([...done(a).s], `${a} = ${b}`).toEqual([...done(b).s]);
const dot = (a: readonly number[], b: readonly number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const adjacent = (a: string, b: string): boolean => minxGeometry().neighbours[face(a)].includes(face(b));
/** The colours a face shows on the stickers that some other face's turn carries: its strip beside that face. */
const strip = (cube: Cube, on: string, beside: string): number[] => minxGeometry().layers[face(beside)].filter((i) => Math.floor(i / PER_FACE) === face(on)).map((i) => cube.s[i]);

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("the megaminx: its shape", () => {
  const shape = minxGeometry();

  it("has twelve faces of eleven stickers, on 20 corners, 30 edges and 12 centres", () => {
    const cube = MINX.solved();
    expect(cube.n).toBe(MEGAMINX);
    expect(cube.s.length).toBe(132);
    expect(shape.polygons.length).toBe(132);
    for (let f = 0; f < 12; f += 1) expect([...cube.s.slice(f * PER_FACE, (f + 1) * PER_FACE)]).toEqual(new Array(PER_FACE).fill(f));
    const count = (kind: string, size: number) => shape.pieces.filter((piece) => piece.kind === kind && piece.stickers.length === size).length;
    expect([count("corner", 3), count("edge", 2), count("centre", 1)]).toEqual([20, 30, 12]);
    // A centre has five sides, an edge and a corner four; every sticker lies flat on its face.
    shape.polygons.forEach((polygon, i) => {
      expect(polygon.length).toBe(i % PER_FACE === 0 ? 5 : 4);
      for (const point of polygon) expect(dot(point, shape.normals[Math.floor(i / PER_FACE)])).toBeCloseTo(1, 9);
    });
  });

  it("is held the right way round: U up, F toward the viewer, R on the right, L on the left", () => {
    const n = (name: string) => shape.normals[face(name)];
    expect(n("U")[1]).toBeCloseTo(1, 9);
    expect(n("D")[1]).toBeCloseTo(-1, 9);
    expect(n("F")[0]).toBeCloseTo(0, 9);
    expect(n("F")[2]).toBeGreaterThan(0.5);
    expect(n("R")[0]).toBeGreaterThan(0.5);
    expect(n("L")[0]).toBeLessThan(-0.5);
    expect(n("BR")[0]).toBeGreaterThan(0);
    expect(n("BR")[2]).toBeLessThan(0);
    expect(n("BL")[0]).toBeLessThan(0);
    expect(n("BL")[2]).toBeLessThan(0);
    expect(n("B")[2]).toBeLessThan(-0.5);
    for (const upper of ["F", "R", "BR", "BL", "L"]) expect(n(upper)[1]).toBeGreaterThan(0);
    for (const lower of ["B", "DR", "DL", "DBR", "DBL"]) expect(n(lower)[1]).toBeLessThan(0);
    // Round the top, clockwise seen from above; round the front, clockwise seen from the front.
    expect(shape.neighbours[face("U")].map((f) => FACES[f])).toEqual(["F", "L", "BL", "BR", "R"]);
    expect(shape.neighbours[face("F")].map((f) => FACES[f])).toEqual(["U", "R", "DR", "DL", "L"]);
  });

  it("has every named face opposite and beside the ones its name says", () => {
    const opposite: [string, string][] = [["U", "D"], ["F", "B"], ["R", "DBL"], ["L", "DBR"], ["BR", "DL"], ["BL", "DR"]];
    for (const [a, b] of opposite) {
      expect(dot(shape.normals[face(a)], shape.normals[face(b)]), `${a} opposite ${b}`).toBeCloseTo(-1, 9);
      expect(face(b)).toBe((face(a) + 6) % 12);
      expect(adjacent(a, b)).toBe(false);
    }
    for (const neighbours of shape.neighbours) expect(neighbours.length).toBe(5);
    const beside: Record<string, string[]> = {
      U: ["F", "R", "BR", "BL", "L"],
      F: ["U", "R", "L", "DR", "DL"],
      R: ["U", "F", "BR", "DR", "DBR"],
      L: ["U", "F", "BL", "DL", "DBL"],
      DR: ["F", "R", "DL", "DBR", "D"],
      DL: ["F", "L", "DR", "DBL", "D"],
      DBR: ["R", "BR", "DR", "B", "D"],
      DBL: ["L", "BL", "DL", "B", "D"],
      B: ["BR", "BL", "DBR", "DBL", "D"],
      D: ["DR", "DL", "DBR", "DBL", "B"],
    };
    for (const [name, others] of Object.entries(beside)) expect([...shape.neighbours[face(name)]].sort((a, b) => a - b), name).toEqual(others.map(face).sort((a, b) => a - b));
    expect(adjacent("DR", "U")).toBe(false);
  });

  it("gives each face a layer of 26: its own eleven and three from each neighbour", () => {
    FACES.forEach((name, f) => {
      const layer = shape.layers[f];
      expect(layer.length).toBe(26);
      const perFace = new Map<number, number>();
      for (const i of layer) perFace.set(Math.floor(i / PER_FACE), (perFace.get(Math.floor(i / PER_FACE)) ?? 0) + 1);
      expect(perFace.get(f), name).toBe(11);
      for (const other of shape.neighbours[f]) expect(perFace.get(other), name).toBe(3);
      // The layer is whole pieces: one centre, five edges, five corners.
      const pieces = new Set(layer.map((i) => shape.pieceOf[i]));
      expect(pieces.size).toBe(11);
      for (const piece of pieces) for (const i of shape.pieces[piece].stickers) expect(layer).toContain(i);
      for (const i of layer) expect(dot(shape.centroids[i], shape.normals[f])).toBeGreaterThan(shape.cut);
    });
  });
});

describe("the megaminx: its moves", () => {
  it("knows a move when it reads one", () => {
    for (const name of [...FACES, "y"]) for (const amount of AMOUNTS) expect(MINX.isMove(name + amount), name + amount).toBe(true);
    for (const junk of ["", "X", "R3", "R''", "r", "Rw", "DB", "BRR", "R 2", "x", "U2''"]) expect(MINX.isMove(junk), junk).toBe(false);
    expect(MINX.turn(MINX.solved(), "X")).toBeNull();
    expect(() => minxApply(MINX.solved(), "R Q")).toThrow();
  });

  it("turns a face as five rings of five, leaving its centre and the cube it was given alone", () => {
    for (const name of FACES) {
      const perm = minxPerm(name)!;
      expect(new Set(perm).size).toBe(132);
      const moved = [...perm].map((to, i) => (to === i ? -1 : i)).filter((i) => i >= 0);
      expect(moved.length, name).toBe(25);
      expect([...moved, face(name) * PER_FACE].sort((a, b) => a - b)).toEqual(minxCarried(name));
      for (const i of moved) {
        let at = i, steps = 0;
        do { at = perm[at]; steps += 1; } while (at !== i);
        expect(steps).toBe(5);
      }
      // On a solved puzzle the face's own stickers look the same: only the fifteen round it change colour.
      const before = MINX.solved();
      const after = MINX.turn(before, name)!;
      expect(before.s.every((colour, i) => colour === Math.floor(i / PER_FACE))).toBe(true);
      expect(after.s.filter((colour, i) => colour !== before.s[i]).length, name).toBe(15);
      expect(MINX.isSolved(after)).toBe(false);
    }
  });

  it("comes back after five turns, undoes with ', and doubles with 2", () => {
    for (const name of FACES) {
      same(`${name} ${name} ${name} ${name} ${name}`, "");
      same(`${name} ${name}'`, "");
      same(`${name}2`, `${name} ${name}`);
      same(`${name}2'`, `${name}' ${name}'`);
      same(`${name}2 ${name}2'`, "");
      same(`${name}2`, `${name}' ${name}' ${name}'`);
    }
  });

  it("turns clockwise as seen from outside the face: U carries F's strip to L, and R's to F", () => {
    const after = done("U");
    expect(strip(after, "L", "U")).toEqual([face("F"), face("F"), face("F")]);
    expect(strip(after, "F", "U")).toEqual([face("R"), face("R"), face("R")]);
    expect(strip(after, "R", "U")).toEqual([face("BR"), face("BR"), face("BR")]);
    // Seen from the front, clockwise takes the top to the right: F carries U's strip to R, and L's up to U.
    const front = done("F");
    expect(strip(front, "R", "F")).toEqual([face("U"), face("U"), face("U")]);
    expect(strip(front, "U", "F")).toEqual([face("L"), face("L"), face("L")]);
    // And from the right: R carries U's strip back to BR, and F's up to U.
    const right = done("R");
    expect(strip(right, "BR", "R")).toEqual([face("U"), face("U"), face("U")]);
    expect(strip(right, "U", "R")).toEqual([face("F"), face("F"), face("F")]);
    // Underneath it is clockwise seen from below, so from the front it goes the other way to U: D carries DL's strip to DR.
    expect(strip(done("D"), "DR", "D")).toEqual([face("DL"), face("DL"), face("DL")]);
  });

  it("lets opposite faces, and any two faces that do not touch, turn in either order", () => {
    for (let f = 0; f < 6; f += 1) same(`${FACES[f]} ${FACES[f + 6]}`, `${FACES[f + 6]} ${FACES[f]}`);
    for (const a of FACES) for (const b of FACES) if (a !== b && !adjacent(a, b)) same(`${a} ${b}2'`, `${b}2' ${a}`);
    expect([...done("R F").s]).not.toEqual([...done("F R").s]);
  });

  it("spins whole with y, the way U turns, and stays solved", () => {
    expect(MINX.isSpin("y") && MINX.isSpin("y'") && MINX.isSpin("y2")).toBe(true);
    for (const name of FACES) expect(MINX.isSpin(name)).toBe(false);
    same("y y y y y", "");
    same("y y'", "");
    same("y2", "y y");
    const spun = done("y");
    expect(MINX.isSolved(spun)).toBe(true);
    expect(MINX.standing(spun).en).toBe("Solved!");
    expect(minxFacts(spun)).toMatchObject({ sidesDone: 12, lowerDone: true });
    // The F colour goes to where L is, and R's comes to the front; the top and bottom stay.
    const colourOn = (name: string) => spun.s[face(name) * PER_FACE];
    expect([colourOn("U"), colourOn("D"), colourOn("L"), colourOn("F"), colourOn("R"), colourOn("DL"), colourOn("B")].map((c) => FACES[c])).toEqual(["U", "D", "F", "R", "BR", "DR", "DBL"]);
    // So after y the front holds what was on the right: y F y' is R, and so on round the ring.
    same("y F y'", "R");
    same("y R y'", "BR");
    same("y L y'", "F");
    same("y U y'", "U");
    same("y DR y'", "DBR");
    same("y' F y", "L");
  });

  it("writes presses and inverses", () => {
    expect(MINX.presses("R2")).toEqual(["R", "R"]);
    expect(MINX.presses("R2'")).toEqual(["R'", "R'"]);
    expect(MINX.presses("DBL2'")).toEqual(["DBL'", "DBL'"]);
    expect(MINX.presses("BR")).toEqual(["BR"]);
    expect(MINX.presses("U'")).toEqual(["U'"]);
    expect(MINX.presses("y2")).toEqual(["y", "y"]);
    expect([MINX.invertMove("R"), MINX.invertMove("R'"), MINX.invertMove("R2"), MINX.invertMove("R2'"), MINX.invertMove("y")]).toEqual(["R'", "R", "R2'", "R2", "y'"]);
    expect(MINX.written("DBR2'")).toBe("DBR2'");
    for (const name of [...FACES, "y"]) {
      for (const amount of AMOUNTS) {
        const move = name + amount;
        same(`${move} ${MINX.invertMove(move)}`, "");
        same(move, MINX.presses(move).join(" "));
        expect(MINX.invertMove(MINX.invertMove(move))).toBe(move);
      }
    }
    const mixed = MINX.scramble(seeded(11), 80);
    same(`${mixed} ${minxInverse(mixed)}`, "");
    same(`${mixed} ${mixed.split(" ").reverse().map((move) => MINX.invertMove(move)).join(" ")}`, "");
  });

  it("scrambles the same way from the same seed, never one face twice running, and well", () => {
    const shape = minxGeometry();
    for (let seed = 1; seed <= 20; seed += 1) {
      const text = MINX.scramble(seeded(seed));
      expect(text).toBe(MINX.scramble(seeded(seed)));
      const moves = text.split(" ");
      expect(moves.length).toBe(60);
      for (const move of moves) expect(MINX.isMove(move) && !MINX.isSpin(move), move).toBe(true);
      const faces = moves.map((move) => move.replace(/2?'?$/, ""));
      faces.forEach((name, i) => expect(i > 0 && name === faces[i - 1]).toBe(false));
      const cube = done(text);
      expect(MINX.isSolved(cube)).toBe(false);
      expect(minxFacts(cube).sidesDone).toBeLessThan(3);
      // Still a real megaminx: eleven stickers of each colour, and every piece wears the colours of faces that meet.
      for (let colour = 0; colour < 12; colour += 1) expect(cube.s.filter((c) => c === colour).length).toBe(PER_FACE);
      for (const piece of shape.pieces) {
        const colours = piece.stickers.map((i) => cube.s[i]);
        expect(new Set(colours).size).toBe(colours.length);
        for (const a of colours) for (const b of colours) if (a !== b) expect(shape.neighbours[a]).toContain(b);
      }
    }
    expect(MINX.scramble(seeded(1))).not.toBe(MINX.scramble(seeded(2)));
    expect(MINX.scramble(seeded(3), 7).split(" ").length).toBe(7);
    expect(new Set(MINX.scramble(seeded(5), 400).split(" ")).size).toBe(48);
  });

  it("has a button for each of the 24 single presses, in two pads", () => {
    expect(MINX.pads.map((pad) => pad.id)).toEqual(["upper", "lower"]);
    expect(MINX.pads[0].keys.map((key) => key.move)).toEqual(["U", "U'", "F", "F'", "R", "R'", "L", "L'", "BR", "BR'", "BL", "BL'"]);
    expect(MINX.pads[1].keys.map((key) => key.move)).toEqual(["D", "D'", "DR", "DR'", "DL", "DL'", "DBR", "DBR'", "DBL", "DBL'", "B", "B'"]);
    const keys = MINX.pads.flatMap((pad) => pad.keys);
    expect(new Set(keys.map((key) => key.move))).toEqual(new Set(FACES.flatMap((name) => [name, `${name}'`])));
    for (const key of keys) {
      expect(MINX.isMove(key.move) && !MINX.isSpin(key.move)).toBe(true);
      expect(MINX.presses(key.move)).toEqual([key.move]);
      expect(key.label).toBe(key.move);
      expect(key.hint.vi.length > 0 && key.hint.en.length > 0).toBe(true);
    }
    for (const name of FACES) for (const amount of AMOUNTS) for (const press of MINX.presses(name + amount)) expect(keys.some((key) => key.move === press)).toBe(true);
    expect(keys.find((key) => key.move === "R'")!.hint).toEqual({ vi: "Phải trước", en: "Front right" });
  });
});

describe("the megaminx: where a solve stands", () => {
  it("counts the sides done and knows when only the last layer is left", () => {
    expect(MINX.isSolved(MINX.solved())).toBe(true);
    expect(MINX.standing(MINX.solved())).toEqual({ vi: "Hoàn thành!", en: "Solved!" });
    expect(minxFacts(MINX.solved())).toEqual({ sidesDone: 12, lowerDone: true, starEdges: 5, topCorners: 5, edgesHome: 5, cornersHome: 5 });
    // A turn of the top leaves whole the top and the six faces it does not touch, and the lower part home.
    expect(minxFacts(done("U"))).toEqual({ sidesDone: 7, lowerDone: true, starEdges: 5, topCorners: 5, edgesHome: 0, cornersHome: 0 });
    expect(MINX.standing(done("U"))).toEqual({ vi: "Mặt đã xong: 7/12", en: "Sides done: 7/12" });
    // R likewise: itself and L, BL, DL, DBL, B, D.
    expect(minxFacts(done("R"))).toMatchObject({ sidesDone: 7, lowerDone: false, starEdges: 4, topCorners: 3 });
    for (const name of FACES.slice(1)) expect(minxFacts(done(name)).lowerDone, name).toBe(false);
  });
});

describe("the megaminx: last-layer algorithms, measured", () => {
  const A = "R' DR' R DR";
  const times = (alg: string, n: number): string => new Array(n).fill(alg).join(" ");

  /** The upper-ring faces whose edge with U does not show U's centre colour upward. */
  const starOff = (cube: Cube): string[] => {
    const shape = minxGeometry();
    const off: string[] = [];
    for (let k = 1; k <= 5; k += 1) {
      if (cube.s[k] === cube.s[0]) continue;
      const other = shape.pieces[shape.pieceOf[k]].stickers.find((i) => i !== k)!;
      off.push(FACES[Math.floor(other / PER_FACE)]);
    }
    return off.sort();
  };

  it("star: keeps the lower part, takes two star stickers off a solved top, and makes the star from the pattern its undoing leaves", () => {
    expect(MINX_ALGS.star).toBe("F R U R' U' F'");
    expect(minxEffect(MINX_ALGS.star)).toEqual({ lowerKept: true, edgesMoved: 3, edgesFlipped: 0, cornersMoved: 4, cornersTwisted: 0, topWrong: 4, starWrong: 2, topCornersWrong: 2, order: 6 });
    expect(starOff(done(MINX_ALGS.star))).toEqual(["F", "R"]);
    // Undone, it is F U R U' R' F', which leaves the wrong pair at U-F and U-BR: from there one go of the star algorithm makes the star.
    expect(minxInverse(MINX_ALGS.star)).toBe("F U R U' R' F'");
    expect(minxEffect("F U R U' R' F'")).toMatchObject({ lowerKept: true, edgesMoved: 3, cornersMoved: 4, starWrong: 2, topCornersWrong: 2, order: 6 });
    expect(starOff(done("F U R U' R' F'"))).toEqual(["BR", "F"]);
    expect(minxFacts(done(`F U R U' R' F' ${MINX_ALGS.star}`)).starEdges).toBe(5);
  });

  it("edges3: cycles three U edges and nothing else", () => {
    expect(minxEffect(MINX_ALGS.edges3)).toEqual({ lowerKept: true, edgesMoved: 3, edgesFlipped: 0, cornersMoved: 0, cornersTwisted: 0, topWrong: 0, starWrong: 0, topCornersWrong: 0, order: 3 });
    expect(done(MINX_ALGS.edges3).s.filter((colour, i) => colour !== Math.floor(i / PER_FACE)).length).toBe(3);
    // The edge at U-R goes to U-BR, that one to U-BL, and that one to U-R: R's top edge sticker shows BL, BL's shows BR, BR's shows R.
    const after = done(MINX_ALGS.edges3);
    const sideEdge = (name: string): number => minxGeometry().layers[0].filter((i) => Math.floor(i / PER_FACE) === face(name) && i % PER_FACE <= 5).map((i) => after.s[i])[0];
    expect([sideEdge("R"), sideEdge("BL"), sideEdge("BR"), sideEdge("F"), sideEdge("L")].map((c) => FACES[c])).toEqual(["BL", "BR", "R", "F", "L"]);
  });

  it("corners3: cycles three U corners and nothing else, twisting them as they go", () => {
    expect(minxEffect(MINX_ALGS.corners3)).toEqual({ lowerKept: true, edgesMoved: 0, edgesFlipped: 0, cornersMoved: 3, cornersTwisted: 0, topWrong: 3, starWrong: 0, topCornersWrong: 3, order: 3 });
    expect(minxFacts(done(MINX_ALGS.corners3))).toMatchObject({ lowerDone: true, starEdges: 5, edgesHome: 5, cornersHome: 2 });
    // The corners left alone are the two on R's top rim.
    const after = done(MINX_ALGS.corners3);
    const touched = new Set([...after.s].map((colour, i) => (colour === Math.floor(i / PER_FACE) ? "" : FACES[Math.floor(i / PER_FACE)])).filter(Boolean));
    expect([...touched].sort()).toEqual(["BL", "BR", "F", "L", "U"]);
    // Other short cycles of three corners twist them too: none of these keeps all three U stickers on top.
    for (const other of ["F U' BR' U F' U' BR U", "F R BR R' F' R BR' R'", "U R U2 R U2' R2' U' R2 U2' R' U2 R'"]) {
      const effect = minxEffect(other);
      expect(effect).toMatchObject({ lowerKept: true, edgesMoved: 0, cornersMoved: 3, cornersTwisted: 0, starWrong: 0, order: 3 });
      expect(effect.topCornersWrong).toBeGreaterThan(0);
    }
  });

  it("twist: twists two U corners where they stand and nothing else", () => {
    expect(minxEffect(MINX_ALGS.twist)).toEqual({ lowerKept: true, edgesMoved: 0, edgesFlipped: 0, cornersMoved: 0, cornersTwisted: 2, topWrong: 2, starWrong: 0, topCornersWrong: 2, order: 3 });
    same(MINX_ALGS.twist, `${minxInverse(times(A, 2))} U ${times(A, 2)} U'`);
    same(MINX_ALGS.twist, `${times(A, 4)} U ${times(A, 2)} U'`);
    // The two are the corners on R's top rim: U-F-R and U-R-BR. Six stickers change, on U, F, R and BR.
    const after = done(MINX_ALGS.twist);
    const changed = [...after.s].map((colour, i) => (colour === Math.floor(i / PER_FACE) ? -1 : i)).filter((i) => i >= 0);
    expect(changed.length).toBe(6);
    expect([...new Set(changed.map((i) => FACES[Math.floor(i / PER_FACE)]))].sort()).toEqual(["BR", "F", "R", "U"]);
  });

  it("the four-move twister R' DR' R DR: six times is nothing, twice twists the U-F-R corner but upsets the lower part until the six are done", () => {
    expect(minxEffect(A)).toMatchObject({ lowerKept: false, edgesMoved: 0, cornersMoved: 1, cornersTwisted: 0, order: 6 });
    expect(minxEffect(times(A, 2))).toMatchObject({ lowerKept: false, edgesMoved: 0, edgesFlipped: 0, cornersMoved: 0, cornersTwisted: 1, topWrong: 1, order: 3 });
    expect(minxEffect(times(A, 4))).toMatchObject({ lowerKept: false, cornersMoved: 0, cornersTwisted: 1, topWrong: 1, order: 3 });
    same(times(A, 6), "");
    // Whatever it does to the top, it does to one corner only: every other U-layer sticker stays.
    for (let n = 1; n <= 5; n += 1) expect(minxFacts(done(times(A, n)))).toMatchObject({ starEdges: 5, topCorners: 4, edgesHome: 5, cornersHome: 4 });
  });

  it("what the cube's well-known algorithms do here", () => {
    const facts = (alg: string) => {
      const { lowerKept, edgesMoved, edgesFlipped, cornersMoved, cornersTwisted, starWrong, topCornersWrong, order } = minxEffect(alg);
      return [lowerKept, edgesMoved, edgesFlipped, cornersMoved, cornersTwisted, starWrong, topCornersWrong, order];
    };
    // [lower kept, edges moved, edges flipped in place, corners moved, corners twisted in place, star stickers off, top corner stickers off, order]
    expect(facts("R U R' U R U2' R'")).toEqual([true, 3, 0, 4, 0, 0, 3, 6]);
    expect(facts("R U2 R' U' R U' R'")).toEqual([true, 3, 0, 4, 0, 0, 3, 6]);
    // With U2 the other way it is not an algorithm at all here: the lower part breaks.
    expect(facts("R U R' U R U2 R'")).toEqual([false, 5, 0, 4, 1, 1, 4, 60]);
    expect(facts("R U R' U'")).toEqual([false, 2, 0, 3, 0, 1, 2, 6]);
    // R and L do not touch on a megaminx, so the cube's corner cycle written with single U turns does nothing whatever.
    same("U R U' L' U R' U' L", "");
    expect(facts("R U R' F' R U R' U' R' F R2 U' R'")).toEqual([true, 3, 0, 3, 0, 0, 0, 3]);
    expect(facts("L' U2 R U2' L U2 R'")).toEqual([true, 5, 0, 4, 1, 0, 3, 30]);
    // The sune made longer: three edges round, four corners twisted where they stand.
    expect(facts("R U R' U R U' R' U R U2' R'")).toEqual([true, 3, 0, 0, 4, 0, 4, 3]);
    expect(facts("R2 U2' R2' U' R2 U2' R2' U2'")).toEqual([true, 3, 0, 3, 0, 0, 0, 3]);
  });
});

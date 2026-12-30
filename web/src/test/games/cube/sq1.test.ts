import { describe, expect, it } from "vitest";

import { SQUARE1 } from "../../../cube/exotic/kit";
import { SQ1, SQ1_ALGS, SQ1_SHAPES, sq1Apply, sq1Facts, sq1Inverse, sq1Pieces } from "../../../cube/exotic/sq1";
import type { Cube } from "../../../cube/model";

const start = (): Cube => SQ1.solved();
const done = (alg: string): Cube => {
  const cube = sq1Apply(start(), alg);
  if (!cube) throw new Error(`a slash of "${alg}" is blocked`);
  return cube;
};
const same = (a: Cube, b: Cube): boolean => a.s.length === b.s.length && a.s.every((byte, i) => byte === b.s[i]);
const slashes = (alg: string): number => alg.split(" ").filter((move) => move === "/").length;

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

const PLACES = ["R", "BR", "B", "BL", "L", "FL", "F", "FR"];
const homeName = (id: number): string => (id < 8 ? "U" : "D") + PLACES[id % 8];

/**
 * Where the pieces of a lined-up cube shape have gone, as cycles: "UR>UB>UL"
 * says the piece from UR is now at UB, the one from UB at UL and the one from
 * UL at UR. Pieces at home are left out.
 */
function cycles(cube: Cube): string[] {
  expect(sq1Facts(cube).aligned, "a cube shape, lined up").toBe(true);
  const now = new Map<number, number>();
  for (const piece of sq1Pieces(cube)) if (piece.kind !== "half") now.set(piece.id, (piece.layer === 1 ? 0 : 8) + piece.angle / 45);
  const seen = new Set<number>();
  const out: string[] = [];
  for (let id = 0; id < 16; id += 1) {
    if (seen.has(id) || now.get(id) === id) continue;
    const cycle: number[] = [];
    for (let at = id; !seen.has(at); at = now.get(at)!) {
      seen.add(at);
      cycle.push(at);
    }
    out.push(cycle.map(homeName).join(">"));
  }
  return out;
}

/** How many times over an algorithm comes back to the start. */
function order(alg: string): number {
  let cube = start();
  for (let count = 1; count <= 60; count += 1) {
    cube = sq1Apply(cube, alg)!;
    expect(cube, `${alg}, time ${count}`).not.toBeNull();
    if (same(cube, start())) return count;
  }
  return -1;
}

// ------------------------------------------------- the puzzle as wedges
// A second Square-1, made of angles only: every piece is a wedge with a middle
// and a half-width in degrees, and its coloured sides are directions measured
// from that middle. It knows nothing of the bytes of the real one.

interface Wedge {
  id: number;
  layer: number;
  middle: number;
  half: number;
  over: boolean;
  /** Each coloured side: how far round from the middle of the piece it faces, and its colour. */
  sides: { off: number; colour: number }[];
}

const turnOf = (degrees: number): number => ((degrees % 360) + 360) % 360;
/** The angle between two directions, 0 to 180. */
const apart = (a: number, b: number): number => Math.abs(turnOf(a - b + 180) - 180);
/** Right red, back blue, left orange, front green. */
const SIDE = [1, 5, 4, 2];

function wedges(): Wedge[] {
  const out: Wedge[] = [];
  for (const layer of [1, -1]) {
    for (let slot = 0; slot < 8; slot += 1) {
      const middle = slot * 45;
      const corner = slot % 2 === 1;
      const sides = corner ? [{ off: -45, colour: SIDE[(slot - 1) / 2] }, { off: 45, colour: SIDE[((slot + 1) / 2) % 4] }] : [{ off: 0, colour: SIDE[slot / 2] }];
      out.push({ id: (layer === 1 ? 0 : 8) + slot, layer, middle, half: corner ? 30 : 15, over: false, sides });
    }
  }
  return out;
}

/** One move on the wedges; false (and nothing done) when the slash would cut a piece. */
function moveWedges(pieces: Wedge[], middleOver: { right: boolean }, move: string): boolean {
  if (move === "/") {
    // The right half is everything within 90 degrees of the direction at -15.
    const side = pieces.map((piece) => {
      const from = apart(piece.middle, -15);
      return from + piece.half <= 90 + 1e-9 ? "right" : from - piece.half >= 90 - 1e-9 ? "left" : "cut";
    });
    if (side.includes("cut")) return false;
    pieces.forEach((piece, i) => {
      if (side[i] !== "right") return;
      // A half turn about the line at -15 degrees mirrors every direction in that line and turns the piece over.
      piece.middle = turnOf(-30 - piece.middle);
      piece.layer = -piece.layer;
      piece.over = !piece.over;
      for (const one of piece.sides) one.off = -one.off;
    });
    middleOver.right = !middleOver.right;
    return true;
  }
  const steps = Number(move.slice(1));
  // Clockwise seen from above is towards smaller angles; the bottom is counted from below.
  for (const piece of pieces) {
    if (move[0] === "T" && piece.layer === 1) piece.middle = turnOf(piece.middle - 30 * steps);
    if (move[0] === "B" && piece.layer === -1) piece.middle = turnOf(piece.middle + 30 * steps);
  }
  return true;
}

// ----------------------------------------------------------------- the tests

describe("the Square-1: its pieces", () => {
  it("is eighteen pieces: four corners and four edges above, the same below, two halves between", () => {
    const cube = start();
    expect(cube.n).toBe(SQUARE1);
    expect(SQ1.code).toBe(SQUARE1);
    expect(cube.s.length).toBe(18);
    expect(cube.frame.length).toBe(6);
    const pieces = sq1Pieces(cube);
    const count = (kind: string, layer: number) => pieces.filter((piece) => piece.kind === kind && piece.layer === layer).length;
    expect([count("corner", 1), count("edge", 1), count("half", 0), count("corner", -1), count("edge", -1)]).toEqual([4, 4, 2, 4, 4]);
    expect(pieces.filter((piece) => piece.kind === "edge").map((piece) => piece.angle)).toEqual([0, 90, 180, 270, 0, 90, 180, 270]);
    expect(pieces.filter((piece) => piece.kind === "corner").map((piece) => piece.angle)).toEqual([45, 135, 225, 315, 45, 135, 225, 315]);
    expect(pieces.every((piece) => !piece.flipped && piece.k === 0)).toBe(true);
  });

  it("is white above and yellow below, green in front, red on the right, blue behind, orange on the left", () => {
    const pieces = sq1Pieces(start());
    expect(pieces.filter((piece) => piece.layer === 1).every((piece) => piece.cap === 0)).toBe(true);
    expect(pieces.filter((piece) => piece.layer === -1).every((piece) => piece.cap === 3)).toBe(true);
    const at = (layer: number, angle: number) => pieces.find((piece) => piece.layer === layer && piece.angle === angle && piece.kind !== "half")!.sides;
    expect([at(1, 0), at(1, 90), at(1, 180), at(1, 270)]).toEqual([[1], [5], [4], [2]]);
    // A corner shows the side it leaves and then the side it comes to, going counter-clockwise.
    expect([at(1, 45), at(-1, 135), at(1, 225), at(-1, 315)]).toEqual([[1, 5], [5, 4], [4, 2], [2, 1]]);
    expect(pieces[16].sides).toEqual([5, 4, 2]);
    expect(pieces[17].sides).toEqual([2, 1, 5]);
  });
});

describe("the Square-1: its moves", () => {
  it("reads its own writing and nothing else", () => {
    for (const move of ["T1", "T-1", "T6", "T-5", "B3", "B-2", "/"]) expect(SQ1.isMove(move), move).toBe(true);
    for (const move of ["T0", "T7", "T-6", "B12", "T", "U", "R", "y", "//", "T1'", "t1", "(3,0)", "T+1", ""]) expect(SQ1.isMove(move), move).toBe(false);
    expect(SQ1.turn(start(), "R")).toBeNull();
    expect(SQ1.isSpin("y")).toBe(false);
    expect(SQ1.isSpin("T3")).toBe(false);
  });

  it("comes round: twelve steps of a layer, four quarter turns, two slashes", () => {
    for (const move of ["T1", "T-1", "B1", "B-1", "T5", "B-5"]) expect(same(done(new Array(12).fill(move).join(" ")), start()), move).toBe(true);
    for (const move of ["T3", "B3", "T-3"]) expect(same(done(new Array(4).fill(move).join(" ")), start()), move).toBe(true);
    expect(same(done("T6 T6"), start())).toBe(true);
    expect(same(done("/ /"), start())).toBe(true);
    expect(same(done("T1 / /"), done("T1"))).toBe(true);
    expect(same(done("T2 T-5"), done("T-3"))).toBe(true);
    expect(same(done("T1 B1"), done("B1 T1"))).toBe(true);
  });

  it("turns the top clockwise seen from above and the bottom clockwise seen from below", () => {
    const angles = (cube: Cube, layer: number) => sq1Pieces(cube).filter((piece) => piece.homeLayer === layer && piece.kind === "edge").map((piece) => piece.angle);
    // Seen from above, clockwise is towards smaller angles: the edge on the right (0) goes to the front (270).
    expect(angles(done("T1"), 1)).toEqual([330, 60, 150, 240]);
    expect(angles(done("T3"), 1)).toEqual([270, 0, 90, 180]);
    expect(angles(done("T3"), -1)).toEqual([0, 90, 180, 270]);
    expect(angles(done("B1"), -1)).toEqual([30, 120, 210, 300]);
    expect(angles(done("B3"), -1)).toEqual([90, 180, 270, 0]);
    expect(angles(done("B3"), 1)).toEqual([0, 90, 180, 270]);
  });

  it("slashes the solved cube, and is blocked exactly when a corner lies across the cut", () => {
    expect(sq1Facts(start()).slashOpen).toBe(true);
    expect(SQ1.turn(start(), "/")).not.toBeNull();
    const open = (layer: string) => [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].filter((steps) => SQ1.turn(done(`${layer}${steps}`), "/") !== null);
    // After T1 the slash is open (it is the first top-only turn that keeps the cube shape through a slash); after T-1 it is blocked.
    expect(open("T")).toEqual([-5, -3, -2, 1, 3, 4, 6]);
    expect(open("B")).toEqual([-4, -3, -1, 2, 3, 5, 6]);
    expect(SQ1.turn(done("T-1"), "/")).toBeNull();
    expect(SQ1.turn(done("T2"), "/")).toBeNull();
    expect(SQ1.turn(done("B1"), "/")).toBeNull();
    expect(sq1Facts(done("T-1")).slashOpen).toBe(false);
  });

  it("carries the right half over: four pieces of each layer change layers and turn upside down", () => {
    const pieces = sq1Pieces(done("/"));
    const over = pieces.filter((piece) => piece.flipped).map((piece) => piece.id);
    // From above: the right edge, the back-right corner, the front edge, the front-right corner; and the right half of the middle.
    expect(over).toEqual([0, 1, 6, 7, 8, 9, 14, 15, 17]);
    expect(pieces.filter((piece) => piece.flipped && piece.kind !== "half").every((piece) => piece.layer === -piece.homeLayer)).toBe(true);
    // The front edge of the top (270) lands under the back, at 60: where a corner belongs, so the shape is lost.
    expect([pieces[6].layer, pieces[6].angle]).toEqual([-1, 60]);
    expect([pieces[0].layer, pieces[0].angle]).toEqual([-1, 330]);
    expect([pieces[1].layer, pieces[1].angle, pieces[1].sides]).toEqual([-1, 285, [5, 1]]);
    expect(pieces[17].sides).toEqual([5, 1, 2]);
    expect(pieces[16].flipped).toBe(false);
  });

  it("can always turn a layer, and never changes the puzzle it is given", () => {
    const random = seeded(11);
    let cube = start();
    for (let i = 0; i < 400; i += 1) {
      const before = cube.s.slice();
      const steps = Math.floor(random() * 11) - 5 || 6;
      const move = random() < 0.3 ? "/" : `${random() < 0.5 ? "T" : "B"}${steps}`;
      const next = SQ1.turn(cube, move);
      expect([...cube.s]).toEqual([...before]);
      if (move !== "/") expect(next, `${move} at step ${i}`).not.toBeNull();
      if (next) {
        expect(next).not.toBe(cube);
        expect(next.s).not.toBe(cube.s);
        cube = next;
      }
    }
  });

  it("undoes every move with its inverse", () => {
    expect(["T3", "T-3", "T6", "B-2", "B5", "/"].map(SQ1.invertMove)).toEqual(["T-3", "T3", "T6", "B2", "B-5", "/"]);
    expect(sq1Inverse("T1 / T-3 B2 /")).toBe("/ B-2 T3 / T-1");
    for (let seed = 1; seed <= 40; seed += 1) {
      const alg = SQ1.scramble(seeded(seed));
      expect(same(done(`${alg} ${sq1Inverse(alg)}`), start()), alg).toBe(true);
    }
  });

  it("splits a written move into single presses, each of them on a button", () => {
    expect(SQ1.presses("T3")).toEqual(["T1", "T1", "T1"]);
    expect(SQ1.presses("T-2")).toEqual(["T-1", "T-1"]);
    expect(SQ1.presses("B6")).toEqual(["B1", "B1", "B1", "B1", "B1", "B1"]);
    expect(SQ1.presses("B-1")).toEqual(["B-1"]);
    expect(SQ1.presses("/")).toEqual(["/"]);
    const keys = SQ1.pads.flatMap((pad) => pad.keys.map((key) => key.move));
    expect(keys).toEqual(["T1", "T-1", "B1", "B-1", "/"]);
    expect(SQ1.pads[0].keys.map((key) => key.label)).toEqual(["(+1, 0)", "(−1, 0)", "(0, +1)", "(0, −1)", "/"]);
    for (const move of ["T5", "T-4", "B6", "B-3", "/"]) {
      for (const press of SQ1.presses(move)) expect(keys).toContain(press);
      // The presses are passed through places where the slash is blocked, and still arrive.
      expect(same(sq1Apply(start(), SQ1.presses(move))!, done(move)), move).toBe(true);
    }
  });

  it("is written for a reader as a pair of numbers", () => {
    expect(["T3", "B-2", "T-5", "B6", "/"].map(SQ1.written)).toEqual(["(3,0)", "(0,-2)", "(-5,0)", "(0,6)", "/"]);
    // No move holds a bracket or a comma: the school's reader of algorithms treats those as spaces.
    for (const key of SQ1.pads[0].keys) expect(key.move).not.toMatch(/[()[\],\s]/);
  });
});

describe("the Square-1: solved, and how far from it", () => {
  it("knows the start, and both layers gone round together, as solved; one layer alone is not", () => {
    expect(SQ1.isSolved(start())).toBe(true);
    // T3 and B-3 take both layers the same way round seen from above: every side is one colour on its two strips.
    for (const alg of ["T3 B-3", "T6 B6", "T-3 B3"]) expect(SQ1.isSolved(done(alg)), alg).toBe(true);
    for (const alg of ["T3", "B3", "T3 B3", "T6", "T1", "T1 B-1", "T6 B3"]) expect(SQ1.isSolved(done(alg)), alg).toBe(false);
    // A flipped middle is not solved, though every piece is at home.
    const middle = done(SQ1_ALGS.middle);
    expect(sq1Facts(middle)).toEqual({ square: true, aligned: true, slashOpen: true, cornersHome: 8, edgesHome: 8, middleFlat: false });
    expect(SQ1.isSolved(middle)).toBe(false);
    // The top and bottom layers changed over (yellow on top) have whole sides too, and are not solved.
    const over = done("T1 / T6 B6 / T-1");
    expect(sq1Facts(over)).toMatchObject({ square: true, aligned: true, middleFlat: true, cornersHome: 0, edgesHome: 0 });
    expect(SQ1.isSolved(over)).toBe(false);
  });

  it("says where a puzzle stands", () => {
    expect(SQ1.standing(start())).toEqual({ vi: "Hoàn thành!", en: "Solved!" });
    expect(SQ1.standing(done("T3 B-3")).en).toBe("Solved!");
    expect(SQ1.standing(done("T1"))).toEqual({ vi: "Đã về hình vuông", en: "Back to a cube shape" });
    expect(SQ1.standing(done(SQ1_ALGS.edgesAcross)).en).toBe("Back to a cube shape");
    expect(SQ1.standing(done("/"))).toEqual({ vi: "Chưa về hình vuông", en: "Not a cube shape yet" });
  });

  it("tells the facts of known states", () => {
    expect(sq1Facts(start())).toEqual({ square: true, aligned: true, slashOpen: true, cornersHome: 8, edgesHome: 8, middleFlat: true });
    expect(sq1Facts(done("T1"))).toEqual({ square: true, aligned: false, slashOpen: true, cornersHome: 4, edgesHome: 4, middleFlat: true });
    expect(sq1Facts(done("T-1"))).toEqual({ square: true, aligned: false, slashOpen: false, cornersHome: 4, edgesHome: 4, middleFlat: true });
    // A slash on the lined-up cube loses the cube shape; with the top one step round first, it keeps it.
    expect(sq1Facts(done("/"))).toEqual({ square: false, aligned: false, slashOpen: true, cornersHome: 4, edgesHome: 4, middleFlat: false });
    expect(sq1Facts(done("T1 /"))).toMatchObject({ square: true, aligned: false, middleFlat: false });
    expect(sq1Facts(done("B-1 /"))).toMatchObject({ square: true, aligned: false, middleFlat: false });
    expect(sq1Facts(done("T1 B-1 /")).square).toBe(false);
    expect(sq1Facts(done("T1 / T-1"))).toEqual({ square: true, aligned: true, slashOpen: true, cornersHome: 4, edgesHome: 4, middleFlat: false });
  });
});

describe("the Square-1: scrambles", () => {
  it("gives the same scramble for the same random numbers, and another for others", () => {
    expect(SQ1.scramble(seeded(5))).toBe(SQ1.scramble(seeded(5)));
    expect(SQ1.scramble(seeded(5))).not.toBe(SQ1.scramble(seeded(6)));
    expect(SQ1.scramble(seeded(5), 6)).toBe(SQ1.scramble(seeded(5), 6));
  });

  it("writes as many slashes as asked, every one of them possible, and never ends solved", () => {
    let shapes = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const length = seed % 3 === 0 ? 5 : 14;
      const alg = SQ1.scramble(seeded(seed), length);
      const moves = alg.split(" ");
      expect(moves.every(SQ1.isMove), alg).toBe(true);
      expect(slashes(alg), alg).toBe(length);
      expect(moves[moves.length - 1]).toBe("/");
      // Between two slashes there is at most one turn of each layer, the top first, and never none.
      expect(` ${alg}`).toMatch(/^( (T-?\d( B-?\d)?|B-?\d) \/)+$/);
      const cube = sq1Apply(start(), alg);
      expect(cube, alg).not.toBeNull();
      expect(SQ1.isSolved(cube!), alg).toBe(false);
      if (!sq1Facts(cube!).square) shapes += 1;
    }
    // A mixed Square-1 has nearly always lost its shape.
    expect(shapes).toBeGreaterThan(150);
    expect(slashes(SQ1.scramble(seeded(1)))).toBe(14);
  });
});

describe("the Square-1: against a second puzzle made of angles", () => {
  it("agrees piece by piece over hundreds of random moves", () => {
    for (let seed = 1; seed <= 6; seed += 1) {
      const random = seeded(seed * 97);
      let cube = start();
      const pieces = wedges();
      const middle = { right: false };
      let made = 0;
      let blocked = 0;
      for (let i = 0; i < 500; i += 1) {
        const steps = Math.floor(random() * 11) - 5 || 6;
        const move = random() < 0.4 ? "/" : `${random() < 0.5 ? "T" : "B"}${steps}`;
        const next = SQ1.turn(cube, move);
        const went = moveWedges(pieces, middle, move);
        expect(next !== null, `seed ${seed}, step ${i}: ${move}`).toBe(went);
        if (!next) {
          blocked += 1;
          continue;
        }
        if (move === "/") made += 1;
        cube = next;
        const real = sq1Pieces(cube);
        for (const wedge of pieces) {
          const piece = real[wedge.id];
          expect([piece.layer, piece.angle, piece.flipped], `seed ${seed}, step ${i}: piece ${wedge.id} after ${move}`).toEqual([wedge.layer, wedge.middle, wedge.over]);
          expect(piece.sides).toEqual([...wedge.sides].sort((a, b) => a.off - b.off).map((side) => side.colour));
        }
        expect(real[17].flipped).toBe(middle.right);
        expect(real[16].flipped).toBe(false);
        expect(sq1Facts(cube).middleFlat).toBe(!middle.right);
        // No two pieces of a layer overlap, and each layer is always a full circle.
        for (const layer of [1, -1]) {
          const here = pieces.filter((wedge) => wedge.layer === layer);
          expect(here.reduce((sum, wedge) => sum + 2 * wedge.half, 0)).toBe(360);
          for (const a of here) for (const b of here) if (a.id < b.id) expect(apart(a.middle, b.middle)).toBeGreaterThanOrEqual(a.half + b.half);
        }
      }
      expect(made).toBeGreaterThan(20);
      expect(blocked).toBeGreaterThan(10);
    }
  });
});

describe("the Square-1: the algorithms the lessons use", () => {
  it("makes every slash of every one, ends in a cube shape lined up, and moves what is said", () => {
    const facts: Record<keyof typeof SQ1_ALGS, { cycles: string[]; middleFlat: boolean; order: number; slashes: number }> = {
      middle: { cycles: [], middleFlat: false, order: 2, slashes: 3 },
      edgesAcross: { cycles: ["UB>DF", "UF>DB"], middleFlat: true, order: 2, slashes: 2 },
      edgesBoth: { cycles: ["UB>UL", "DR>DB"], middleFlat: true, order: 2, slashes: 4 },
      cornersBoth: { cycles: ["UR>UB", "UBR>UBL", "DR>DB", "DBR>DBL"], middleFlat: true, order: 2, slashes: 4 },
      cornersOnly: { cycles: ["UBR>UFR", "DBR>DFR"], middleFlat: true, order: 2, slashes: 4 },
      jTop: { cycles: ["UR>UF", "UBR>UFR"], middleFlat: true, order: 2, slashes: 6 },
      cycleTop: { cycles: ["UR>UB>UL", "UBR>UBL>UFL"], middleFlat: true, order: 3, slashes: 6 },
      hTop: { cycles: ["UR>UL", "UB>UF"], middleFlat: true, order: 2, slashes: 6 },
      zTop: { cycles: ["UR>UF", "UB>UL"], middleFlat: true, order: 2, slashes: 6 },
      edges3Top: { cycles: ["UR>UB>UF"], middleFlat: true, order: 3, slashes: 8 },
      corners3Top: { cycles: ["UBR>UBL>UFR"], middleFlat: true, order: 3, slashes: 8 },
      cornerSwap: { cycles: ["UBR>UFR"], middleFlat: true, order: 2, slashes: 10 },
      edgeSwap: { cycles: ["UB>UF"], middleFlat: true, order: 2, slashes: 10 },
      parity: { cycles: ["UB>UF"], middleFlat: true, order: 2, slashes: 14 },
    };
    expect(Object.keys(SQ1_ALGS).sort()).toEqual(Object.keys(facts).sort());
    for (const [name, alg] of Object.entries(SQ1_ALGS) as [keyof typeof SQ1_ALGS, string][]) {
      const cube = sq1Apply(start(), alg);
      expect(cube, `${name}: every slash can be made`).not.toBeNull();
      expect(alg.split(" ").every(SQ1.isMove), name).toBe(true);
      expect(cycles(cube!), name).toEqual(facts[name].cycles);
      expect(sq1Facts(cube!).middleFlat, name).toBe(facts[name].middleFlat);
      expect(slashes(alg), name).toBe(facts[name].slashes);
      expect(order(alg), name).toBe(facts[name].order);
      expect(SQ1.isSolved(cube!), name).toBe(false);
      expect(same(sq1Apply(cube!, sq1Inverse(alg))!, start()), name).toBe(true);
    }
  });

  it("has three parity algorithms that make one single swap and move nothing else", () => {
    const moved = (cube: Cube) => sq1Pieces(cube).filter((piece) => piece.kind !== "half" && (piece.k !== 0 || piece.flipped)).map((piece) => piece.id);
    for (const alg of [SQ1_ALGS.parity, SQ1_ALGS.edgeSwap]) {
      expect(sq1Facts(done(alg))).toEqual({ square: true, aligned: true, slashOpen: true, cornersHome: 8, edgesHome: 6, middleFlat: true });
      expect(moved(done(alg))).toEqual([2, 6]);
    }
    expect(sq1Facts(done(SQ1_ALGS.cornerSwap))).toEqual({ square: true, aligned: true, slashOpen: true, cornersHome: 6, edgesHome: 8, middleFlat: true });
    expect(moved(done(SQ1_ALGS.cornerSwap))).toEqual([1, 7]);
    // They cannot stay a cube shape all the way: each passes through a shape that is not square.
    for (const alg of [SQ1_ALGS.parity, SQ1_ALGS.edgeSwap, SQ1_ALGS.cornerSwap]) {
      let cube = start();
      let lost = false;
      for (const move of alg.split(" ")) {
        cube = SQ1.turn(cube, move)!;
        if (!sq1Facts(cube).square) lost = true;
      }
      expect(lost, alg).toBe(true);
    }
  });

  it("needs the bottom counted clockwise from below: counted from above, the well-known edge swap is blocked", () => {
    expect(sq1Apply(start(), "T1 / T-1 B-1 / B1")).not.toBeNull();
    expect(sq1Apply(start(), "T1 / T-1 B1 / B-1")).toBeNull();
  });

  it("has shape exercises that lose the cube shape and whose inverse brings it back", () => {
    expect(SQ1_SHAPES.length).toBeGreaterThanOrEqual(3);
    for (const alg of SQ1_SHAPES) {
      const cube = sq1Apply(start(), alg);
      expect(cube, alg).not.toBeNull();
      expect(sq1Facts(cube!).square, alg).toBe(false);
      expect(SQ1.standing(cube!).en).toBe("Not a cube shape yet");
      expect(slashes(alg)).toBeLessThanOrEqual(3);
      const back = sq1Apply(cube!, sq1Inverse(alg));
      expect(back && same(back, start()), alg).toBe(true);
    }
    expect(sq1Inverse("/ T3 /")).toBe("/ T-3 /");
    expect(sq1Inverse("T1 / T2 /")).toBe("/ T-2 / T-1");
  });
});

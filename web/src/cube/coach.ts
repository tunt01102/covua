/**
 * The coach: solves a cube the way the lessons teach it, one stage at a time,
 * so that a learner who is stuck can be shown the next few turns of the very
 * method they are learning. It also proves the method: the tests let it solve
 * thousands of mixed cubes with nothing but the algorithms of the lessons.
 *
 * Each stage is a small search over the turns a learner would try there (turn
 * the top, turn the cube to another side, say the algorithm), never a table of
 * cases, so the coach cannot know a trick the lessons do not teach.
 */
import { ALGS, parityAlgs } from "./algs";
import { exoticOf } from "./exotic/registry";
import { STAGES, WHITE, YELLOW, asThree, frames, homeCount, progress, reduced, stageIn, type Stage } from "./facts";
import { D, U, apply, geometry, isSolved, sameCube, stateKey, tidy, tokens, turn, type Cube, type Piece } from "./model";

export type CoachStage = "hold" | "cross" | "flip" | "corners" | "edges" | "topCross" | "topEdges" | "place" | "twist" | "flipParity" | "swapParity" | "build";

export interface CoachStep {
  stage: CoachStage;
  /** Single moves, in order. */
  moves: string[];
}

const SPINS = ["x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"];
const FACE_TURNS = ["U", "D", "R", "L", "F", "B"].flatMap((side) => [side, `${side}'`, `${side}2`]);
const TOP = ["U", "U'", "U2"];
const AROUND = ["y", "y'", "y2"];

const faceOf = (n: number, sticker: number): number => Math.floor(sticker / (n * n));

/** Breadth-first over whole macros; states with the same `key` are tried once. Returns the macros used, or null. */
function search(start: Cube, macros: readonly string[], goal: (cube: Cube) => boolean, key: (cube: Cube) => string, limit = 60_000): string[] | null {
  if (goal(start)) return [];
  const seen = new Set([key(start)]);
  let level: { cube: Cube; path: string[] }[] = [{ cube: start, path: [] }];
  while (level.length > 0 && seen.size < limit) {
    const next: typeof level = [];
    for (const node of level) {
      for (const macro of macros) {
        const cube = apply(node.cube, macro);
        const path = [...node.path, macro];
        if (goal(cube)) return path;
        const id = key(cube);
        if (seen.has(id)) continue;
        seen.add(id);
        next.push({ cube, path });
      }
    }
    level = next;
  }
  return null;
}

/** Where the pieces of one kind and one colour are, and which way they face: enough to tell states of a stage apart. */
function tracker(n: number, kind: "corner" | "edge", wanted: (colours: number[]) => boolean): (cube: Cube, frame: ArrayLike<number>) => string {
  const pieces = geometry(n).pieces.filter((piece: Piece) => piece.kind === kind);
  return (cube, frame) => {
    let text = Array.from(frame).join("");
    for (const piece of pieces) {
      const colours = piece.stickers.map((sticker) => cube.s[sticker]);
      text += wanted(colours) ? colours.join("") : "-";
      text += "|";
    }
    return text;
  };
}

/** The colours of the pieces of one kind around the yellow side: all that the last stages change. */
function topKey(n: number, kind: "corner" | "edge"): (cube: Cube, frame: ArrayLike<number>) => string {
  const pieces = geometry(n).pieces.filter((piece: Piece) => piece.kind === kind);
  return (cube, frame) => {
    const yellow = Array.from(frame).indexOf(YELLOW);
    let text = Array.from(frame).join("");
    for (const piece of pieces) {
      if (piece.stickers.some((sticker) => faceOf(n, sticker) === yellow)) text += piece.stickers.map((sticker) => cube.s[sticker]).join("");
    }
    return text;
  };
}

const flat = (macros: readonly string[]): string[] => macros.flatMap((macro) => tokens(macro));

/** Whole-cube turns that bring a colour to a side. */
function holdWith(cube: Cube, frame: Uint8Array, colour: number, face: number): string[] {
  const start = { ...cube, frame };
  const found = search(start, SPINS, (now) => now.frame[face] === colour, (now) => now.frame.join(""));
  return found ?? [];
}

/**
 * The stages still to do, from where the cube is, for a 2x2 or a 3x3.
 * `frame` says which colour belongs on which side at the start.
 */
function planThree(start: Cube, startFrame: Uint8Array, onStuck?: (cube: Cube, stage: Stage) => CoachStep | null): CoachStep[] {
  const n = start.n;
  const steps: CoachStep[] = [];
  // Even cubes carry their frame along; a 3x3 reads it from its centres, so setting it does no harm.
  let cube: Cube = { n, s: start.s, frame: startFrame.slice() };
  const frame = (): Uint8Array => (n % 2 === 1 ? frames(cube)[0] : cube.frame);
  const stage = (): Stage => stageIn(cube, frame());
  const add = (name: CoachStage, macros: string[] | null): boolean => {
    if (macros === null) return false;
    const moves = tidy(flat(macros));
    if (moves.length > 0) steps.push({ stage: name, moves });
    cube = apply(cube, moves);
    return true;
  };
  const past = (wanted: Stage): boolean => STAGES.indexOf(stage()) >= STAGES.indexOf(wanted);
  const count = (kind: "corner" | "edge", where: "white" | "yellow" | "middle"): number => homeCount(cube, frame(), kind, where);

  // The white cross is built on top, where it can be seen, then the cube is turned over.
  if (n === 3 && !past("cross")) {
    add("hold", holdWith(cube, frame(), WHITE, U));
    const key = tracker(n, "edge", (colours) => colours.includes(WHITE));
    while (count("edge", "white") < 4) {
      const have = count("edge", "white");
      if (!add("cross", search(cube, FACE_TURNS, (now) => homeCount(now, frames(now)[0], "edge", "white") > have, (now) => key(now, frames(now)[0]), 400_000))) return steps;
    }
  }
  add(steps.some((step) => step.stage === "cross") ? "flip" : "hold", holdWith(cube, frame(), WHITE, D));

  const cornerKey = tracker(n, "corner", (colours) => colours.includes(WHITE));
  while (count("corner", "white") < 4) {
    const have = count("corner", "white");
    const edgesHome = count("edge", "white");
    const goal = (now: Cube): boolean => homeCount(now, frameNow(now), "corner", "white") > have && homeCount(now, frameNow(now), "edge", "white") === edgesHome;
    if (!add("corners", search(cube, [...TOP, ...AROUND, ALGS.sexy], goal, (now) => cornerKey(now, frameNow(now))))) return steps;
  }

  if (n === 3) {
    const edgeKey = tracker(n, "edge", (colours) => !colours.includes(WHITE) && !colours.includes(YELLOW));
    while (count("edge", "middle") < 4) {
      const have = count("edge", "middle");
      const goal = (now: Cube): boolean => homeCount(now, frameNow(now), "edge", "middle") > have && STAGES.indexOf(stageIn(now, frameNow(now))) >= STAGES.indexOf("layer1");
      if (!add("edges", search(cube, [...TOP, ...AROUND, ALGS.edgeRight, ALGS.edgeLeft], goal, (now) => edgeKey(now, frameNow(now))))) return steps;
    }
    const topEdgeKey = topKey(n, "edge");
    for (const [wanted, name, macros] of [
      ["topCross", "topCross", [...TOP, ALGS.topCross]],
      ["topEdges", "topEdges", [...TOP, ...AROUND, ALGS.sune]],
    ] as const) {
      if (past(wanted)) continue;
      const found = search(cube, macros, (now) => STAGES.indexOf(stageIn(now, frameNow(now))) >= STAGES.indexOf(wanted), (now) => topEdgeKey(now, frameNow(now)), 20_000);
      if (found === null) {
        // Only a 4x4 can be stuck here: one of its two parities.
        const fix = onStuck?.(cube, wanted) ?? null;
        if (fix) steps.push(fix);
        return steps;
      }
      add(name, found);
    }
  }

  const full = (now: Cube): string => stateKey(now) + now.frame.join("");
  if (!past("placed")) {
    const macros = n === 2 ? [...TOP, ...AROUND, ALGS.niklas] : [...AROUND, ALGS.niklas];
    const topCornerKey = topKey(n, "corner");
    const found = search(cube, macros, (now) => STAGES.indexOf(stageIn(now, frameNow(now))) >= STAGES.indexOf("placed"), (now) => topCornerKey(now, frameNow(now)), 20_000);
    if (found === null) {
      const fix = onStuck?.(cube, "placed") ?? null;
      if (fix) steps.push(fix);
      return steps;
    }
    add("place", found);
  }
  if (!past("solved")) add("twist", search(cube, [...TOP, ALGS.twist], (now) => stageIn(now, frameNow(now)) === "solved", full, 20_000));
  return steps;

  function frameNow(now: Cube): Uint8Array {
    return n % 2 === 1 ? frames(now)[0] : now.frame;
  }
}

/** What is left of the centres and edges of a 4x4, which the coach names but does not solve. */
export function buildingLeft(cube: Cube): boolean {
  return cube.n >= 4 && !reduced(cube);
}

/**
 * The turns that solve this cube by the method of the lessons, stage by stage.
 * Empty when it is solved. A 4x4 whose centres or edges are not yet built gets
 * a single step of the stage "build" with no moves: the coach has no say there.
 */
export function plan(cube: Cube): CoachStep[] {
  // The coach knows the cubes; the other puzzles are taught by their lessons alone.
  if (isSolved(cube) || exoticOf(cube.n)) return [];
  if (cube.n === 3) return planThree(cube, progress(cube).frame);
  if (cube.n === 2) {
    // A 2x2 has no centres to say which colour belongs where, so any way of holding it is as good as another.
    // The coach keeps to the way the cube is held (it turns along with the cube), and looks elsewhere only when
    // the learner has already built further there. Choosing afresh at every hint would undo the hint before.
    const fitting = progress(cube);
    const held = STAGES.indexOf(stageIn(cube, cube.frame)) >= STAGES.indexOf(fitting.stage);
    return planThree(cube, held ? cube.frame : fitting.frame);
  }
  if (!reduced(cube)) return [{ stage: "build", moves: [] }];

  // A reduced big cube is solved as a 3x3; an even one has two cases a 3x3 never shows.
  const parity = parityAlgs(cube.n);
  const steps: CoachStep[] = [];
  let now = cube;
  for (let round = 0; round < 4 && !isSolved(now); round += 1) {
    const three = asThree(now);
    const part = planThree(three, frames(three)[0], (stuck, stage) => {
      if (stage === "topCross") {
        // An odd number of top edges are flipped: bring one to the front and flip it.
        const flipped = search(stuck, TOP, (c) => c.s[7] !== c.s[4], (c) => stateKey(c)) ?? [];
        return { stage: "flipParity", moves: [...flat(flipped), ...tokens(parity.flip)] };
      }
      return { stage: "swapParity", moves: tokens(parity.swap) };
    });
    for (const step of part) {
      steps.push(step);
      now = apply(now, step.moves);
    }
    if (!part.some((step) => step.stage === "flipParity" || step.stage === "swapParity")) break;
  }
  return steps;
}

/** The next few turns for a learner who asks: the first stage that still has something to do. */
export function hint(cube: Cube): CoachStep | null {
  return plan(cube)[0] ?? null;
}

/** Every move of the plan, in order. */
export const solution = (cube: Cube): string[] => plan(cube).flatMap((step) => step.moves);

/** Checks a plan against the cube it was made for. */
export function solves(cube: Cube, moves: readonly string[]): boolean {
  let now = cube;
  for (const move of moves) now = turn(now, move);
  return isSolved(now) && !sameCube(now, cube);
}

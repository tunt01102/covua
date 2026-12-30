/**
 * What a cube lesson is made of, and how a learner's cube is judged.
 *
 * A step sets up a position (an algorithm done to a solved cube), says what to
 * do, and has one of two kinds of task:
 *
 *   follow  make exactly these turns, in this order (learning an algorithm);
 *   reach   bring the cube to a goal, any way at all (using what was learnt).
 *
 * Either way it is the cube itself that is judged, never a list of answers.
 * lessons.test.ts checks every step of every lesson: the position does not
 * already meet the goal, and the turns the teacher would show do reach it.
 */
import type { Words } from "../core/progress";
import { centresDone, edgesPaired, progress, reached, reduced, YELLOW, type Stage } from "./facts";
import { apply, isSolved, sameCube, solvedCube, tokens, type Cube } from "./model";
import type { CubeSkin } from "./view3d";

export type Level = "meet" | "two" | "three" | "four" | "advanced" | "five" | "megaminx" | "expert";
/** A size of cube, or the code of a puzzle that is not a cube (12 the Megaminx, 1 the Square-1: exotic/kit.ts). */
export type Size = 2 | 3 | 4 | 5 | 6 | 7 | 12 | 1;

/**
 * solved, or a stage of the method (see facts.STAGES), or:
 *   same      the cube is exactly where the step's own turns lead (every "follow" step);
 *   topFace   the two lower layers are done and the top is all one colour;
 *   centres   a 4x4 has its six centres, in the right order of colours;
 *   paired    ... and its twelve edges.
 */
export type Goal = "same" | "solved" | "topFace" | "centres" | "paired" | Exclude<Stage, "start" | "solved">;

export interface Step {
  /** The position to start from: turns done to a solved cube. Omitted: carry on from the step before. */
  setup?: string;
  /** What the teacher says: shown, and spoken from a recording. */
  say: Words;
  kind: "follow" | "reach";
  /** follow: the turns to make. reach: the turns the teacher shows when asked. */
  alg: string;
  goal: Goal;
}

export interface Lesson {
  id: string;
  chapter: string;
  size: Size;
  /** The 3x3 drawn as another puzzle of the same mechanism (the Mirror cube). */
  skin?: CubeSkin;
  title: Words;
  about: Words;
  /** The teacher's opening words: shown and spoken before the first step. */
  intro: Words;
  steps: Step[];
}

export interface Chapter {
  id: string;
  level: Level;
  title: Words;
}

/** A step in which the learner makes exactly these turns. */
export const follow = (vi: string, en: string, alg: string, setup?: string): Step => ({ say: { vi, en }, kind: "follow", alg, goal: "same", ...(setup === undefined ? {} : { setup }) });

/** A step in which the learner reaches a goal their own way; `alg` is what the teacher would do. */
export const reach = (vi: string, en: string, goal: Goal, alg: string, setup?: string): Step => ({ say: { vi, en }, kind: "reach", alg, goal, ...(setup === undefined ? {} : { setup }) });

/** True when the two lower layers are done and the top side shows one colour. */
function topFaceDone(cube: Cube): boolean {
  if (!reached(cube, "layer2")) return false;
  const { frame } = progress(cube);
  const face = Array.from(frame).indexOf(YELLOW);
  const area = cube.n * cube.n;
  return cube.s.slice(face * area, (face + 1) * area).every((colour) => colour === YELLOW);
}

/** Has the cube met the goal? `target` is where the step's own turns lead (for "same"). */
export function goalMet(goal: Goal, cube: Cube, target: Cube): boolean {
  switch (goal) {
    case "same":
      return sameCube(cube, target);
    case "solved":
      return isSolved(cube);
    case "topFace":
      return topFaceDone(cube);
    case "centres":
      return centresDone(cube);
    case "paired":
      return reduced(cube) && edgesPaired(cube) === 12;
    default:
      return reached(cube, goal);
  }
}

/** The position each step of a lesson starts from, and the one its own turns lead to. */
export function stepPositions(lesson: Lesson): { start: Cube; target: Cube }[] {
  const out: { start: Cube; target: Cube }[] = [];
  let carried = solvedCube(lesson.size);
  for (const step of lesson.steps) {
    const start = step.setup === undefined ? carried : apply(solvedCube(lesson.size), step.setup);
    const target = apply(start, step.alg);
    out.push({ start, target });
    carried = target;
  }
  return out;
}

/** How many turns a step's own way takes. */
export const lengthOf = (step: Step): number => tokens(step.alg).length;

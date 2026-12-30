import { describe, expect, it } from "vitest";

import { ADVANCED_ALGS, ALGS } from "../../../cube/algs";
import { hint } from "../../../cube/coach";
import { progress, reached } from "../../../cube/facts";
import { goalMet, stepPositions } from "../../../cube/lessonKit";
import { CHAPTERS, LESSONS, LEVELS, lessonsIn, lessonsOf } from "../../../cube/lessons";
import { apply, invert, isSolved, parseMove, sameCube, solvedCube, stickerAt, times, tokens } from "../../../cube/model";

describe("the cube school", () => {
  it("has lessons at every level, each in a chapter, with ids fit for file names", () => {
    expect(LESSONS.length).toBeGreaterThanOrEqual(38);
    expect(new Set(LESSONS.map((lesson) => lesson.id)).size).toBe(LESSONS.length);
    for (const level of LEVELS) expect(lessonsOf(level.id).length, level.id).toBeGreaterThanOrEqual(6);
    for (const chapter of CHAPTERS) expect(lessonsIn(chapter.id).length, chapter.id).toBeGreaterThanOrEqual(2);
    for (const lesson of LESSONS) {
      expect(lesson.id).toMatch(/^[a-z0-9-]+$/);
      expect(CHAPTERS.some((chapter) => chapter.id === lesson.chapter), lesson.id).toBe(true);
      expect(lesson.steps.length, lesson.id).toBeGreaterThan(0);
      for (const text of [lesson.title, lesson.about, lesson.intro, ...lesson.steps.map((step) => step.say)]) {
        expect(text.vi.trim().length, lesson.id).toBeGreaterThan(3);
        expect(text.en.trim().length, lesson.id).toBeGreaterThan(3);
      }
    }
  });

  it("asks only for what the cube can do: every step starts short of its goal, and the teacher's turns reach it", () => {
    for (const lesson of LESSONS) {
      const positions = stepPositions(lesson);
      lesson.steps.forEach((step, index) => {
        const where = `${lesson.id} step ${index + 1}`;
        const moves = tokens(step.alg);
        expect(moves.length, where).toBeGreaterThan(0);
        for (const move of [...moves, ...tokens(step.setup ?? "")]) expect(parseMove(lesson.size, move), `${where}: ${move}`).not.toBeNull();
        const { start, target } = positions[index];
        expect(goalMet(step.goal, target, target), `${where}: the teacher's turns reach the goal`).toBe(true);
        if (step.kind === "follow") {
          expect(step.goal, where).toBe("same");
          return;
        }
        expect(step.goal, where).not.toBe("same");
        expect(goalMet(step.goal, start, target), `${where}: already done at the start`).toBe(false);
      });
    }
  });

  it("starts every lesson of a method from a cube that has the earlier stages done", () => {
    const need: Record<string, string> = { corners: "cross", "corners-all": "cross", "edge-right": "layer1", "edge-left": "layer1", "edge-stuck": "layer1", "yellow-cross": "layer2", "yellow-edges": "topCross", "corners-place": "topEdges", "corners-twist": "placed", "two-place": "layer1", "two-twist": "placed", "oll-edges": "layer2", "oll-sune": "topCross", "oll-corners": "topCross", "pll-corners": "topCross", "pll-edges": "topCross" };
    for (const lesson of LESSONS) {
      if (!need[lesson.id]) continue;
      stepPositions(lesson).forEach(({ start }, index) => lesson.steps[index].setup !== undefined && expect(reached(start, need[lesson.id] as never), `${lesson.id} step ${index + 1} is at ${progress(start).stage}`).toBe(true));
    }
  });

  it("ends the lessons that solve a whole cube with a solved cube, and the coach can always help there", () => {
    for (const id of ["two-solve", "three-solve"]) {
      const lesson = LESSONS.find((entry) => entry.id === id)!;
      const positions = stepPositions(lesson);
      expect(isSolved(positions[positions.length - 1].target), id).toBe(true);
      for (const { start } of positions) expect(hint(start)?.moves.length, id).toBeGreaterThan(0);
    }
  });
});

describe("the algorithms", () => {
  const three = (alg: string) => apply(solvedCube(3), `x2 ${alg}`);
  const topYellow = (alg: string): number[] => [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => three(alg).s[i]);

  it("do what the lessons say of them", () => {
    for (const n of [2, 3, 4]) expect(isSolved(apply(solvedCube(n), times(ALGS.sexy, 6)))).toBe(true);
    // The middle-edge algorithms keep the first layer; the top ones keep both lower layers.
    expect(reached(three(ALGS.edgeRight), "layer1") && !reached(three(ALGS.edgeRight), "layer2")).toBe(true);
    expect(reached(three(ALGS.edgeLeft), "layer1") && !reached(three(ALGS.edgeLeft), "layer2")).toBe(true);
    expect(reached(three(ALGS.topCross), "layer2") && !reached(three(ALGS.topCross), "topCross")).toBe(true);
    expect(reached(three(ALGS.sune), "topCross") && !reached(three(ALGS.sune), "topEdges")).toBe(true);
    // Three corners move and nothing else: the edges stay matched, and thrice over it is undone.
    expect(reached(three(ALGS.niklas), "topEdges") && !reached(three(ALGS.niklas), "placed")).toBe(true);
    expect(isSolved(three(times(ALGS.niklas, 3)))).toBe(true);
    // The twist turns one corner where it stands; three of them (the top turned between) leave the cube solved.
    expect(isSolved(three(times(ALGS.twist, 3)))).toBe(true);
    expect(reached(three(`${ALGS.twist} U ${ALGS.twist} ${ALGS.twist} U'`), "placed")).toBe(true);
    expect(isSolved(three(`${ALGS.twist} U ${ALGS.twist} ${ALGS.twist} U'`))).toBe(false);
  });

  it("of the advanced lessons keep what is built and change what they claim", () => {
    for (const entry of ADVANCED_ALGS) {
      const after = three(entry.alg);
      const yellow = topYellow(entry.alg).map((colour) => colour === 3);
      const edges = [1, 3, 5, 7].filter((i) => yellow[i]).length;
      const corners = [0, 2, 6, 8].filter((i) => yellow[i]).length;
      expect(isSolved(after), entry.id).toBe(false);
      if (entry.group === "f2l") {
        // It takes a pair out of its slot and puts nothing else out of place below the top.
        expect(reached(after, "cross") && !reached(after, "layer2"), entry.id).toBe(true);
      } else if (entry.group === "oll") {
        expect(reached(after, "layer2"), entry.id).toBe(true);
        // Its case, read from the solved cube backwards, has the edges and corners facing up that the table says.
        const beforeIt = three(invert(entry.alg));
        const up = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => beforeIt.s[i] === 3);
        expect([[1, 3, 5, 7].filter((i) => up[i]).length, [0, 2, 6, 8].filter((i) => up[i]).length], entry.id).toEqual(entry.before);
      } else {
        expect(edges === 4 && corners === 4 && reached(after, "layer2"), entry.id).toBe(true);
        expect(isSolved(three(times(entry.alg, entry.order!))), entry.id).toBe(true);
      }
    }
    expect(sameCube(apply(solvedCube(3), `${ALGS.sune} ${ADVANCED_ALGS.find((entry) => entry.id === "oll-antisune")!.alg}`), solvedCube(3))).toBe(true);
    // The Z permutation is written with its last turn of the top, so that only edges move.
    const z = three(ADVANCED_ALGS.find((entry) => entry.id === "pll-z")!.alg);
    for (const face of [1, 2, 4, 5]) expect(z.s[stickerAt(3, face, 0, 0)]).toBe(z.s[stickerAt(3, face, 1, 1)]);
  });
});

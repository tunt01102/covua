import { describe, expect, it } from "vitest";
import { averageFps } from "../scene/quality";

describe("frame rate reading", () => {
  it("reports a steady 60fps as 60", () => {
    expect(averageFps(Array(120).fill(1 / 60))).toBeCloseTo(60, 5);
  });

  it("is not fooled by short frames mixed with long ones", () => {
    // Measured in the packaged app: pairs of a 4ms frame and a 160ms frame.
    // That is about 12 frames a second; the mean of the rates says 128.
    const frames = Array.from({ length: 60 }, (_, i) => (i % 2 === 0 ? 0.004 : 0.16));
    const fps = averageFps(frames);
    expect(fps).toBeGreaterThan(11);
    expect(fps).toBeLessThan(13);
    // ...which is under the 58fps gate, so the automatic step-down fires.
    expect(fps).toBeLessThan(58);
  });

  it("is zero for an empty window", () => {
    expect(averageFps([])).toBe(0);
  });
});

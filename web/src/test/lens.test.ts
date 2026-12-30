import { describe, expect, it } from "vitest";
import { LENS_APERTURE, lensFor, lensViewOf } from "../scene/lens";

/** The lens the showcase keeps on while the viewer moves the camera. */
const SHOWCASE = { cinematic: true, follow: true, focus: 9 };
const ORIGIN = { x: 0, y: 0.2, z: 0 };

describe("the depth-of-field lens", () => {
  it("keeps the board in focus wherever the showcase camera stands", () => {
    // The side shot the showcase opens on, and the same shot from twice as far.
    for (const camera of [{ x: 9.6, y: 3.6, z: 6.8 }, { x: 19.2, y: 7, z: 13.6 }]) {
      const view = lensViewOf(camera, ORIGIN, false);
      const lens = lensFor(SHOWCASE, view);
      expect(lens.enabled).toBe(true);
      expect(lens.focus).toBeCloseTo(view.distance, 6);
    }
  });

  it("draws the overhead shot sharp: the lens is shut when the camera looks straight down", () => {
    const lens = lensFor(SHOWCASE, lensViewOf({ x: 0, y: 12.4, z: 0.35 }, ORIGIN, false));
    expect(lens.enabled).toBe(false);
    expect(lens.aperture).toBe(0);
  });

  it("draws the flat map sharp", () => {
    expect(lensFor(SHOWCASE, lensViewOf({ x: 0, y: 22, z: 0.55 }, { x: 0, y: 0, z: 0 }, true)).enabled).toBe(false);
    // Even if the map were looked at from the side.
    expect(lensFor(SHOWCASE, { distance: 22, elevation: 0.3, flat: true }).enabled).toBe(false);
  });

  it("closes gradually as the camera climbs, with no jump", () => {
    const at = (degrees: number) => lensFor(SHOWCASE, { distance: 10, elevation: (degrees * Math.PI) / 180, flat: false }).aperture;
    expect(at(35)).toBe(LENS_APERTURE);
    expect(at(50)).toBe(LENS_APERTURE);
    expect(at(57.5)).toBeCloseTo(LENS_APERTURE / 2, 8);
    expect(at(65)).toBe(0);
    for (let degrees = 0; degrees < 90; degrees += 1) expect(at(degrees + 1)).toBeLessThanOrEqual(at(degrees));
  });

  it("leaves a shot framed in advance at the focus it named", () => {
    const lens = lensFor({ cinematic: true, follow: false, focus: 4 }, { distance: 15, elevation: 0.2, flat: false });
    expect(lens).toEqual({ enabled: true, focus: 4, aperture: LENS_APERTURE });
  });

  it("is off when no cinematic shot is asked for", () => {
    expect(lensFor({ cinematic: false, follow: false, focus: 11 }, { distance: 9, elevation: 0.2, flat: false }).enabled).toBe(false);
  });
});

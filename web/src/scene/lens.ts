/**
 * What the depth-of-field lens does on one frame.
 *
 * The showcase and the menu keep a shallow lens on for the whole game while the
 * viewer is free to move the camera. A focus distance fixed in advance is then
 * wrong as soon as the camera stands anywhere else: from the overhead shot, or
 * the flat map, the whole board lay beyond it and was drawn out of focus. So a
 * standing lens follows the camera, and it opens only on a low, raking view:
 * seen from above the board is there to be read, and is drawn sharp.
 */

export interface LensOrder {
  /** A depth-of-field shot is asked for. */
  cinematic: boolean;
  /** The lens stays on while the viewer moves the camera, so its focus follows the camera. */
  follow: boolean;
  /** Focus distance of a shot that is framed in advance (ignored while following). */
  focus: number;
}

export interface LensView {
  /** From the camera to the point it looks at. */
  distance: number;
  /** How far the camera looks down on that point, in radians: 0 level with it, PI/2 straight above. */
  elevation: number;
  /** The board is shown as the flat map. */
  flat: boolean;
}

export interface LensSetting {
  enabled: boolean;
  focus: number;
  aperture: number;
}

export const LENS_APERTURE = 0.0016;
/** Below this the lens is fully open; above OVERHEAD_SHARP it is shut. */
const OVERHEAD_SOFT = (50 * Math.PI) / 180;
const OVERHEAD_SHARP = (65 * Math.PI) / 180;

export function lensFor(order: LensOrder, view: LensView): LensSetting {
  const t = Math.min(1, Math.max(0, (view.elevation - OVERHEAD_SOFT) / (OVERHEAD_SHARP - OVERHEAD_SOFT)));
  const open = 1 - t * t * (3 - 2 * t);
  const focus = order.follow ? Math.max(1, view.distance) : order.focus;
  const enabled = order.cinematic && !view.flat && open > 0.001;
  return { enabled, focus, aperture: enabled ? LENS_APERTURE * open : 0 };
}

/** Past this the camera looks down on the board steeply enough that the showcase stops turning it. */
export const OVERHEAD_READING = OVERHEAD_SHARP;

interface Point {
  x: number;
  y: number;
  z: number;
}

/** Where the camera stands against the point it looks at. */
export function lensViewOf(camera: Point, target: Point, flat: boolean): LensView {
  const distance = Math.hypot(camera.x - target.x, camera.y - target.y, camera.z - target.z);
  return { distance, elevation: distance > 1e-6 ? Math.asin((camera.y - target.y) / distance) : 0, flat };
}

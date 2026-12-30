/** The picture that goes with each puzzle that is not a cube. Kept apart from registry.ts so that the models can be used without three.js. */
import type { Cube } from "../model";
import { MEGAMINX, SQUARE1, type ExoticView, type ExoticViewOptions } from "./kit";
import { MinxView } from "./minxView";
import { Sq1View } from "./sq1View";

type Maker = (canvas: HTMLCanvasElement, cube: Cube, options?: ExoticViewOptions) => ExoticView;
const MAKERS = new Map<number, Maker>();

export function registerView(code: number, maker: Maker): void {
  MAKERS.set(code, maker);
}

/** The picture of this puzzle, or null for a cube (view3d draws those). */
export function exoticViewFor(canvas: HTMLCanvasElement, cube: Cube, options?: ExoticViewOptions): ExoticView | null {
  return MAKERS.get(cube.n)?.(canvas, cube, options) ?? null;
}

registerView(MEGAMINX, (canvas, cube, options) => new MinxView(canvas, cube, options));
registerView(SQUARE1, (canvas, cube, options) => new Sq1View(canvas, cube, options));

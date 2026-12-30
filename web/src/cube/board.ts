/**
 * A cube being played with: the model, the picture of it, and the turns still
 * to be shown. The model is always up to date the moment a turn is asked for;
 * the picture follows, one turn after another, so quick fingers lose nothing.
 */
import type { ExoticView } from "./exotic/kit";
import { exoticViewFor } from "./exotic/views";
import { apply, canTurn, invertMove, tokens, turn, type Cube } from "./model";
import { CubeView, type CubeViewOptions } from "./view3d";

export const TURN_MS = 170;
export const SHOW_MS = 430;

export class Board {
  cube: Cube;
  /** The picture: of a cube, or of a puzzle that is not one (which has no stickers to ask about). */
  readonly view: CubeView | ExoticView;
  private queue: Promise<void> = Promise.resolve();
  /** Raised by setCube: turns asked for before it are no longer drawn. */
  private epoch = 0;

  constructor(canvas: HTMLCanvasElement, cube: Cube, options?: CubeViewOptions) {
    this.cube = cube;
    this.view = exoticViewFor(canvas, cube, options) ?? new CubeView(canvas, cube, options);
  }

  /** Puts another cube on the table at once. */
  setCube(cube: Cube): void {
    this.epoch += 1;
    this.cube = cube;
    this.queue = Promise.resolve();
    this.view.show(cube);
  }

  /** Makes a move: true when it is a move of this cube. The picture catches up in its own time. */
  turn(move: string, ms = TURN_MS): boolean {
    if (!canTurn(this.cube, move)) return false;
    const after = turn(this.cube, move);
    this.cube = after;
    const epoch = this.epoch;
    this.queue = this.queue.then(() => (epoch === this.epoch ? this.view.play(move, after, ms) : undefined));
    return true;
  }

  /** Makes a move and takes it straight back: what a wrong turn looks like. */
  refuse(move: string): void {
    if (this.turn(move, TURN_MS * 0.8)) this.turn(invertMove(move, this.cube.n), TURN_MS * 0.8);
  }

  /** Makes a run of moves; resolves when the last has been shown. */
  run(alg: string | readonly string[], ms = SHOW_MS): Promise<void> {
    for (const move of typeof alg === "string" ? tokens(alg) : alg) this.turn(move, ms);
    return this.queue;
  }

  /** Resolves when every turn asked for so far has been shown. */
  settled(): Promise<void> {
    return this.queue;
  }

  dispose(): void {
    this.epoch += 1;
    this.view.dispose();
  }
}

/** The cube after an algorithm, for callers that only have the board's kind of input. */
export const after = (cube: Cube, alg: string): Cube => apply(cube, alg);

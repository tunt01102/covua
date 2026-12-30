/**
 * The Square-1 on screen: eighteen solid pieces, each a dark body with coloured
 * stickers, built once in its home place and then stood wherever the model says
 * it is. It only draws; what the puzzle *is* lives in sq1.ts.
 *
 * Because this puzzle changes shape, the pieces really move (on the cubes the
 * blocks stay and the colours move). A piece's place is two numbers from the
 * model: turned over or not, and how many steps of 30 degrees it is turned. So
 * the picture after a move is the picture of the state after that move, with
 * nothing to keep in step.
 *
 * Colours: top white, bottom yellow, front green, right red, back blue, left
 * orange. The model's "back" (+y seen from above) is -z here, so that the front
 * faces the viewer; an angle counted counter-clockwise from above is a turn
 * about +y.
 */
import * as THREE from "three";

import type { Cube } from "../model";
import type { ExoticView, ExoticViewOptions } from "./kit";
import { SQ1, sq1Facts, sq1Pieces, type Sq1Piece } from "./sq1";

/** White, red, green, yellow, orange, blue: the colours of the cubes, by the model's numbers. */
const COLOURS = ["#f5f4ee", "#c9242c", "#1f9d4b", "#f3d31d", "#f07c1c", "#2160d3"] as const;
const BODY = "#0d0f14";
const CUT_OPEN = "#17b26a";
const CUT_BLOCKED = "#e5484d";
const HOME_VIEW = { yaw: 0.52, pitch: 0.56 };
const DISTANCE = 13.6;
/** Half the side of the cube: the puzzle is as large as a 3x3 of the school. */
const HALF = 1.5;
const TAN15 = Math.tan(Math.PI / 12);
/** The space left round every piece, so that the seams show. */
const GAP = 0.018;
const UP = new THREE.Vector3(0, 1, 0);
/** The line the slash turns about: 15 degrees clockwise of +x seen from above. */
const SLASH_AXIS = new THREE.Vector3(Math.cos(Math.PI / 12), 0, Math.sin(Math.PI / 12));
const STEP = Math.PI / 6;

type Point = readonly [number, number];

interface Turning {
  axis: THREE.Vector3;
  /** Radians to go, signed by the right-hand rule. */
  angle: number;
  started: number;
  ms: number;
  /** The pieces that swing, and how each stood before. */
  pieces: { group: THREE.Group; from: THREE.Quaternion }[];
  after: Cube;
  done: () => void;
}

export class Sq1View implements ExoticView {
  /** Not used: the Square-1 is turned from its buttons, and a drag on the picture looks around it. */
  onDrag: ((move: string) => void) | null = null;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  private root = new THREE.Group();
  private groups: THREE.Group[] = [];
  private stickers: THREE.MeshStandardMaterial[][] = [];
  private cut: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private shown: Cube;
  private turning: Turning | null = null;
  private glowing: string | null = null;
  private lit = new Set<number>();
  private view = { ...HOME_VIEW };
  private frame = 0;
  private dirty = true;
  private disposed = false;
  private interactive = true;
  private drag: { x: number; y: number } | null = null;
  private observer: ResizeObserver | null = null;

  constructor(private canvas: HTMLCanvasElement, cube: Cube, private options: ExoticViewOptions = {}) {
    this.shown = cube;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(new THREE.AmbientLight(0xffffff, 2.3));
    const key = new THREE.DirectionalLight(0xffffff, 1.9);
    key.position.set(4, 9, 7);
    const fill = new THREE.DirectionalLight(0xdfe8ff, 1.0);
    fill.position.set(-6, 2, -4);
    this.scene.add(key, fill, this.root);
    this.cut = this.build();
    this.stand(cube);
    this.place();

    canvas.addEventListener("pointerdown", this.down);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerup", this.up);
    canvas.addEventListener("pointercancel", this.up);
    canvas.addEventListener("dblclick", this.homeView);
    canvas.addEventListener("webglcontextrestored", this.redraw);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement ?? canvas);
    this.resize();
    this.frame = requestAnimationFrame(this.tick);
  }

  // ------------------------------------------------------------------ build

  /** Makes every piece where it is at home, and the line of the cut; returns that line. */
  private build(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
    const plastic = new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.55, metalness: 0.1 });
    for (const piece of sq1Pieces(SQ1.solved())) {
      const group = new THREE.Group();
      const materials: THREE.MeshStandardMaterial[] = [];
      const outline = inset(homeOutline(piece), GAP);
      // Each layer is a third of the height.
      const low = piece.homeLayer * (HALF * 2 / 3) - HALF / 3 + GAP;
      const high = low + HALF * 2 / 3 - 2 * GAP;
      group.add(new THREE.Mesh(prism(outline, low, high), plastic));
      const sticker = (geometry: THREE.BufferGeometry, colour: number): void => {
        // Both sides are drawn: a cap of the bottom layer is looked at from below.
        const material = new THREE.MeshStandardMaterial({ color: COLOURS[colour], roughness: 0.42, metalness: 0, emissive: "#000000", side: THREE.DoubleSide });
        materials.push(material);
        group.add(new THREE.Mesh(geometry, material));
      };
      if (piece.kind !== "half") sticker(flat(inset(outline, 0.07), piece.homeLayer > 0 ? high + 0.004 : low - 0.004), piece.cap);
      // The outer sides come in order round the outline: after the first corner (the middle of the puzzle) for a top or bottom piece, from the first corner for a half.
      const first = piece.kind === "half" ? 0 : 1;
      piece.homeSides.forEach((colour, i) => sticker(wall(outline[first + i], outline[first + i + 1], low, high), colour));
      this.groups[piece.id] = group;
      this.stickers[piece.id] = materials;
      this.root.add(group);
    }
    // A thin bar on the top along the cut, so that a child sees where the slash goes.
    const bar = new THREE.BoxGeometry(HALF * 2.36, 0.012, 0.055);
    const cut = new THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>(bar, new THREE.MeshBasicMaterial({ color: CUT_OPEN, transparent: true, opacity: 0.8 }));
    cut.position.y = HALF + 0.016;
    cut.rotation.y = (75 * Math.PI) / 180;
    this.scene.add(cut);
    return cut;
  }

  /** Stands every piece where this state has it, and colours the cut: green when the slash can be made, red when a corner lies across it. */
  private stand(cube: Cube): void {
    this.shown = cube;
    for (const piece of sq1Pieces(cube)) this.groups[piece.id].quaternion.copy(placement(piece));
    this.cut.material.color.set(sq1Facts(cube).slashOpen ? CUT_OPEN : CUT_BLOCKED);
    this.light();
    this.dirty = true;
  }

  private place(): void {
    const { yaw, pitch } = this.view;
    this.camera.position.set(DISTANCE * Math.sin(yaw) * Math.cos(pitch), DISTANCE * Math.sin(pitch), DISTANCE * Math.cos(yaw) * Math.cos(pitch));
    this.camera.lookAt(0, 0, 0);
    this.dirty = true;
  }

  // ----------------------------------------------------------------- public

  /** Shows this state at once, dropping any turn in progress. */
  show(cube: Cube): void {
    this.finishTurn(false);
    this.stand(cube);
  }

  /** Swings the pieces of one move round, then shows `after`, the puzzle that move leads to. */
  play(move: string, after: Cube, ms: number): Promise<void> {
    this.finishTurn(true);
    const ids = ms > 0 ? carried(this.shown, move) : [];
    if (ids.length === 0) {
      this.stand(after);
      return Promise.resolve();
    }
    const steps = move === "/" ? 0 : Number(move.slice(1));
    // The top turns clockwise seen from above: against the right-hand rule about +y. The bottom is counted from below, so it goes the other way.
    const angle = move === "/" ? Math.PI : (move[0] === "T" ? -steps : steps) * STEP;
    const pieces = ids.map((id) => ({ group: this.groups[id], from: this.groups[id].quaternion.clone() }));
    // A longer way round takes longer, but not in proportion: six steps are one sweep.
    const length = move === "/" ? 1.6 : 1 + 0.22 * (Math.abs(steps) - 1);
    return new Promise((done) => {
      this.turning = { axis: move === "/" ? SLASH_AXIS : UP, angle, started: performance.now(), ms: ms * length, pieces, after, done };
    });
  }

  private swing(turning: Turning, part: number): void {
    const eased = part < 0.5 ? 2 * part * part : 1 - (-2 * part + 2) ** 2 / 2;
    const round = new THREE.Quaternion().setFromAxisAngle(turning.axis, turning.angle * eased);
    for (const piece of turning.pieces) piece.group.quaternion.copy(round).multiply(piece.from);
    this.dirty = true;
  }

  private finishTurn(settle: boolean): void {
    const turning = this.turning;
    if (!turning) return;
    this.turning = null;
    // Standing the pieces from the state (not from the end of the swing) keeps the picture exact however many moves are played.
    if (settle) this.stand(turning.after);
    else for (const piece of turning.pieces) piece.group.quaternion.copy(piece.from);
    this.dirty = true;
    turning.done();
  }

  /** Makes the pieces a move would carry glow, to show which turn comes next. Null: nothing glows. */
  highlight(move: string | null): void {
    this.glowing = move;
    this.light();
  }

  /** Works out which pieces glow in the state now shown: the same move carries other pieces after every turn. */
  private light(): void {
    this.lit = new Set(this.glowing ? carried(this.shown, this.glowing) : []);
    for (const materials of this.stickers) for (const material of materials) material.emissiveIntensity = 0;
    this.dirty = true;
  }

  setInteractive(on: boolean): void {
    this.interactive = on;
  }

  resize = (): void => {
    const box = (this.canvas.parentElement ?? this.canvas).getBoundingClientRect();
    const width = Math.max(1, Math.floor(box.width));
    const height = Math.max(1, Math.floor(box.height));
    this.renderer.setSize(width, height, false);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.camera.aspect = width / height;
    // A tall, narrow space still has to hold the whole puzzle.
    this.camera.fov = width < height ? Math.min(60, 32 * (height / width)) : 32;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    this.finishTurn(false);
    this.canvas.removeEventListener("pointerdown", this.down);
    this.canvas.removeEventListener("pointermove", this.move);
    this.canvas.removeEventListener("pointerup", this.up);
    this.canvas.removeEventListener("pointercancel", this.up);
    this.canvas.removeEventListener("dblclick", this.homeView);
    this.canvas.removeEventListener("webglcontextrestored", this.redraw);
    this.scene.traverse((thing) => {
      if (!(thing instanceof THREE.Mesh)) return;
      thing.geometry.dispose();
      for (const material of Array.isArray(thing.material) ? thing.material : [thing.material]) material.dispose();
    });
    this.renderer.dispose();
  }

  // ------------------------------------------------------------------ frame

  private redraw = (): void => {
    this.dirty = true;
  };

  private tick = (now: number): void => {
    if (this.disposed) return;
    this.frame = requestAnimationFrame(this.tick);
    const turning = this.turning;
    if (turning) {
      const part = Math.min(1, (now - turning.started) / turning.ms);
      this.swing(turning, part);
      if (part >= 1) this.finishTurn(true);
    }
    if (this.lit.size > 0) {
      const glow = 0.22 + 0.2 * Math.sin(now / 170);
      for (const id of this.lit) {
        for (const material of this.stickers[id]) {
          material.emissive.copy(material.color);
          material.emissiveIntensity = glow;
        }
      }
      this.dirty = true;
    }
    if (this.options.showpiece && !this.drag) {
      this.view.yaw += 0.0035;
      this.place();
    }
    if (!this.dirty) return;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  };

  // ------------------------------------------------------------------ input

  private homeView = (): void => {
    this.view = { ...HOME_VIEW };
    this.place();
  };

  private down = (event: PointerEvent): void => {
    if (this.options.showpiece) return;
    this.drag = { x: event.clientX, y: event.clientY };
    this.canvas.setPointerCapture(event.pointerId);
  };

  private move = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag) return;
    this.view.yaw -= (event.clientX - drag.x) * 0.008;
    this.view.pitch = Math.max(-1.25, Math.min(1.25, this.view.pitch + (event.clientY - drag.y) * 0.008));
    drag.x = event.clientX;
    drag.y = event.clientY;
    this.place();
  };

  private up = (event: PointerEvent): void => {
    this.drag = null;
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
  };
}

/** How a piece stands: turned over about the slash line if it is flipped, then turned its steps about the upright. */
function placement(piece: Sq1Piece): THREE.Quaternion {
  const turned = new THREE.Quaternion().setFromAxisAngle(UP, piece.k * STEP);
  return piece.flipped ? turned.multiply(new THREE.Quaternion().setFromAxisAngle(SLASH_AXIS, Math.PI)) : turned;
}

/** The pieces a move carries from this state: a whole layer, or everything in the right half. */
function carried(cube: Cube, move: string): number[] {
  if (!SQ1.isMove(move)) return [];
  const pieces = sq1Pieces(cube);
  if (move[0] === "T") return pieces.filter((piece) => piece.layer === 1).map((piece) => piece.id);
  if (move[0] === "B") return pieces.filter((piece) => piece.layer === -1).map((piece) => piece.id);
  // Blocked, the slash carries nothing: there is nothing to show turning.
  if (!sq1Facts(cube).slashOpen) return [];
  return pieces.filter((piece) => (piece.kind === "half" ? piece.id === 17 : Math.cos(((piece.angle + 15) * Math.PI) / 180) > 1e-9)).map((piece) => piece.id);
}

/** A piece's outline at home, seen from above, counter-clockwise, starting at the middle of the puzzle (a half starts where the cut meets its first side). */
function homeOutline(piece: Sq1Piece): Point[] {
  const turn = (points: Point[], degrees: number): Point[] => {
    const cos = Math.cos((degrees * Math.PI) / 180);
    const sin = Math.sin((degrees * Math.PI) / 180);
    return points.map(([x, y]) => [(x * cos - y * sin) * HALF, (x * sin + y * cos) * HALF]);
  };
  // An edge is a thin triangle to the middle of a side; a corner is a kite to a corner of the cube; a half is the square cut along the 75 degree line.
  if (piece.kind === "edge") return turn([[0, 0], [1, -TAN15], [1, TAN15]], piece.homeAngle);
  if (piece.kind === "corner") return turn([[0, 0], [1, TAN15], [1, 1], [TAN15, 1]], piece.homeAngle - 45);
  return turn([[-TAN15, -1], [1, -1], [1, 1], [TAN15, 1]], piece.homeAngle);
}

/** A convex outline moved inwards by `by` on every side. */
function inset(points: readonly Point[], by: number): Point[] {
  const count = points.length;
  const lines = points.map((from, i) => {
    const to = points[(i + 1) % count];
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const direction: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
    // Counter-clockwise, the inside is on the left.
    return { at: [from[0] - direction[1] * by, from[1] + direction[0] * by] as Point, direction };
  });
  return lines.map((line, i) => {
    const before = lines[(i + count - 1) % count];
    const cross = before.direction[0] * line.direction[1] - before.direction[1] * line.direction[0];
    const along = ((line.at[0] - before.at[0]) * line.direction[1] - (line.at[1] - before.at[1]) * line.direction[0]) / cross;
    return [before.at[0] + before.direction[0] * along, before.at[1] + before.direction[1] * along];
  });
}

const outlineShape = (points: readonly Point[]): THREE.Shape => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** An upright solid on an outline. Laid down from the drawing plane, the model's back (+y) becomes -z. */
function prism(points: readonly Point[], low: number, high: number): THREE.BufferGeometry {
  const solid = new THREE.ExtrudeGeometry(outlineShape(points), { depth: high - low, bevelEnabled: false });
  solid.rotateX(-Math.PI / 2);
  solid.translate(0, low, 0);
  return solid;
}

/** A sticker lying flat at a height. */
function flat(points: readonly Point[], height: number): THREE.BufferGeometry {
  const patch = new THREE.ShapeGeometry(outlineShape(points));
  patch.rotateX(-Math.PI / 2);
  patch.translate(0, height, 0);
  return patch;
}

/** A sticker on the upright side between two corners of an outline, a little smaller than the side and just proud of it. */
function wall(from: Point, to: Point, low: number, high: number): THREE.BufferGeometry {
  const margin = 0.07;
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const along: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  // Counter-clockwise, the outside is on the right.
  const out: Point = [along[1] * 0.004, -along[0] * 0.004];
  const a: Point = [from[0] + along[0] * margin + out[0], from[1] + along[1] * margin + out[1]];
  const b: Point = [to[0] - along[0] * margin + out[0], to[1] - along[1] * margin + out[1]];
  const patch = new THREE.BufferGeometry();
  patch.setAttribute("position", new THREE.Float32BufferAttribute([a[0], low + margin, -a[1], b[0], low + margin, -b[1], b[0], high - margin, -b[1], a[0], high - margin, -a[1]], 3));
  patch.setIndex([0, 1, 2, 0, 2, 3]);
  patch.computeVertexNormals();
  return patch;
}

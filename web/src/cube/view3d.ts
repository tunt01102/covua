/**
 * The cube on screen: little blocks with coloured stickers, turned layer by
 * layer. It only draws. What the cube *is* lives in model.ts; this file is told
 * which colours to show and which layers to swing round, and reports when the
 * player drags a layer.
 */
import * as THREE from "three";

import { geometry, nameOfTurn, parseMove, type Cube } from "./model";

export const STICKER_COLOURS = ["#f5f4ee", "#c9242c", "#1f9d4b", "#f3d31d", "#f07c1c", "#2160d3"] as const;
const BODY = "#0d0f14";
const AXES = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const HOME_VIEW = { yaw: 0.62, pitch: 0.5 };

interface Turning {
  axis: number;
  /** Radians to go, signed by the right-hand rule. */
  angle: number;
  started: number;
  ms: number;
  cubies: THREE.Object3D[];
  after: Cube;
  done: () => void;
}

export type CubeSkin = "mirror";

export interface CubeViewOptions {
  /** Turns slowly by itself and takes no input: the cube on the front page. */
  showpiece?: boolean;
  /**
   * "mirror": the 3x3 drawn as a Mirror cube. Every block is the same gold, and they differ in thickness instead of
   * colour, so the puzzle loses its cube shape as soon as it is turned. It is the 3x3 all the same: a block is told
   * by the colours model.ts keeps for it, which here are never shown.
   */
  skin?: CubeSkin;
}

/** How thick the outer layers of a Mirror cube are, on the far and near side of each axis (left/right, bottom/top, back/front); the middle is 1. */
const MIRROR_THICK: readonly [number, number][] = [[0.62, 1.38], [1.3, 0.7], [0.78, 1.22]];
const MIRROR_GOLD = "#d8b24c";
/** Outward direction of each colour's home side: U R F D L B. */
const HOME_NORMAL: readonly [number, number, number][] = [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0, -1, 0], [-1, 0, 0], [0, 0, -1]];

export class CubeView {
  /** The player dragged a layer a quarter turn: its name, as a cuber writes it. */
  onDrag: ((move: string) => void) | null = null;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  private root = new THREE.Group();
  private pivot = new THREE.Group();
  private cubies = new Map<string, THREE.Group>();
  private stickers: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  /** Mirror cube: the block drawn in each place, and the shape of every block by where its home is. */
  private blocks = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>>();
  private blockShapes = new Map<string, { solid: THREE.BufferGeometry; lines: THREE.BufferGeometry }>();
  private litPlaces = new Set<string>();
  private turning: Turning | null = null;
  private lit = new Set<number>();
  private view = { ...HOME_VIEW };
  private frame = 0;
  private dirty = true;
  private disposed = false;
  private interactive = true;
  private drag: { kind: "orbit" | "sticker"; x: number; y: number; sticker: number; moved: boolean } | null = null;
  private observer: ResizeObserver | null = null;
  private n: number;

  constructor(private canvas: HTMLCanvasElement, cube: Cube, private options: CubeViewOptions = {}) {
    this.n = cube.n;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(new THREE.AmbientLight(0xffffff, 2.3));
    const key = new THREE.DirectionalLight(0xffffff, 1.9);
    key.position.set(4, 9, 7);
    const fill = new THREE.DirectionalLight(0xdfe8ff, 1.0);
    fill.position.set(-6, 2, -4);
    this.scene.add(key, fill, this.root, this.pivot);
    this.build(cube);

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

  private get mirror(): boolean {
    return this.options.skin === "mirror" && this.n === 3;
  }

  private build(cube: Cube): void {
    this.n = cube.n;
    for (const group of this.cubies.values()) this.root.remove(group);
    this.cubies.clear();
    this.stickers = [];
    this.blocks.clear();
    if (this.mirror) {
      this.buildMirror(cube);
      return;
    }
    const shape = geometry(cube.n);
    const body = new THREE.BoxGeometry(0.98, 0.98, 0.98);
    const plastic = new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.55, metalness: 0.1 });
    const patch = roundedSquare(0.84, 0.13);
    shape.stickers.forEach((sticker, index) => {
      const key = sticker.at.join(",");
      let cubie = this.cubies.get(key);
      if (!cubie) {
        cubie = new THREE.Group();
        cubie.position.set(sticker.at[0] / 2, sticker.at[1] / 2, sticker.at[2] / 2);
        cubie.userData.at = sticker.at;
        cubie.add(new THREE.Mesh(body, plastic));
        this.cubies.set(key, cubie);
        this.root.add(cubie);
      }
      const material = new THREE.MeshStandardMaterial({ color: STICKER_COLOURS[cube.s[index]], roughness: 0.42, metalness: 0, emissive: "#000000" });
      const mesh = new THREE.Mesh(patch, material);
      const normal = new THREE.Vector3(...sticker.normal);
      mesh.position.copy(normal).multiplyScalar(0.496);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      mesh.userData.index = index;
      cubie.add(mesh);
      this.stickers[index] = mesh;
    });
    this.place();
    this.dirty = true;
  }

  /** The Mirror cube: one group for each place, standing at the middle of the cube; the block in it is chosen and turned by paint(). */
  private buildMirror(cube: Cube): void {
    const range = (axis: number, at: number): [number, number] => (at === 0 ? [-0.5, 0.5] : at > 0 ? [0.5, 0.5 + MIRROR_THICK[axis][1]] : [-0.5 - MIRROR_THICK[axis][0], -0.5]);
    for (const piece of geometry(3).pieces) {
      const key = piece.at.join(",");
      if (!this.blockShapes.has(key)) {
        const spans = [0, 1, 2].map((axis) => range(axis, piece.at[axis]));
        const gap = 0.035;
        const solid = new THREE.BoxGeometry(spans[0][1] - spans[0][0] - gap, spans[1][1] - spans[1][0] - gap, spans[2][1] - spans[2][0] - gap);
        solid.translate((spans[0][0] + spans[0][1]) / 2, (spans[1][0] + spans[1][1]) / 2, (spans[2][0] + spans[2][1]) / 2);
        this.blockShapes.set(key, { solid, lines: new THREE.EdgesGeometry(solid) });
      }
      const place = new THREE.Group();
      place.userData.at = piece.at;
      place.userData.rest = [0, 0, 0];
      const block = new THREE.Mesh(this.blockShapes.get(key)!.solid, new THREE.MeshStandardMaterial({ color: MIRROR_GOLD, roughness: 0.4, metalness: 0.2, emissive: "#000000" }));
      block.userData.place = piece.at;
      block.add(new THREE.LineSegments(this.blockShapes.get(key)!.lines, new THREE.LineBasicMaterial({ color: "#4a3508" })));
      place.add(block);
      this.blocks.set(key, block);
      this.cubies.set(key, place);
      this.root.add(place);
    }
    this.paint(cube);
    this.place();
    this.dirty = true;
  }

  /** Mirror cube: puts in each place the block the colours say is there, turned the way they say. */
  private paintMirror(cube: Cube): void {
    const shape = geometry(3);
    for (const piece of shape.pieces) {
      const block = this.blocks.get(piece.at.join(","));
      if (!block) continue;
      // Each sticker's colour names the side that block face came from; from two of them (or one, for a centre) the turn is known.
      const now = piece.stickers.map((sticker) => new THREE.Vector3(...shape.stickers[sticker].normal));
      const home = piece.stickers.map((sticker) => new THREE.Vector3(...HOME_NORMAL[cube.s[sticker]]));
      const homeAt = home.reduce((sum, normal) => sum.addScaledVector(normal, 2), new THREE.Vector3());
      const shapeOf = this.blockShapes.get(`${homeAt.x},${homeAt.y},${homeAt.z}`);
      if (!shapeOf) continue;
      if (home.length === 1) {
        block.quaternion.setFromUnitVectors(home[0], now[0]);
      } else {
        const from = new THREE.Matrix4().makeBasis(home[0], home[1], new THREE.Vector3().crossVectors(home[0], home[1]));
        const to = new THREE.Matrix4().makeBasis(now[0], now[1], new THREE.Vector3().crossVectors(now[0], now[1]));
        block.quaternion.setFromRotationMatrix(to.multiply(from.transpose()));
      }
      block.geometry = shapeOf.solid;
      (block.children[0] as THREE.LineSegments).geometry = shapeOf.lines;
    }
    this.dirty = true;
  }

  private place(): void {
    const distance = this.n * 3.1 + 3.4;
    const { yaw, pitch } = this.view;
    this.camera.position.set(distance * Math.sin(yaw) * Math.cos(pitch), distance * Math.sin(pitch), distance * Math.cos(yaw) * Math.cos(pitch));
    this.camera.lookAt(0, 0, 0);
    this.dirty = true;
  }

  // ----------------------------------------------------------------- public

  /** Shows these colours at once, dropping any turn in progress. */
  show(cube: Cube): void {
    this.finishTurn(false);
    if (cube.n !== this.n) this.build(cube);
    this.paint(cube);
  }

  private paint(cube: Cube): void {
    if (this.mirror) return this.paintMirror(cube);
    this.stickers.forEach((mesh, index) => mesh.material.color.set(STICKER_COLOURS[cube.s[index]]));
    this.dirty = true;
  }

  /** Swings the layers of one move round, then shows `after`, the cube that move leads to. */
  play(move: string, after: Cube, ms: number): Promise<void> {
    this.finishTurn(true);
    const parsed = parseMove(this.n, move);
    if (!parsed || ms <= 0) {
      this.paint(after);
      return Promise.resolve();
    }
    const cubies = [...this.cubies.values()].filter((cubie) => parsed.layers.includes((this.n - 1 - (cubie.userData.at as number[])[parsed.axis]) / 2));
    for (const cubie of cubies) this.pivot.attach(cubie);
    // Clockwise seen from the positive end is a negative angle by the right-hand rule; three quarters is one the other way.
    const angle = parsed.turns === 3 ? Math.PI / 2 : (-Math.PI / 2) * parsed.turns;
    return new Promise((done) => {
      this.turning = { axis: parsed.axis, angle, started: performance.now(), ms: ms * (parsed.turns === 2 ? 1.5 : 1), cubies, after, done };
    });
  }

  private finishTurn(paint: boolean): void {
    const turning = this.turning;
    if (!turning) return;
    this.turning = null;
    this.pivot.rotation.set(0, 0, 0);
    this.pivot.updateMatrixWorld(true);
    for (const cubie of turning.cubies) {
      // The blocks never really change places: they go back, and the colours move instead.
      this.root.add(cubie);
      const at = (cubie.userData.rest ?? (cubie.userData.at as number[]).map((value) => value / 2)) as number[];
      cubie.position.set(at[0], at[1], at[2]);
      cubie.quaternion.identity();
    }
    if (paint) this.paint(turning.after);
    this.dirty = true;
    turning.done();
  }

  /** Makes the layers of a move glow, to show which turn comes next. Null: nothing glows. */
  highlight(move: string | null): void {
    this.lit.clear();
    this.litPlaces.clear();
    for (const block of this.blocks.values()) block.material.emissiveIntensity = 0;
    const parsed = move ? parseMove(this.n, move) : null;
    if (parsed && !parsed.whole && this.mirror) {
      for (const [key, place] of this.cubies) if (parsed.layers.includes((this.n - 1 - (place.userData.at as number[])[parsed.axis]) / 2)) this.litPlaces.add(key);
    } else if (parsed && !parsed.whole) {
      geometry(this.n).stickers.forEach((sticker, index) => {
        if (parsed.layers.includes((this.n - 1 - sticker.at[parsed.axis]) / 2)) this.lit.add(index);
      });
    }
    for (const mesh of this.stickers) mesh.material.emissiveIntensity = 0;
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
    // A tall, narrow space still has to hold the whole cube.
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
      const eased = part < 0.5 ? 2 * part * part : 1 - (-2 * part + 2) ** 2 / 2;
      this.pivot.rotation.set(0, 0, 0);
      this.pivot.rotateOnAxis(AXES[turning.axis], turning.angle * eased);
      this.dirty = true;
      if (part >= 1) this.finishTurn(true);
    }
    if (this.lit.size > 0) {
      const glow = 0.22 + 0.2 * Math.sin(now / 170);
      for (const index of this.lit) {
        const material = this.stickers[index].material;
        material.emissive.copy(material.color);
        material.emissiveIntensity = glow;
      }
      this.dirty = true;
    }
    if (this.litPlaces.size > 0) {
      const glow = 0.16 + 0.16 * Math.sin(now / 170);
      for (const key of this.litPlaces) {
        const material = this.blocks.get(key)!.material;
        material.emissive.set("#ffe9a8");
        material.emissiveIntensity = glow;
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

  private stickerAt(event: PointerEvent): number {
    const box = this.canvas.getBoundingClientRect();
    const point = new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(point, this.camera);
    const hit = ray.intersectObjects(this.root.children, true).find((entry) => (entry.object as THREE.Mesh).isMesh);
    const place = hit?.object.userData.place as number[] | undefined;
    if (hit && place && hit.face) {
      // A block of the Mirror cube: the face that was touched stands for the sticker of that place looking the same way, if it has one.
      const normal = hit.face.normal.clone().applyQuaternion(hit.object.quaternion).round();
      return geometry(this.n).index.get(`${place.join(",")}|${normal.x},${normal.y},${normal.z}`) ?? -1;
    }
    const index = hit?.object.userData.index;
    return typeof index === "number" ? index : -1;
  }

  private down = (event: PointerEvent): void => {
    if (this.options.showpiece) return;
    const sticker = this.interactive && !this.turning ? this.stickerAt(event) : -1;
    this.drag = { kind: sticker >= 0 ? "sticker" : "orbit", x: event.clientX, y: event.clientY, sticker, moved: false };
    this.canvas.setPointerCapture(event.pointerId);
  };

  private move = (event: PointerEvent): void => {
    const drag = this.drag;
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (drag.kind === "orbit") {
      this.view.yaw -= dx * 0.008;
      this.view.pitch = Math.max(-1.25, Math.min(1.25, this.view.pitch + dy * 0.008));
      drag.x = event.clientX;
      drag.y = event.clientY;
      this.place();
      return;
    }
    if (drag.moved || Math.hypot(dx, dy) < 14) return;
    drag.moved = true;
    const move = this.turnFromDrag(drag.sticker, dx, dy);
    if (move) this.onDrag?.(move);
  };

  private up = (event: PointerEvent): void => {
    this.drag = null;
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
  };

  /** Which quarter turn a drag across a sticker asks for: the layer the sticker is in, turning the way it was pulled. */
  private turnFromDrag(index: number, dx: number, dy: number): string | null {
    const sticker = geometry(this.n).stickers[index];
    const normal = new THREE.Vector3(...sticker.normal);
    const origin = new THREE.Vector3(sticker.at[0] / 2, sticker.at[1] / 2, sticker.at[2] / 2).addScaledVector(normal, 0.5);
    const onScreen = (point: THREE.Vector3): THREE.Vector2 => {
      const projected = point.clone().project(this.camera);
      return new THREE.Vector2(projected.x, -projected.y);
    };
    const from = onScreen(origin);
    const pull = new THREE.Vector2(dx, dy).normalize();
    let best: { tangent: THREE.Vector3; along: number } | null = null;
    for (const axis of AXES) {
      if (Math.abs(axis.dot(normal)) > 0.5) continue;
      const direction = onScreen(origin.clone().add(axis)).sub(from);
      if (direction.lengthSq() < 1e-8) continue;
      const along = direction.normalize().dot(pull);
      if (!best || Math.abs(along) > Math.abs(best.along)) best = { tangent: axis, along };
    }
    if (!best || Math.abs(best.along) < 0.5) return null;
    // Pulling a sticker along t turns its layer about n x t, the right-hand way.
    const about = new THREE.Vector3().crossVectors(normal, best.tangent);
    const axis = [Math.abs(about.x), Math.abs(about.y), Math.abs(about.z)].indexOf(1);
    if (axis < 0) return null;
    const rightHand = Math.sign(best.along) * Math.sign(about.getComponent(axis));
    const layer = (this.n - 1 - sticker.at[axis]) / 2;
    return nameOfTurn(this.n, axis, layer, rightHand > 0 ? 3 : 1);
  }

  /** Where a sticker is on the page, for tests that drag the cube as a player would. */
  screenOf(index: number): { x: number; y: number } {
    const sticker = geometry(this.n).stickers[index];
    const point = new THREE.Vector3(sticker.at[0] / 2, sticker.at[1] / 2, sticker.at[2] / 2).addScaledVector(new THREE.Vector3(...sticker.normal), 0.5).project(this.camera);
    const box = this.canvas.getBoundingClientRect();
    return { x: box.left + ((point.x + 1) / 2) * box.width, y: box.top + ((1 - point.y) / 2) * box.height };
  }
}

function roundedSquare(size: number, radius: number): THREE.ShapeGeometry {
  const half = size / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-half + radius, -half);
  shape.lineTo(half - radius, -half);
  shape.quadraticCurveTo(half, -half, half, -half + radius);
  shape.lineTo(half, half - radius);
  shape.quadraticCurveTo(half, half, half - radius, half);
  shape.lineTo(-half + radius, half);
  shape.quadraticCurveTo(-half, half, -half, half - radius);
  shape.lineTo(-half, -half + radius);
  shape.quadraticCurveTo(-half, -half, -half + radius, -half);
  return new THREE.ShapeGeometry(shape, 4);
}

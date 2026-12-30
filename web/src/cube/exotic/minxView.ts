/**
 * The Megaminx on screen: a dark twelve-sided body with 132 coloured stickers
 * and the name of each face written small on its middle. It only draws. What
 * the puzzle *is* lives in minx.ts; this file is told which colours to show and
 * which layer to swing round. Same surface as view3d.CubeView.
 */
import * as THREE from "three";

import type { Cube } from "../model";
import type { ExoticView, ExoticViewOptions } from "./kit";
import { MINX_FACES, PER_FACE, minxCarried, minxGeometry, minxRotation, parseMinx, type Vec } from "./minx";

/** White on top and grey beneath; each lower colour is the pale cousin of the one opposite it. */
export const MINX_COLOURS = ["#f5f4ee", "#d3262e", "#12903f", "#7a3cc8", "#f5d31c", "#1d5bd8", "#8a9099", "#f07c1c", "#a5e02c", "#f58fc4", "#ead9a6", "#5cc6f2"] as const;
const BODY = "#0d0f14";
/** Looking at F from above it, so that U, F, R and L all show. */
const HOME_VIEW = { yaw: 0, pitch: 0.74 };
const DISTANCE = 6.3;
/** How far the stickers, and then the letters, stand off the body. */
const LIFT = 0.006;
const LETTER_LIFT = 0.013;
/** The dark gap round a sticker, and how round its corners are. */
const MARGIN = 0.022;
const ROUND = 0.035;

const vec = (v: Vec): THREE.Vector3 => new THREE.Vector3(v[0], v[1], v[2]);

interface Turning {
  axis: THREE.Vector3;
  /** Radians to go, signed by the right-hand rule. */
  angle: number;
  started: number;
  ms: number;
  /** The whole puzzle turns (y), or one layer does. */
  whole: boolean;
  stickers: THREE.Object3D[];
  after: Cube;
  done: () => void;
}

export class MinxView implements ExoticView {
  /** Kept for the surface shared with CubeView: the buttons make the moves here, so nothing calls it. */
  onDrag: ((move: string) => void) | null = null;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 1, 40);
  /** Everything that turns with the puzzle. The letters are not in it: they name places, and places stay. */
  private root = new THREE.Group();
  private pivot = new THREE.Group();
  private stickers: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  private body: THREE.Mesh;
  private plastic: THREE.MeshStandardMaterial;
  /** While a layer turns the body is drawn twice, cut along the layer: the part that stays, and the part that goes round. */
  private below = new THREE.Plane();
  private above = new THREE.Plane();
  private plasticBelow: THREE.MeshStandardMaterial;
  private layerBody: THREE.Mesh;
  private caps: THREE.Mesh[] = [];
  private lids = new Map<number, THREE.BufferGeometry>();
  private owned: { dispose(): void }[] = [];
  private turning: Turning | null = null;
  private lit = new Set<number>();
  private view = { ...HOME_VIEW };
  private frame = 0;
  private dirty = true;
  private disposed = false;
  private interactive = true;
  private drag: { x: number; y: number } | null = null;
  private observer: ResizeObserver | null = null;

  constructor(private canvas: HTMLCanvasElement, cube: Cube, private options: ExoticViewOptions = {}) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.localClippingEnabled = true;
    this.scene.add(new THREE.AmbientLight(0xffffff, 2.3));
    const key = new THREE.DirectionalLight(0xffffff, 1.9);
    key.position.set(4, 9, 7);
    const fill = new THREE.DirectionalLight(0xdfe8ff, 1.0);
    fill.position.set(-6, 2, -4);
    this.scene.add(key, fill, this.root);
    this.root.add(this.pivot);

    const shape = minxGeometry();
    const solid = this.keep(bodyGeometry(shape.pentagons));
    this.plastic = this.keep(new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.55, metalness: 0.1 }));
    this.plasticBelow = this.keep(new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.55, metalness: 0.1, clippingPlanes: [this.below] }));
    const plasticAbove = this.keep(new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.55, metalness: 0.1, clippingPlanes: [this.above] }));
    this.body = new THREE.Mesh(solid, this.plastic);
    this.layerBody = new THREE.Mesh(solid, plasticAbove);
    this.layerBody.visible = false;
    this.root.add(this.body);
    this.pivot.add(this.layerBody);
    // Where the body is cut, it would look hollow: two dark lids close it, one on each part.
    const lid = this.keep(new THREE.MeshStandardMaterial({ color: BODY, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide }));
    for (const parent of [this.root, this.pivot]) {
      const cap = new THREE.Mesh(new THREE.BufferGeometry(), lid);
      cap.visible = false;
      parent.add(cap);
      this.caps.push(cap);
    }

    shape.polygons.forEach((polygon, index) => {
      const normal = vec(shape.normals[Math.floor(index / PER_FACE)]);
      const material = new THREE.MeshStandardMaterial({ color: MINX_COLOURS[cube.s[index]], roughness: 0.42, metalness: 0, emissive: "#000000" });
      const mesh = new THREE.Mesh(this.keep(patch(polygon.map(vec), normal)), this.keep(material));
      mesh.userData.index = index;
      this.root.add(mesh);
      this.stickers[index] = mesh;
    });
    MINX_FACES.forEach((name, face) => this.scene.add(this.letter(name, vec(shape.normals[face]))));

    canvas.addEventListener("pointerdown", this.down);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerup", this.up);
    canvas.addEventListener("pointercancel", this.up);
    canvas.addEventListener("dblclick", this.homeView);
    canvas.addEventListener("webglcontextrestored", this.redraw);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(canvas.parentElement ?? canvas);
    this.place();
    this.resize();
    this.frame = requestAnimationFrame(this.tick);
  }

  // ------------------------------------------------------------------ build

  private keep<T extends { dispose(): void }>(thing: T): T {
    this.owned.push(thing);
    return thing;
  }

  /** The name of a face, lying flat on its middle and reading upright from the home view. */
  private letter(name: string, normal: THREE.Vector3): THREE.Mesh {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const pen = canvas.getContext("2d")!;
    pen.font = `800 ${[0, 74, 58, 42][name.length]}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.lineJoin = "round";
    // Dark letters with a pale rim read on every one of the twelve colours.
    pen.lineWidth = 9;
    pen.strokeStyle = "rgba(255, 255, 255, 0.6)";
    pen.strokeText(name, size / 2, size / 2 + 4);
    pen.fillStyle = "rgba(13, 15, 20, 0.86)";
    pen.fillText(name, size / 2, size / 2 + 4);
    const texture = this.keep(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const mesh = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(0.46, 0.46)), this.keep(new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })));
    // Up on the page is up the face; on the top that is away from the viewer, and underneath toward them.
    const towards = Math.abs(normal.y) > 0.99 ? new THREE.Vector3(0, 0, -normal.y) : new THREE.Vector3(0, 1, 0);
    const up = towards.addScaledVector(normal, -towards.dot(normal)).normalize();
    const right = new THREE.Vector3().crossVectors(up, normal);
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, normal));
    mesh.position.copy(normal).multiplyScalar(1 + LETTER_LIFT);
    mesh.renderOrder = 1;
    return mesh;
  }

  /** The camera goes round the puzzle; the puzzle itself stays put, so the cut planes of a turn stay true. */
  private place(): void {
    const { yaw, pitch } = this.view;
    this.camera.position.set(DISTANCE * Math.sin(yaw) * Math.cos(pitch), DISTANCE * Math.sin(pitch), DISTANCE * Math.cos(yaw) * Math.cos(pitch));
    this.camera.lookAt(0, 0, 0);
    this.dirty = true;
  }

  // ----------------------------------------------------------------- public

  /** Shows these colours at once, dropping any turn in progress. */
  show(cube: Cube): void {
    this.finishTurn(false);
    this.paint(cube);
  }

  private paint(cube: Cube): void {
    this.stickers.forEach((mesh, index) => mesh.material.color.set(MINX_COLOURS[cube.s[index]]));
    this.dirty = true;
  }

  /** Swings the layer of one move round (or the whole puzzle, for y), then shows `after`, the puzzle that move leads to. */
  play(move: string, after: Cube, ms: number): Promise<void> {
    this.finishTurn(true);
    const parsed = parseMinx(move);
    const rotation = minxRotation(move);
    if (!parsed || !rotation || ms <= 0) {
      this.paint(after);
      return Promise.resolve();
    }
    const axis = vec(rotation.axis);
    const whole = parsed.face < 0;
    const stickers = whole ? [] : minxCarried(move).map((index) => this.stickers[index]);
    if (!whole) {
      for (const sticker of stickers) this.pivot.add(sticker);
      const cut = minxGeometry().cut;
      this.below.set(axis.clone().negate(), cut);
      this.above.set(axis, -cut);
      this.body.material = this.plasticBelow;
      this.layerBody.visible = true;
      const lid = this.lids.get(parsed.face) ?? this.keep(lidGeometry(parsed.face));
      this.lids.set(parsed.face, lid);
      this.caps.forEach((cap, i) => {
        cap.geometry = lid;
        // A hair apart, so the two lids never fight for the same pixels.
        cap.position.copy(axis).multiplyScalar(i === 0 ? -0.002 : 0.002);
        cap.visible = true;
      });
    }
    return new Promise((done) => {
      this.turning = { axis, angle: rotation.angle, started: performance.now(), ms: ms * (Math.abs(parsed.fifths) === 2 ? 1.5 : 1), whole, stickers, after, done };
    });
  }

  private finishTurn(paint: boolean): void {
    const turning = this.turning;
    if (!turning) return;
    this.turning = null;
    this.pivot.quaternion.identity();
    this.root.quaternion.identity();
    // The stickers never really change places: they go back, and the colours move instead.
    for (const sticker of turning.stickers) this.root.add(sticker);
    this.body.material = this.plastic;
    this.layerBody.visible = false;
    for (const cap of this.caps) cap.visible = false;
    if (paint) this.paint(turning.after);
    this.dirty = true;
    turning.done();
  }

  /** Makes the layer of a move glow, to show which turn comes next. Null, or a turn of the whole puzzle: nothing glows. */
  highlight(move: string | null): void {
    this.lit.clear();
    const parsed = move ? parseMinx(move) : null;
    if (move && parsed && parsed.face >= 0) for (const index of minxCarried(move)) this.lit.add(index);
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
    for (const thing of this.owned) thing.dispose();
    this.renderer.dispose();
  }

  /** Where the middle of a face is on the page, for tests. */
  screenOfFace(face: string): { x: number; y: number } {
    const index = Math.max(0, (MINX_FACES as readonly string[]).indexOf(face));
    this.camera.updateMatrixWorld();
    const point = vec(minxGeometry().normals[index]).project(this.camera);
    const box = this.canvas.getBoundingClientRect();
    return { x: box.left + ((point.x + 1) / 2) * box.width, y: box.top + ((1 - point.y) / 2) * box.height };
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
      (turning.whole ? this.root : this.pivot).quaternion.setFromAxisAngle(turning.axis, turning.angle * eased);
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

  // Moves are made with the buttons, so a drag anywhere, on the puzzle or off it, looks round it.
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

/** The twelve pentagons of the body, each a fan of three triangles. */
function bodyGeometry(pentagons: Vec[][]): THREE.BufferGeometry {
  const points: number[] = [];
  for (const pentagon of pentagons) {
    // The corners run clockwise seen from outside; a triangle must run the other way to face out.
    for (let j = 1; j < 4; j += 1) points.push(...pentagon[0], ...pentagon[j + 1], ...pentagon[j]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The five-sided face of the cut under a layer: where that plane crosses the five rims running down from the face. */
function lidGeometry(face: number): THREE.BufferGeometry {
  const shape = minxGeometry();
  const normal = vec(shape.normals[face]);
  const corners = shape.neighbours[face].map((a, j) => {
    const b = shape.neighbours[face][(j + 1) % 5];
    // The point on both neighbouring faces and on the cut: three planes, one point.
    const planes = new THREE.Matrix3().set(...shape.normals[a], ...shape.normals[b], ...shape.normals[face]).invert();
    return new THREE.Vector3(1, 1, shape.cut).applyMatrix3(planes);
  });
  const middle = normal.clone().multiplyScalar(shape.cut);
  const points: number[] = [];
  corners.forEach((corner, j) => points.push(...middle.toArray(), ...corners[(j + 1) % 5].toArray(), ...corner.toArray()));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** One sticker: its outline drawn in a little from the cuts, with rounded corners, standing just off the face. */
function patch(outline: THREE.Vector3[], normal: THREE.Vector3): THREE.BufferGeometry {
  const origin = outline[0].clone();
  const right = outline[1].clone().sub(origin).normalize();
  const up = new THREE.Vector3().crossVectors(normal, right);
  // Flat on the face, and anticlockwise as a shape likes it (the outline comes clockwise).
  const flat = outline.map((point) => new THREE.Vector2(point.clone().sub(origin).dot(right), point.clone().sub(origin).dot(up))).reverse();
  const count = flat.length;
  const sides = flat.map((point, i) => flat[(i + 1) % count].clone().sub(point).normalize());
  // Each side moves in by the margin; a corner is where two moved sides meet.
  const inset = flat.map((point, i) => {
    const before = sides[(i + count - 1) % count], after = sides[i];
    const a = point.clone().add(new THREE.Vector2(-before.y, before.x).multiplyScalar(MARGIN));
    const b = point.clone().add(new THREE.Vector2(-after.y, after.x).multiplyScalar(MARGIN));
    const t = ((b.x - a.x) * after.y - (b.y - a.y) * after.x) / (before.x * after.y - before.y * after.x);
    return a.addScaledVector(before, t);
  });
  const outlineShape = new THREE.Shape();
  inset.forEach((point, i) => {
    const previous = inset[(i + count - 1) % count], next = inset[(i + 1) % count];
    const from = point.clone().add(previous.clone().sub(point).setLength(Math.min(ROUND, previous.distanceTo(point) / 3)));
    const to = point.clone().add(next.clone().sub(point).setLength(Math.min(ROUND, next.distanceTo(point) / 3)));
    if (i === 0) outlineShape.moveTo(from.x, from.y);
    else outlineShape.lineTo(from.x, from.y);
    outlineShape.quadraticCurveTo(point.x, point.y, to.x, to.y);
  });
  outlineShape.closePath();
  const geometry = new THREE.ShapeGeometry(outlineShape, 4);
  geometry.applyMatrix4(new THREE.Matrix4().makeBasis(right, up, normal).setPosition(origin.addScaledVector(normal, LIFT)));
  return geometry;
}

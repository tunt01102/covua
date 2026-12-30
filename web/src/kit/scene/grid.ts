/**
 * A board played on the crossings of its lines: a slab with the lines drawn on
 * top, the marks that light up on it, and the sums between a point's name and
 * its place in the hall.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import type { ArenaLook } from "../../scene/arena";
import { radialTexture } from "../../scene/textures";

export type MarkKind = "select" | "move" | "capture" | "last" | "check" | "hint";

export interface GridSpec {
  cols: number;
  rows: number;
  /** Distance between two lines, in world units. */
  cell: number;
  /** Slab beyond the outermost lines. */
  margin: number;
  /** Radius of the pieces: marks are drawn round it. */
  piece: number;
  /** Colour of the slab's sides. */
  side: number;
  name(col: number, row: number): string;
  /** Draws the top. `at` gives the pixel of a crossing, `unit` the pixels in one cell. */
  draw(ctx: CanvasRenderingContext2D, size: { width: number; height: number; unit: number; at(col: number, row: number): [number, number] }): void;
}

const COLOURS: Record<MarkKind, number> = { select: 0xffc02e, move: 0x18b566, capture: 0xf0341f, last: 0xf2a516, check: 0xff2418, hint: 0x2f8dff };
const OPACITY: Record<MarkKind, number> = { select: 0.95, move: 0.85, capture: 0.92, last: 0.75, check: 0.95, hint: 0.9 };

interface Mark {
  group: THREE.Group;
  ring: THREE.Mesh;
  dot: THREE.Mesh;
  glow: THREE.Mesh;
  solid: THREE.MeshBasicMaterial;
  soft: THREE.MeshBasicMaterial;
  kind: MarkKind | null;
  pulse: boolean;
  age: number;
}

interface Ripple {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  age: number;
  life: number;
  reach: number;
}

export class GridBoard {
  readonly group = new THREE.Group();
  readonly width: number;
  readonly depth: number;
  private marks = new Map<string, Mark>();
  private ripples: Ripple[] = [];
  private names = new Map<string, [number, number]>();
  private disposables: { dispose(): void }[] = [];
  private hover: THREE.Mesh;
  private hoverMaterial: THREE.MeshBasicMaterial;
  private sideMaterial: THREE.MeshStandardMaterial;
  private topMaterial: THREE.MeshStandardMaterial;
  private trimMaterial: THREE.MeshStandardMaterial;
  private ringGeometry: THREE.BufferGeometry;
  private heavyRingGeometry: THREE.BufferGeometry;
  private dotGeometry: THREE.BufferGeometry;
  private glowGeometry: THREE.BufferGeometry;
  private glowMap: THREE.Texture;
  private elapsed = 0;

  constructor(readonly spec: GridSpec) {
    const { cols, rows, cell, margin, piece } = spec;
    this.width = (cols - 1) * cell + margin * 2;
    this.depth = (rows - 1) * cell + margin * 2;
    for (let col = 0; col < cols; col += 1) for (let row = 0; row < rows; row += 1) this.names.set(spec.name(col, row), [col, row]);

    this.sideMaterial = this.keep(new THREE.MeshStandardMaterial({ color: spec.side, roughness: 0.55, metalness: 0 }));
    const slab = new THREE.Mesh(this.keep(new RoundedBoxGeometry(this.width, 0.66, this.depth, 4, 0.07)), this.sideMaterial);
    slab.position.y = -0.332;
    slab.castShadow = true;
    slab.receiveShadow = true;
    this.group.add(slab);

    this.trimMaterial = this.keep(new THREE.MeshStandardMaterial({ color: 0x8a6a33, roughness: 0.3, metalness: 0.95, envMapIntensity: 1.3 }));
    const trim = new THREE.Mesh(this.keep(new RoundedBoxGeometry(this.width + 0.22, 0.14, this.depth + 0.22, 3, 0.06)), this.trimMaterial);
    trim.position.y = -0.6;
    trim.castShadow = true;
    this.group.add(trim);

    this.topMaterial = this.keep(new THREE.MeshStandardMaterial({ map: this.paint(), roughness: 0.62, metalness: 0, envMapIntensity: 0.55 }));
    // The camera's own lamp would otherwise burn a white patch into the lines.
    this.topMaterial.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directSpecular *= 0.08;");
    };
    const top = new THREE.Mesh(this.keep(new THREE.PlaneGeometry(this.width - 0.1, this.depth - 0.1)), this.topMaterial);
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.001;
    top.receiveShadow = true;
    this.group.add(top);

    this.ringGeometry = this.keep(new THREE.RingGeometry(piece * 1.04, piece * 1.17, 40));
    this.heavyRingGeometry = this.keep(new THREE.RingGeometry(piece * 1.04, piece * 1.27, 40));
    this.dotGeometry = this.keep(new THREE.CircleGeometry(piece * 0.36, 28));
    this.glowGeometry = this.keep(new THREE.PlaneGeometry(cell * 1.7, cell * 1.7));
    this.glowMap = this.keep(radialTexture("rgba(255,255,255,0.95)", "rgba(255,255,255,0)"));

    this.hoverMaterial = this.keep(new THREE.MeshBasicMaterial({ color: 0xffe3a0, transparent: true, opacity: 0, depthWrite: false }));
    this.hover = new THREE.Mesh(this.ringGeometry, this.hoverMaterial);
    this.hover.rotation.x = -Math.PI / 2;
    this.hover.renderOrder = 4;
    this.group.add(this.hover);

    const rippleGeometry = this.keep(new THREE.RingGeometry(0.82, 1, 48));
    for (let i = 0; i < 6; i += 1) {
      const material = this.keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      const mesh = new THREE.Mesh(rippleGeometry, material);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      mesh.renderOrder = 5;
      this.group.add(mesh);
      this.ripples.push({ mesh, material, age: 1, life: 1, reach: 1 });
    }
  }

  private keep<T extends { dispose(): void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }

  private paint(): THREE.CanvasTexture {
    const { cols, rows, cell, margin } = this.spec;
    const width = this.width - 0.1;
    const depth = this.depth - 0.1;
    const unit = 2048 / Math.max(width, depth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * unit);
    canvas.height = Math.round(depth * unit);
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
    const pad = (margin - 0.05) * unit;
    this.spec.draw(ctx, {
      width: canvas.width,
      height: canvas.height,
      unit: cell * unit,
      // Row 0 is nearest the "white" camera, which is the foot of the picture.
      at: (col, row) => [pad + col * cell * unit, pad + (rows - 1 - row) * cell * unit],
    });
    void cols;
    const texture = this.keep(new THREE.CanvasTexture(canvas));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    return texture;
  }

  /** Draws the top again: a font it uses has arrived. */
  repaint(): void {
    const old = this.topMaterial.map;
    this.topMaterial.map = this.paint();
    old?.dispose();
  }

  has(name: string): boolean {
    return this.names.has(name);
  }

  point(name: string, y = 0): THREE.Vector3 {
    const [col, row] = this.names.get(name) ?? [0, 0];
    const { cols, rows, cell } = this.spec;
    return new THREE.Vector3((col - (cols - 1) / 2) * cell, y, ((rows - 1) / 2 - row) * cell);
  }

  /** The crossing nearest a spot on the board, if it is near enough to be meant. */
  nearest(x: number, z: number): string | null {
    const { cols, rows, cell } = this.spec;
    const col = x / cell + (cols - 1) / 2;
    const row = (rows - 1) / 2 - z / cell;
    const c = Math.round(col);
    const r = Math.round(row);
    if (c < 0 || r < 0 || c >= cols || r >= rows || Math.hypot(col - c, row - r) > 0.56) return null;
    return this.spec.name(c, r);
  }

  private markAt(name: string): Mark {
    const known = this.marks.get(name);
    if (known) return known;
    const solid = this.keep(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    const soft = this.keep(new THREE.MeshBasicMaterial({ map: this.glowMap, transparent: true, opacity: 0, depthWrite: false }));
    const group = new THREE.Group();
    group.position.copy(this.point(name, 0.006));
    group.rotation.x = -Math.PI / 2;
    const ring = new THREE.Mesh(this.ringGeometry, solid);
    const dot = new THREE.Mesh(this.dotGeometry, solid);
    const glow = new THREE.Mesh(this.glowGeometry, soft);
    glow.position.z = -0.002;
    glow.renderOrder = 2;
    ring.renderOrder = 3;
    dot.renderOrder = 3;
    group.add(glow, ring, dot);
    group.visible = false;
    this.group.add(group);
    const mark: Mark = { group, ring, dot, glow, solid, soft, kind: null, pulse: false, age: 0 };
    this.marks.set(name, mark);
    return mark;
  }

  setMark(name: string, kind: MarkKind, pulse = false, delay = 0): void {
    if (!this.has(name)) return;
    const mark = this.markAt(name);
    mark.kind = kind;
    mark.pulse = pulse || kind === "check";
    mark.age = -delay;
    mark.solid.color.setHex(COLOURS[kind]);
    mark.soft.color.setHex(COLOURS[kind]);
    mark.dot.visible = kind === "move";
    mark.ring.visible = kind !== "move";
    mark.ring.geometry = kind === "capture" || kind === "check" ? this.heavyRingGeometry : this.ringGeometry;
    mark.group.visible = true;
  }

  clearMarks(kinds?: MarkKind[]): void {
    for (const mark of this.marks.values()) {
      if (!mark.kind || (kinds && !kinds.includes(mark.kind))) continue;
      mark.kind = null;
      mark.group.visible = false;
    }
  }

  /** Which marks are lit, for tests of the running game. */
  lit(): Record<string, MarkKind> {
    const out: Record<string, MarkKind> = {};
    for (const [name, mark] of this.marks) if (mark.kind) out[name] = mark.kind;
    return out;
  }

  setHover(name: string | null): void {
    this.hoverMaterial.opacity = name ? 0.55 : 0;
    this.hover.visible = name !== null;
    if (name) this.hover.position.copy(this.point(name, 0.01));
  }

  /** A ring of light rolling out from a point: a piece set down, or a blow. */
  ripple(at: THREE.Vector3, color: number, reach = 1, life = 0.6): void {
    const ripple = this.ripples.reduce((a, b) => (b.age / b.life > a.age / a.life ? b : a));
    ripple.age = 0;
    ripple.life = life;
    ripple.reach = reach;
    ripple.material.color.setHex(color);
    ripple.mesh.position.set(at.x, 0.014, at.z);
    ripple.mesh.visible = true;
  }

  update(delta: number): void {
    this.elapsed += delta;
    for (const mark of this.marks.values()) {
      if (!mark.kind) continue;
      mark.age += delta;
      const shown = THREE.MathUtils.clamp(mark.age / 0.16, 0, 1);
      const beat = mark.pulse ? 0.72 + 0.28 * Math.sin(this.elapsed * 5) : 1;
      mark.solid.opacity = OPACITY[mark.kind] * shown * beat;
      mark.soft.opacity = (mark.kind === "last" ? 0.22 : 0.42) * shown * beat;
      mark.group.scale.setScalar(0.7 + 0.3 * shown);
    }
    for (const ripple of this.ripples) {
      if (ripple.age >= ripple.life) continue;
      ripple.age += delta;
      const t = Math.min(1, ripple.age / ripple.life);
      ripple.mesh.scale.setScalar(0.15 + ripple.reach * (1 - (1 - t) ** 3));
      ripple.material.opacity = 0.85 * (1 - t) ** 1.5;
      ripple.mesh.visible = t < 1;
    }
  }

  applyArena(look: ArenaLook): void {
    this.trimMaterial.color.setHex(look.board.trim);
    // The slab keeps its wood, tinted a little towards the stone of the place.
    this.sideMaterial.color.setHex(this.spec.side).lerp(new THREE.Color(look.board.base), 0.25);
  }

  dispose(): void {
    for (const item of this.disposables) item.dispose();
    this.disposables = [];
  }
}

/** Planks for the canvas of a wooden board: a base tone with grain running along the longer side. */
export function drawWood(ctx: CanvasRenderingContext2D, width: number, height: number, base: string, grain: string, seed = 7): void {
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);
  let state = seed;
  const random = (): number => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
  ctx.strokeStyle = grain;
  for (let i = 0; i < 260; i += 1) {
    const x = random() * width;
    const sway = (random() - 0.5) * 34;
    ctx.globalAlpha = 0.05 + random() * 0.12;
    ctx.lineWidth = 1 + random() * 3.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + sway, height * 0.3, x - sway, height * 0.7, x + sway * 0.4, height);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** The Go table: boards of three sizes, the stones, and what is written over them. */
import * as THREE from "three";

import type { Faction } from "../../core/types";
import { drawWood, type GridSpec } from "../../kit/scene/grid";

export const LETTERS = "ABCDEFGHJKLMNOPQRST";
export const nameAt = (col: number, row: number): string => `${LETTERS[col]}${row + 1}`;

export const indexOf = (name: string, size: number): number => (Number(name.slice(1)) - 1) * size + LETTERS.indexOf(name[0]);

/** The dotted points a board of this size is marked with, and handicap stones stand on. */
export function starPoints(size: number): [number, number][] {
  const near = size === 9 ? 2 : 3;
  const far = size - 1 - near;
  const mid = (size - 1) / 2;
  const points: [number, number][] = [[near, near], [far, near], [near, far], [far, far], [mid, mid]];
  if (size === 19) points.push([near, mid], [far, mid], [mid, near], [mid, far]);
  return points;
}

/** Every board covers about the same stretch of table, whatever its size. */
export function boardSpec(size: number): GridSpec {
  const cell = size === 9 ? 0.98 : size === 13 ? 0.7 : 0.485;
  const margin = size === 9 ? 0.92 : size === 13 ? 0.78 : 0.68;
  return {
    cols: size,
    rows: size,
    cell,
    margin,
    piece: cell * 0.475,
    side: 0x8a5a26,
    name: nameAt,
    draw(ctx, { width, height, unit, at }) {
      drawWood(ctx, width, height, "#d8a558", "#7d4a18", 11);
      const ink = "#2b1a0c";
      ctx.strokeStyle = ink;
      ctx.fillStyle = ink;
      ctx.lineCap = "square";
      const last = size - 1;
      const thin = Math.max(2.2, unit * 0.022);
      for (let i = 0; i < size; i += 1) {
        ctx.lineWidth = i === 0 || i === last ? thin * 1.9 : thin;
        ctx.beginPath();
        ctx.moveTo(...at(i, 0));
        ctx.lineTo(...at(i, last));
        ctx.moveTo(...at(0, i));
        ctx.lineTo(...at(last, i));
        ctx.stroke();
      }
      for (const [col, row] of starPoints(size)) {
        ctx.beginPath();
        ctx.arc(...at(col, row), Math.max(6, unit * 0.075), 0, 7);
        ctx.fill();
      }
      const text = Math.min(unit * 0.3, 52);
      ctx.font = `600 ${text}px "Crimson Pro", Georgia, serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const out = (margin / cell) * unit * 0.74;
      const write = (label: string, x: number, y: number, turned: boolean): void => {
        ctx.save();
        ctx.translate(x, y);
        if (turned) ctx.rotate(Math.PI);
        ctx.fillText(label, 0, 0);
        ctx.restore();
      };
      for (let i = 0; i < size; i += 1) {
        const [x, bottom] = at(i, 0);
        const [, top] = at(i, last);
        write(LETTERS[i], x, bottom + out, false);
        write(LETTERS[i], x, top - out, true);
        const [left, y] = at(0, i);
        const [right] = at(last, i);
        write(String(i + 1), left - out, y, false);
        write(String(i + 1), right + out, y, true);
      }
    },
  };
}

// ------------------------------------------------------------------- stones

/** A lens of slate or shell, one unit in radius, lying on the board. */
const LENS = 0.4;
export const stoneGeometry = new THREE.LatheGeometry(
  Array.from({ length: 15 }, (_, i) => {
    const angle = -Math.PI / 2 + (i / 14) * Math.PI;
    return new THREE.Vector2(Math.max(0, Math.cos(angle)) ** 0.82, LENS * (1 + Math.sin(angle)) * 0.5 * 1.7);
  }),
  36,
);
stoneGeometry.computeBoundingBox();
/** How high a stone of radius 1 stands. */
export const STONE_HEIGHT = (stoneGeometry.boundingBox as THREE.Box3).max.y;

export const stoneMaterial = (side: Faction): THREE.MeshStandardMaterial =>
  side === "b"
    ? new THREE.MeshStandardMaterial({ color: 0x14151a, roughness: 0.42, metalness: 0.02, envMapIntensity: 0.75 })
    : new THREE.MeshStandardMaterial({ color: 0xcfcabd, roughness: 0.42, metalness: 0, envMapIntensity: 0.45 });

/** All the stones lying still: one draw call for each colour, however full the board. */
export class StoneField {
  readonly group = new THREE.Group();
  private meshes: Record<Faction, THREE.InstancedMesh>;
  private materials: Record<Faction, THREE.MeshStandardMaterial>;
  private stones = new Map<string, Faction>();

  constructor(private readonly place: (name: string) => THREE.Vector3, private readonly radius: number, capacity: number) {
    this.materials = { b: stoneMaterial("b"), w: stoneMaterial("w") };
    const make = (side: Faction): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(stoneGeometry, this.materials[side], capacity);
      mesh.count = 0;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    this.meshes = { b: make("b"), w: make("w") };
  }

  /** Where a stone really lies: a hand never sets it down dead centre. */
  spot(name: string): THREE.Vector3 {
    const at = this.place(name);
    const salt = name.charCodeAt(0) * 31 + Number(name.slice(1)) * 17;
    at.x += Math.sin(salt * 12.9898) * this.radius * 0.035;
    at.z += Math.cos(salt * 78.233) * this.radius * 0.035;
    return at;
  }

  set(name: string, side: Faction | null): void {
    if (side) this.stones.set(name, side);
    else this.stones.delete(name);
  }

  has(name: string): boolean {
    return this.stones.has(name);
  }

  entries(): Record<string, Faction> {
    return Object.fromEntries(this.stones);
  }

  flush(): void {
    const matrix = new THREE.Matrix4();
    const scale = new THREE.Vector3(this.radius, this.radius, this.radius);
    const still = new THREE.Quaternion();
    this.meshes.b.count = 0;
    this.meshes.w.count = 0;
    for (const [name, side] of this.stones) {
      const mesh = this.meshes[side];
      mesh.setMatrixAt(mesh.count, matrix.compose(this.spot(name), still, scale));
      mesh.count += 1;
    }
    this.meshes.b.instanceMatrix.needsUpdate = true;
    this.meshes.w.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const side of ["b", "w"] as const) {
      this.meshes[side].dispose();
      this.materials[side].dispose();
    }
  }
}

// ------------------------------------------------------------------ writing

export interface Inscription {
  /** Numbers or marks on stones, by point. */
  notes: Map<string, { text: string | null; on: Faction }>;
  /** Whose every point is, during the count: 0 nobody, 1 Black, 2 White. */
  owner: ArrayLike<number> | null;
  dead: ReadonlySet<string>;
  stones: Record<string, Faction>;
  turned: boolean;
}

/** One sheet of glass over the board, at the height of the stones, for everything written on them. */
export class Overlay {
  readonly mesh: THREE.Mesh;
  private canvas = document.createElement("canvas");
  private texture: THREE.CanvasTexture;
  private material: THREE.MeshBasicMaterial;
  private span: number;

  constructor(private readonly size: number, private readonly cell: number, radius: number) {
    this.span = size * cell;
    this.canvas.width = 1536;
    this.canvas.height = 1536;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 8;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(this.span, this.span), this.material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.position.y = STONE_HEIGHT * radius + 0.004;
    this.mesh.renderOrder = 6;
  }

  draw({ notes, owner, dead, stones, turned }: Inscription): void {
    const ctx = this.canvas.getContext("2d") as CanvasRenderingContext2D;
    const unit = this.canvas.width / this.size;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const at = (name: string): [number, number] => {
      const index = indexOf(name, this.size);
      return [((index % this.size) + 0.5) * unit, (this.size - 0.5 - Math.floor(index / this.size)) * unit];
    };
    if (owner) {
      for (let index = 0; index < owner.length; index += 1) {
        if (!owner[index]) continue;
        const name = nameAt(index % this.size, Math.floor(index / this.size));
        // A living stone speaks for itself; a square says who has everything else.
        if (stones[name] && !dead.has(name)) continue;
        const [x, y] = at(name);
        const half = unit * 0.17;
        ctx.fillStyle = owner[index] === 1 ? "#0e0f14" : "#fbf6e9";
        ctx.strokeStyle = owner[index] === 1 ? "rgba(255,240,205,0.85)" : "rgba(30,18,8,0.8)";
        ctx.lineWidth = unit * 0.035;
        ctx.beginPath();
        ctx.roundRect(x - half, y - half, half * 2, half * 2, half * 0.3);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    for (const [name, { text, on }] of notes) {
      if (owner && dead.has(name)) continue;
      const [x, y] = at(name);
      const ink = on === "b" ? "#ffe9b8" : "#1b1410";
      if (text === null) {
        ctx.strokeStyle = on === "b" ? "#ffb63d" : "#c2261a";
        ctx.lineWidth = unit * 0.055;
        ctx.beginPath();
        ctx.arc(x, y, unit * 0.2, 0, 7);
        ctx.stroke();
        continue;
      }
      ctx.fillStyle = ink;
      ctx.font = `700 ${unit * (text.length > 2 ? 0.36 : text.length > 1 ? 0.46 : 0.54)}px "Crimson Pro", Georgia, serif`;
      const box = ctx.measureText(text);
      ctx.save();
      ctx.translate(x, y);
      if (turned) ctx.rotate(Math.PI);
      ctx.fillText(text, 0, (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2);
      ctx.restore();
    }
    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.texture.dispose();
    this.material.dispose();
  }
}

/** A turned wooden bowl beside the board, with the prisoners its owner has taken lying in the lid. */
export class Bowl {
  readonly group = new THREE.Group();
  private readonly prisoners: THREE.InstancedMesh;
  private readonly owned: { dispose(): void }[] = [];
  private static readonly ROOM = 60;

  constructor(owner: Faction) {
    const wood = new THREE.MeshStandardMaterial({ color: owner === "b" ? 0x5a2f18 : 0x8a5a30, roughness: 0.42, metalness: 0, envMapIntensity: 0.8, side: THREE.DoubleSide });
    const profile = (points: [number, number][]): THREE.LatheGeometry => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 40);
    const bowlGeometry = profile([[0, 0], [0.34, 0], [0.62, 0.2], [0.68, 0.42], [0.56, 0.66], [0.5, 0.67], [0.6, 0.42], [0.54, 0.24], [0, 0.12]]);
    const lidGeometry = profile([[0, 0], [0.4, 0], [0.62, 0.12], [0.6, 0.15], [0.38, 0.05], [0, 0.04]]);
    const bowl = new THREE.Mesh(bowlGeometry, wood);
    const lid = new THREE.Mesh(lidGeometry, wood);
    lid.position.set(0, 0, 1.45);
    const material = stoneMaterial(owner);
    const own = new THREE.InstancedMesh(stoneGeometry, material, 26);
    const taken = stoneMaterial(owner === "b" ? "w" : "b");
    this.prisoners = new THREE.InstancedMesh(stoneGeometry, taken, Bowl.ROOM);
    this.prisoners.position.copy(lid.position);
    this.heap(own, 26, 0.44, 0.4);
    this.prisoners.count = 0;
    for (const mesh of [bowl, lid, own, this.prisoners]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.owned.push(wood, bowlGeometry, lidGeometry, material, taken, own, this.prisoners);
  }

  /** Stones lying in layers, each layer a ring and a half smaller than the one below. */
  private heap(mesh: THREE.InstancedMesh, count: number, base: number, radius: number): void {
    const matrix = new THREE.Matrix4();
    const size = new THREE.Vector3(0.15, 0.15, 0.15);
    let left = count;
    let index = 0;
    for (let layer = 0; left > 0 && layer < 6; layer += 1) {
      const reach = radius * (1 - layer * 0.17);
      const here = Math.min(left, Math.max(1, 11 - layer * 2));
      for (let i = 0; i < here; i += 1) {
        const inner = i >= 7;
        const angle = (i / (inner ? Math.max(1, here - 7) : Math.min(7, here))) * Math.PI * 2 + layer * 0.9;
        const out = here === 1 ? 0 : reach * (inner ? 0.42 : 1);
        const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(index * 5) * 0.16, 0, Math.cos(index * 3) * 0.16));
        mesh.setMatrixAt(index, matrix.compose(new THREE.Vector3(Math.cos(angle) * out, base + layer * 0.085 + Math.abs(Math.sin(index * 7)) * 0.02, Math.sin(angle) * out), tilt, size));
        index += 1;
      }
      left -= here;
    }
    mesh.count = index;
    mesh.instanceMatrix.needsUpdate = true;
  }

  setPrisoners(count: number): void {
    this.heap(this.prisoners, Math.min(Bowl.ROOM, count), 0.05, 0.36);
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const item of this.owned) item.dispose();
  }
}

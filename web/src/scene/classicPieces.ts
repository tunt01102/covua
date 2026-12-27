/**
 * The classic chess set.
 *
 * On the board every figure stands as a turned Staunton-style chess piece:
 * polished ivory for White, obsidian for Black, with metal collars and a jewel
 * in the crown pieces. A piece only becomes a living soldier for the length of
 * a capture duel (see PieceView.setForm), so the position stays readable as a
 * chess position the rest of the time.
 *
 * Everything here is procedural: lathe profiles for the bodies, an extruded
 * silhouette for the knight's head. No downloads, so it is sharp at any size.
 * Geometry is built once per rank and shared; materials are per piece so a
 * single figure can glow when hovered, selected or in check.
 */

import * as THREE from "three";
import type { Faction, PieceKind } from "../core/types";

/** Finished height of each rank, in board squares. */
export const CLASSIC_HEIGHT: Record<PieceKind, number> = {
  p: 0.62,
  r: 0.7,
  n: 0.8,
  b: 0.9,
  q: 1.02,
  k: 1.14,
};

/** Foot radius of each rank. */
const FOOT: Record<PieceKind, number> = {
  p: 0.25,
  r: 0.29,
  n: 0.29,
  b: 0.28,
  q: 0.31,
  k: 0.32,
};

const SEGMENTS = 56;

type Profile = [radius: number, height: number][];

/** The turned foot every rank stands on, as fractions of (foot radius, height). */
function footProfile(foot: number, rise: number): Profile {
  return [
    [0, 0],
    [foot, 0],
    [foot * 1.02, rise * 0.1],
    [foot, rise * 0.22],
    [foot * 0.9, rise * 0.3],
    [foot * 0.86, rise * 0.42],
    [foot * 0.92, rise * 0.52],
    [foot * 0.8, rise * 0.66],
    [foot * 0.62, rise * 0.86],
    [foot * 0.56, rise],
  ];
}

/** Smooths a hand-authored profile so the lathe reads as turned, not faceted. */
function lathe(profile: Profile, tension = 0.5): THREE.LatheGeometry {
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y)));
  // Catmull-Rom would overshoot the tight collars: sample densely along a
  // piecewise-linear path and let a light smoothing pass round the corners.
  const raw = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y));
  const points: THREE.Vector2[] = [];
  const steps = 6;
  for (let i = 0; i < raw.length - 1; i += 1) {
    for (let s = 0; s < steps; s += 1) {
      const t = (i + s / steps) / (raw.length - 1);
      const smooth = curve.getPoint(t);
      const linear = raw[i].clone().lerp(raw[i + 1], s / steps);
      points.push(linear.lerp(smooth, tension));
    }
  }
  points.push(raw[raw.length - 1].clone());
  // The axis ends must sit exactly on the axis, or the caps open into holes.
  if (raw[0].x === 0) points[0].x = 0;
  if (raw[raw.length - 1].x === 0) points[points.length - 1].x = 0;
  const geometry = new THREE.LatheGeometry(points, SEGMENTS);
  geometry.computeVertexNormals();
  return geometry;
}

interface Part {
  geometry: THREE.BufferGeometry;
  /** `body` takes the army's stone, `trim` its metal, `gem` its jewel. */
  role: "body" | "trim" | "gem";
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

function ring(radius: number, tube: number, y: number): Part {
  return {
    geometry: new THREE.TorusGeometry(radius, tube, 14, SEGMENTS),
    role: "trim",
    position: [0, y, 0],
    rotation: [Math.PI / 2, 0, 0],
  };
}

function pawnParts(): Part[] {
  const h = CLASSIC_HEIGHT.p;
  const f = FOOT.p;
  const body: Profile = [
    ...footProfile(f, h * 0.26),
    [f * 0.4, h * 0.44],
    [f * 0.34, h * 0.58],
    [f * 0.62, h * 0.63],
    [f * 0.66, h * 0.66],
    [f * 0.3, h * 0.69],
  ];
  return [
    { geometry: lathe(body), role: "body" },
    { geometry: new THREE.SphereGeometry(f * 0.56, 40, 28), role: "body", position: [0, h - f * 0.56, 0] },
    ring(f * 0.6, f * 0.06, h * 0.645),
  ];
}

function rookParts(): Part[] {
  const h = CLASSIC_HEIGHT.r;
  const f = FOOT.r;
  const top = f * 0.74;
  const body: Profile = [
    ...footProfile(f, h * 0.24),
    [f * 0.56, h * 0.4],
    [f * 0.54, h * 0.62],
    [f * 0.6, h * 0.68],
    [top, h * 0.72],
    [top, h * 0.84],
    [top * 0.74, h * 0.84],
    [top * 0.74, h * 0.78],
    [0, h * 0.78],
  ];
  const parts: Part[] = [{ geometry: lathe(body, 0.25), role: "body" }, ring(f * 0.6, f * 0.055, h * 0.69)];
  // Six merlons round the parapet.
  const merlons = 6;
  for (let i = 0; i < merlons; i += 1) {
    const angle = (i / merlons) * Math.PI * 2;
    const r = top * 0.87;
    parts.push({
      geometry: new THREE.BoxGeometry(top * 0.56, h * 0.16, top * 0.27),
      role: "body",
      position: [Math.sin(angle) * r, h * 0.92, Math.cos(angle) * r],
      rotation: [0, angle, 0],
    });
  }
  return parts;
}

function bishopParts(): Part[] {
  const h = CLASSIC_HEIGHT.b;
  const f = FOOT.b;
  const body: Profile = [
    ...footProfile(f, h * 0.2),
    [f * 0.36, h * 0.36],
    [f * 0.28, h * 0.52],
    [f * 0.6, h * 0.57],
    [f * 0.62, h * 0.595],
    [f * 0.3, h * 0.62],
    // The mitre: a pointed almond.
    [f * 0.46, h * 0.7],
    [f * 0.5, h * 0.76],
    [f * 0.4, h * 0.85],
    [f * 0.16, h * 0.925],
    [0, h * 0.94],
  ];
  return [
    { geometry: lathe(body), role: "body" },
    ring(f * 0.58, f * 0.055, h * 0.583),
    // The mitre's cut, read as an inlaid metal band across the brow.
    {
      geometry: new THREE.TorusGeometry(f * 0.45, f * 0.035, 10, SEGMENTS),
      role: "trim",
      position: [0, h * 0.775, 0],
      rotation: [Math.PI / 2 - 0.62, 0, 0],
    },
    { geometry: new THREE.SphereGeometry(f * 0.14, 24, 18), role: "gem", position: [0, h * 0.965, 0] },
  ];
}

function crownBody(kind: "q" | "k"): { body: Profile; rim: number; rimY: number } {
  const h = CLASSIC_HEIGHT[kind];
  const f = FOOT[kind];
  const top = kind === "q" ? 0.83 : 0.8;
  const rim = f * (kind === "q" ? 0.62 : 0.56);
  const body: Profile = [
    ...footProfile(f, h * 0.18),
    [f * 0.38, h * 0.34],
    [f * 0.28, h * 0.54],
    [f * 0.62, h * 0.6],
    [f * 0.64, h * 0.625],
    [f * 0.32, h * 0.65],
    [f * 0.36, h * 0.72],
    [rim, h * top],
    [rim * 0.78, h * top],
    [rim * 0.5, h * (top - 0.03)],
    [0, h * (top - 0.03)],
  ];
  return { body, rim, rimY: h * top };
}

function queenParts(): Part[] {
  const h = CLASSIC_HEIGHT.q;
  const f = FOOT.q;
  const { body, rim, rimY } = crownBody("q");
  const parts: Part[] = [
    { geometry: lathe(body), role: "body" },
    ring(f * 0.6, f * 0.055, h * 0.612),
    ring(rim * 0.9, f * 0.045, rimY - h * 0.012),
    // The dome inside the coronet and the ball that finishes it.
    { geometry: new THREE.SphereGeometry(rim * 0.62, 32, 22), role: "body", position: [0, rimY, 0], scale: [1, 0.72, 1] },
    { geometry: new THREE.SphereGeometry(f * 0.15, 24, 18), role: "gem", position: [0, h - f * 0.15, 0] },
  ];
  const points = 9;
  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    parts.push({
      geometry: new THREE.SphereGeometry(f * 0.105, 18, 14),
      role: "trim",
      position: [Math.sin(angle) * rim * 0.9, rimY + f * 0.1, Math.cos(angle) * rim * 0.9],
    });
  }
  return parts;
}

function kingParts(): Part[] {
  const h = CLASSIC_HEIGHT.k;
  const f = FOOT.k;
  const { body, rim, rimY } = crownBody("k");
  const crossBase = rimY + h * 0.035;
  const arm = h * 0.045;
  return [
    { geometry: lathe(body), role: "body" },
    ring(f * 0.6, f * 0.055, h * 0.612),
    ring(rim * 0.92, f * 0.05, rimY - h * 0.012),
    { geometry: new THREE.SphereGeometry(rim * 0.66, 32, 22), role: "body", position: [0, rimY, 0], scale: [1, 0.6, 1] },
    // The cross: an upright and a crossbar, in the army's metal.
    {
      geometry: new THREE.BoxGeometry(arm, h - crossBase, arm),
      role: "trim",
      position: [0, crossBase + (h - crossBase) / 2, 0],
    },
    {
      geometry: new THREE.BoxGeometry(arm * 2.9, arm, arm),
      role: "trim",
      position: [0, crossBase + (h - crossBase) * 0.62, 0],
    },
    { geometry: new THREE.SphereGeometry(arm * 0.62, 16, 12), role: "gem", position: [0, crossBase + (h - crossBase) * 0.62, arm * 0.5] },
  ];
}

/** The knight's head, drawn in profile (facing +X) and given thickness. */
function knightParts(): Part[] {
  const h = CLASSIC_HEIGHT.n;
  const f = FOOT.n;
  const plinth = h * 0.24;
  const u = h - plinth; // height available to the head
  const shape = new THREE.Shape();
  const p = (x: number, y: number): [number, number] => [x * u, y * u];
  shape.moveTo(...p(-0.3, 0));
  // Back of the neck, up to the poll.
  shape.bezierCurveTo(...p(-0.42, 0.3), ...p(-0.34, 0.66), ...p(-0.12, 0.86));
  // Ear.
  shape.lineTo(...p(-0.07, 1.0));
  shape.lineTo(...p(0.03, 0.87));
  // Forehead, down the long nose to the muzzle.
  shape.bezierCurveTo(...p(0.16, 0.84), ...p(0.34, 0.66), ...p(0.47, 0.5));
  shape.bezierCurveTo(...p(0.52, 0.44), ...p(0.5, 0.36), ...p(0.42, 0.35));
  // Mouth and jaw.
  shape.bezierCurveTo(...p(0.34, 0.34), ...p(0.28, 0.38), ...p(0.2, 0.44));
  shape.bezierCurveTo(...p(0.14, 0.48), ...p(0.1, 0.44), ...p(0.1, 0.38));
  // Throat sweeping forward into the chest.
  shape.bezierCurveTo(...p(0.12, 0.26), ...p(0.3, 0.2), ...p(0.32, 0));
  shape.closePath();

  const depth = f * 0.92;
  const bevel = f * 0.26;
  const head = new THREE.ExtrudeGeometry(shape, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 6,
    curveSegments: 28,
  });
  head.translate(0, 0, -(depth - bevel * 2) / 2);
  head.computeVertexNormals();

  const base: Profile = [...footProfile(f, plinth * 0.86), [f * 0.6, plinth], [0, plinth]];
  const eye = (side: number): Part => ({
    geometry: new THREE.SphereGeometry(f * 0.075, 14, 10),
    role: "gem",
    position: [u * 0.14, plinth + u * 0.7, side * depth * 0.46],
  });
  return [
    { geometry: lathe(base, 0.3), role: "body" },
    { geometry: head, role: "body", position: [0, plinth - u * 0.01, 0] },
    ring(f * 0.6, f * 0.055, plinth * 0.98),
    eye(1),
    eye(-1),
  ];
}

const BUILDERS: Record<PieceKind, () => Part[]> = {
  p: pawnParts,
  r: rookParts,
  n: knightParts,
  b: bishopParts,
  q: queenParts,
  k: kingParts,
};

const partCache = new Map<PieceKind, Part[]>();

function partsFor(kind: PieceKind): Part[] {
  let parts = partCache.get(kind);
  if (!parts) {
    parts = BUILDERS[kind]();
    partCache.set(kind, parts);
  }
  return parts;
}

/** The look of each army's set. */
const SET_LOOK: Record<
  Faction,
  { body: THREE.MeshPhysicalMaterialParameters; trim: THREE.MeshStandardMaterialParameters; gem: number; glow: number }
> = {
  // Polished ivory, gold collars, a sapphire.
  w: {
    body: {
      // Deliberately below paper white: the hall's key light and the bloom
      // pass would otherwise burn every highlight out to a flat glare.
      color: 0xb9ad94,
      roughness: 0.34,
      metalness: 0,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
      envMapIntensity: 0.8,
    },
    trim: { color: 0xc9983a, roughness: 0.3, metalness: 0.8, emissive: 0x3a2606, envMapIntensity: 1.4 },
    gem: 0x3f7dff,
    glow: 0x2a4d94,
  },
  // Obsidian, burnished copper collars, a ruby.
  b: {
    body: {
      color: 0x17171d,
      roughness: 0.16,
      metalness: 0.25,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.6,
    },
    trim: { color: 0xc8652f, roughness: 0.3, metalness: 0.8, emissive: 0x3a1206, envMapIntensity: 1.4 },
    gem: 0xff3a22,
    glow: 0x711a12,
  },
};

export interface ClassicPiece {
  group: THREE.Group;
  /** Body, trim and gem materials - owned by this piece, safe to animate. */
  materials: THREE.MeshStandardMaterial[];
  /** Emissive colour the body glows with when highlighted. */
  glow: number;
  dispose: () => void;
}

/**
 * Builds one chess piece standing on the origin, facing -Z for White and +Z
 * for Black (only the knight has a visible front).
 */
export function buildClassicPiece(kind: PieceKind, color: Faction): ClassicPiece {
  const look = SET_LOOK[color];
  const body = new THREE.MeshPhysicalMaterial(look.body);
  const trim = new THREE.MeshStandardMaterial(look.trim);
  const gem = new THREE.MeshStandardMaterial({
    color: look.gem,
    roughness: 0.12,
    metalness: 0.1,
    emissive: look.gem,
    emissiveIntensity: 0.4,
    envMapIntensity: 1.8,
  });
  body.emissive.setHex(look.glow);
  body.emissiveIntensity = 0;
  const byRole = { body, trim, gem };

  const group = new THREE.Group();
  group.name = `classic_${color}${kind}`;
  for (const part of partsFor(kind)) {
    const mesh = new THREE.Mesh(part.geometry, byRole[part.role]);
    if (part.position) mesh.position.set(...part.position);
    if (part.rotation) mesh.rotation.set(...part.rotation);
    if (part.scale) mesh.scale.set(...part.scale);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  // The knight's head is drawn facing +X; turn it to face the enemy.
  // Then a quarter-turn off the file, as knights are set on a real board, so
  // the head reads in profile from either player's seat.
  if (kind === "n") group.rotation.y = (color === "w" ? Math.PI / 2 : -Math.PI / 2) - 0.7;

  return {
    group,
    materials: [body, trim, gem],
    glow: look.glow,
    // Geometry is shared across the whole set and lives as long as the page.
    dispose: () => {
      body.dispose();
      trim.dispose();
      gem.dispose();
    },
  };
}

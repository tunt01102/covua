/**
 * The warhost: six living chess pieces of bright metal, built in code. They
 * replace the soldier's sculpt for every rank when the "warhost" fighting
 * style is on (core/fightStyle.ts).
 *
 *   footman     (pawn)   a compact bare-handed fighter in a smooth helm
 *   lancer      (knight) a horse-helmed rider on iron hooves with a great lance
 *   blademaster (bishop) a mitred duellist whose forearms are blades
 *   bastion     (rook)   a walking tower: battlements, tower shields, a gun port
 *   sorceress   (queen)  crowned and mantled, a burning orb above her hand
 *   sovereign   (king)   the tallest, crowned and caped, with a greatsword
 *
 * The idea of chess pieces come alive as armoured champions is an old one in
 * adventure stories; every shape here is this game's own, drawn from the
 * classic piece each figure stands for.
 *
 * Every body faces +Z, stands on y = 0 and fits inside one board tile. There
 * is no skinned skeleton: a body is a tree of joints (hips, knees, shoulders,
 * elbows, neck, waist) with rigid armour plates hung from them, and `update()`
 * poses the joints from how fast the figure is travelling and how far into a
 * blow it is, so the engine's hand-driven lunge / slide / topple paths carry
 * them.
 *
 * Geometry is shared by every body of a kind (and never disposed - it lives
 * as long as the page). Materials are per body, because each figure burns
 * away, fades and flashes on its own.
 */

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

import type { BeastBody } from "../core/fightStyle";
import type { Faction } from "../core/types";

export interface BeastState {
  /** Ground speed in world units per second. */
  speed: number;
  /** The hand-driven strike tilt: negative winding up, positive striking. */
  tilt: number;
  /** Seconds of animated time. */
  elapsed: number;
}

export interface Beast {
  readonly body: BeastBody;
  readonly group: THREE.Group;
  readonly materials: THREE.MeshStandardMaterial[];
  readonly meshes: THREE.Mesh[];
  /** Where a shot or a spell leaves from. Null for the bodies that fight hand to hand. */
  readonly muzzle: THREE.Object3D | null;
  /** Height of the body, for effects that sit on top of it. */
  readonly height: number;
  update(delta: number, state: BeastState): void;
  /** The gun kicks back (bastion only). No effect on the others. */
  fire(): void;
}

// ---------------------------------------------------------------- materials

/** plate: the armour. under: joints and under-suit. trim: edging. cloth: capes and plumes, of thin sheet metal. glow: eyes and gems. */
export type Slot = "plate" | "under" | "trim" | "cloth" | "glow";

export interface SlotLook {
  color: number;
  roughness: number;
  metalness: number;
}

/**
 * One metal for the whole body, as if each figure were cast in a single piece:
 * blue-silver with pale electrum edging against black iron edged in ember.
 */
const LOOKS: Record<Faction, Record<Slot, SlotLook>> = {
  w: {
    plate: { color: 0xb3c4e2, roughness: 0.24, metalness: 0.94 },
    under: { color: 0x56617d, roughness: 0.46, metalness: 0.78 },
    trim: { color: 0xe9dfc2, roughness: 0.2, metalness: 0.96 },
    cloth: { color: 0x6f86b8, roughness: 0.34, metalness: 0.88 },
    glow: { color: 0x9fe0ff, roughness: 0.35, metalness: 0.1 },
  },
  b: {
    plate: { color: 0x504d5e, roughness: 0.3, metalness: 0.92 },
    under: { color: 0x1d1b24, roughness: 0.5, metalness: 0.75 },
    trim: { color: 0xc9652a, roughness: 0.28, metalness: 0.95 },
    cloth: { color: 0x5a2a26, roughness: 0.36, metalness: 0.88 },
    glow: { color: 0xff7a3a, roughness: 0.35, metalness: 0.1 },
  },
};

// ----------------------------------------------------------------- geometry

const geometryCache = new Map<string, THREE.BufferGeometry>();
function shared(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geometry = geometryCache.get(key);
  if (!geometry) {
    geometry = make();
    geometryCache.set(key, geometry);
  }
  return geometry;
}

export type Pair = readonly [number, number];
const keyOf = (points: readonly Pair[]): string => points.map(([a, b]) => `${a},${b}`).join(";");

export const HALF = Math.PI / 2;

/** A box with softened edges. */
export const block = (w: number, h: number, d: number, round = 0.012): THREE.BufferGeometry =>
  shared(`block:${w}:${h}:${d}:${round}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.min(round, w / 2.2, h / 2.2, d / 2.2)));
export const ball = (r: number): THREE.BufferGeometry => shared(`ball:${r}`, () => new THREE.SphereGeometry(r, 20, 14));
/** The top half of a ball: shoulder caps, knee cops, helm domes. */
export const dome = (r: number): THREE.BufferGeometry => shared(`dome:${r}`, () => new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, HALF));
/** A cylinder standing on its base; `top` and `bottom` are radii. */
export const tube = (top: number, bottom: number, h: number, sides = 16): THREE.BufferGeometry =>
  shared(`tube:${top}:${bottom}:${h}:${sides}`, () => new THREE.CylinderGeometry(top, bottom, h, sides));
export const cone = (r: number, h: number, sides = 14): THREE.BufferGeometry => shared(`cone:${r}:${h}:${sides}`, () => new THREE.ConeGeometry(r, h, sides));
export const ring = (r: number, thick: number, arc = Math.PI * 2): THREE.BufferGeometry =>
  shared(`ring:${r}:${thick}:${arc}`, () => new THREE.TorusGeometry(r, thick, 8, 28, arc));
/**
 * A shape turned on a lathe about the Y axis from a profile of [radius, height]
 * points, bottom to top: greaves, cuirasses, helms, robes, lances.
 */
export const turned = (profile: readonly Pair[], sides = 20): THREE.BufferGeometry =>
  shared(`turned:${sides}:${keyOf(profile)}`, () =>
    new THREE.LatheGeometry(
      profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)),
      sides,
    ),
  );
/**
 * A flat plate cut to an outline in the XY plane and given thickness along Z
 * (centred on z = 0), with bevelled edges: blades, crests, shields, the horse's
 * head.
 */
export const plate = (outline: readonly Pair[], depth: number, bevel = 0.006): THREE.BufferGeometry =>
  shared(`plate:${depth}:${bevel}:${keyOf(outline)}`, () => {
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const body = Math.max(0.001, depth - bevel * 2);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: body, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1 });
    geometry.translate(0, 0, -body / 2);
    return geometry;
  });

export type Triple = [number, number, number];

export class Builder {
  readonly group = new THREE.Group();
  readonly materials: THREE.MeshStandardMaterial[] = [];
  readonly meshes: THREE.Mesh[] = [];
  private bySlot = new Map<Slot, THREE.MeshStandardMaterial>();

  constructor(private looks: Record<Slot, SlotLook>) {}

  material(slot: Slot): THREE.MeshStandardMaterial {
    let material = this.bySlot.get(slot);
    if (!material) {
      const look = this.looks[slot];
      material = new THREE.MeshStandardMaterial({
        color: look.color,
        roughness: look.roughness,
        metalness: look.metalness,
        // Capes and plates cut from a sheet are seen from both sides.
        side: slot === "cloth" ? THREE.DoubleSide : THREE.FrontSide,
      });
      material.envMapIntensity = slot === "plate" || slot === "trim" ? 1.5 : 1;
      this.bySlot.set(slot, material);
      this.materials.push(material);
    }
    return material;
  }

  /** Adds a part to `parent` at a position (and optional rotation / scale). */
  part(parent: THREE.Object3D, geometry: THREE.BufferGeometry, slot: Slot, at: Triple, turn: Triple = [0, 0, 0], scale: Triple = [1, 1, 1]): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, this.material(slot));
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    mesh.scale.set(...scale);
    parent.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  /** An empty joint to hang moving parts from. */
  joint(parent: THREE.Object3D, at: Triple): THREE.Group {
    const joint = new THREE.Group();
    joint.position.set(...at);
    parent.add(joint);
    return joint;
  }
}

// --------------------------------------------------------------------- frame

/** The proportions of one body. Lengths are in board tiles. */
export interface Frame {
  /** Height of the hip joints above the ground: the length of a leg. */
  leg: number;
  /** Hips to the line of the shoulders. */
  torso: number;
  /** Half the distance between the shoulder joints. */
  shoulder: number;
  /** Half the distance between the hip joints. */
  hip: number;
  /** Shoulder to wrist. */
  arm: number;
  /** Thickness of a thigh; everything else on a limb is sized from it. */
  limb: number;
  /** Radius of the helm. */
  head: number;
  /** Length of the neck. */
  neck: number;
}

interface Arm {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  /** At the wrist: weapons and fists hang here. */
  hand: THREE.Group;
}

interface Leg {
  hip: THREE.Group;
  knee: THREE.Group;
}

export interface Rig {
  frame: Frame;
  /** The hips: the whole body rides on this. */
  root: THREE.Group;
  /** Turns the trunk above the belt. */
  waist: THREE.Group;
  /** At the line of the shoulders. */
  chest: THREE.Group;
  head: THREE.Group;
  /** [0] is on +X (the figure's left), [1] on -X (its right, the weapon hand). */
  arms: [Arm, Arm];
  legs: [Leg, Leg];
}

/** One armoured segment of a limb, hanging down from its joint. */
function segment(b: Builder, joint: THREE.Object3D, length: number, top: number, bottom: number): void {
  b.part(
    joint,
    turned([
      [top * 0.72, -length],
      [bottom, -length * 0.9],
      [bottom * 1.08, -length * 0.62],
      [top * 1.1, -length * 0.24],
      [top, -length * 0.04],
      [top * 0.7, 0],
    ]),
    "plate",
    [0, 0, 0],
  );
}

/**
 * The joints of a two-legged body, with plain armoured limbs on them: thighs
 * and greaves, sabatons, upper arms, vambraces and fists. Trunk, helm and
 * everything that makes a rank itself are added by the caller.
 */
export function frameUp(b: Builder, frame: Frame, options: { fists?: boolean; feet?: "sabaton" | "hoof" | "none" } = {}): Rig {
  const { leg, torso, shoulder, hip, arm, limb, head, neck } = frame;
  const root = b.joint(b.group, [0, leg, 0]);
  const waist = b.joint(root, [0, torso * 0.22, 0]);
  const chest = b.joint(waist, [0, torso * 0.78, 0]);
  const headJoint = b.joint(chest, [0, neck + head * 0.85, 0]);
  // Neck: a ringed gorget.
  b.part(chest, tube(head * 0.5, head * 0.62, neck + head * 0.3, 14), "under", [0, (neck + head * 0.3) / 2 - 0.01, 0]);
  b.part(chest, ring(head * 0.6, head * 0.12), "trim", [0, 0.005, 0], [HALF, 0, 0]);

  const thigh = leg * 0.5;
  const shin = leg * 0.5;
  const upper = arm * 0.5;
  const fore = arm * 0.5;
  const feet = options.feet ?? "sabaton";

  const legs = ([1, -1] as const).map((side) => {
    const hipJoint = b.joint(root, [side * hip, 0, 0]);
    b.part(hipJoint, ball(limb * 1.02), "under", [0, 0, 0]);
    segment(b, hipJoint, thigh, limb, limb * 0.78);
    const knee = b.joint(hipJoint, [0, -thigh, 0]);
    b.part(knee, ball(limb * 0.8), "under", [0, 0, 0]);
    // Knee cop: a little dome over the joint, edged in gold.
    b.part(knee, dome(limb * 0.95), "plate", [0, 0, limb * 0.25], [HALF, 0, 0]);
    b.part(knee, ring(limb * 0.9, limb * 0.1), "trim", [0, 0, limb * 0.27]);
    segment(b, knee, shin * 0.9, limb * 0.86, limb * 0.62);
    if (feet === "sabaton") {
      // A pointed sabaton: heel block and a toe that tapers forward.
      b.part(knee, block(limb * 1.5, limb * 0.75, limb * 1.7), "plate", [0, -shin + limb * 0.38, limb * 0.15]);
      b.part(knee, cone(limb * 0.72, limb * 1.7, 4), "plate", [0, -shin + limb * 0.3, limb * 1.45], [HALF, Math.PI / 4, 0], [1, 1, 0.55]);
      b.part(knee, ring(limb * 0.66, limb * 0.11), "trim", [0, -shin * 0.86, 0], [HALF, 0, 0]);
    } else if (feet === "hoof") {
      // An iron hoof, flared at the ground, under a fetlock ring.
      b.part(knee, tube(limb * 0.7, limb * 1.12, limb * 1.1, 14), "under", [0, -shin + limb * 0.55, limb * 0.12]);
      b.part(knee, ring(limb * 1.08, limb * 0.12), "trim", [0, -shin + limb * 0.08, limb * 0.12], [HALF, 0, 0]);
      b.part(knee, ring(limb * 0.7, limb * 0.12), "trim", [0, -shin * 0.84, 0], [HALF, 0, 0]);
    }
    return { hip: hipJoint, knee };
  }) as [Leg, Leg];

  const arms = ([1, -1] as const).map((side) => {
    const shoulderJoint = b.joint(chest, [side * shoulder, -0.01, 0]);
    b.part(shoulderJoint, ball(limb * 0.92), "under", [0, 0, 0]);
    segment(b, shoulderJoint, upper, limb * 0.78, limb * 0.62);
    const elbow = b.joint(shoulderJoint, [0, -upper, 0]);
    b.part(elbow, ball(limb * 0.66), "under", [0, 0, 0]);
    b.part(elbow, dome(limb * 0.74), "plate", [0, 0, -limb * 0.2], [-HALF, 0, 0]);
    segment(b, elbow, fore * 0.92, limb * 0.74, limb * 0.56);
    b.part(elbow, ring(limb * 0.58, limb * 0.1), "trim", [0, -fore * 0.84, 0], [HALF, 0, 0]);
    const hand = b.joint(elbow, [0, -fore, 0]);
    if (options.fists !== false) b.part(hand, block(limb * 1.25, limb * 1.3, limb * 1.35, limb * 0.3), "plate", [0, -limb * 0.5, 0]);
    return { shoulder: shoulderJoint, elbow, hand };
  }) as [Arm, Arm];

  return { frame, root, waist, chest, head: headJoint, arms, legs };
}

/** A layered spaulder over each shoulder: `size` is the radius of the top lame. */
export function spaulders(b: Builder, rig: Rig, size: number, lames = 2): void {
  for (const [index, arm] of rig.arms.entries()) {
    const side = index === 0 ? 1 : -1;
    for (let i = 0; i < lames; i += 1) {
      const r = size * (1 - i * 0.16);
      b.part(arm.shoulder, dome(r), "plate", [side * size * 0.12, size * 0.1 - i * size * 0.3, 0], [0, 0, -side * (0.5 + i * 0.25)], [1, 0.72, 1.05]);
    }
    b.part(arm.shoulder, ring(size * 0.98, size * 0.07), "trim", [side * size * 0.12, size * 0.12, 0], [HALF, -side * 0.5, 0], [1, 1.05, 1]);
  }
}

/** A cuirass turned on the lathe and flattened front to back: the chest of most of the bodies. */
export function cuirass(b: Builder, rig: Rig, girth: number, depth = 0.74): void {
  const { torso } = rig.frame;
  // Belly and belt on the hips.
  b.part(rig.root, turned([
    [girth * 0.7, -torso * 0.06],
    [girth * 0.8, torso * 0.04],
    [girth * 0.68, torso * 0.2],
    [girth * 0.66, torso * 0.3],
  ]), "under", [0, 0, 0], [0, 0, 0], [1, 1, depth]);
  b.part(rig.root, ring(girth * 0.8, girth * 0.09), "trim", [0, torso * 0.03, 0], [HALF, 0, 0], [1, depth, 1]);
  // Breastplate on the waist joint, so it turns with the shoulders.
  b.part(rig.waist, turned([
    [girth * 0.66, 0],
    [girth * 0.82, torso * 0.2],
    [girth * 1.06, torso * 0.52],
    [girth * 1.1, torso * 0.68],
    [girth * 0.86, torso * 0.8],
    [girth * 0.4, torso * 0.86],
  ]), "plate", [0, 0, 0], [0, 0, 0], [1, 1, depth]);
}

/** Two glowing eyes behind a visor slit, on a head of radius `r`. */
export function eyes(b: Builder, head: THREE.Object3D, r: number, y = 0, spread = 0.36): void {
  for (const side of [1, -1]) b.part(head, ball(r * 0.13), "glow", [side * r * spread, y, r * 0.9], [0, 0, 0], [1.5, 0.55, 0.6]);
}

// --------------------------------------------------------------------- motion

/** How a body throws its blow. */
export type Blow = "punch" | "thrust" | "slash" | "brace" | "cast" | "cleave";

export interface Motion {
  blow: Blow;
  /** 1 = an ordinary stride; heavier bodies take shorter, slower steps. */
  stride: number;
  /** How far apart the hands are carried at rest (radians out from the side). */
  carry: number;
}

const WIND_FULL = 0.2;
const BLOW_FULL = 0.34;

/**
 * Poses the joints for one frame: breathing, the walk, and the wind-up and
 * release of the rank's own blow. Returns nothing; all state lives in `memory`.
 */
export function animate(rig: Rig, motion: Motion, memory: { stride: number; gait: number }, delta: number, state: BeastState): { wind: number; blow: number; gait: number } {
  const moving = THREE.MathUtils.clamp(state.speed / 1.1, 0, 1);
  memory.gait += (moving - memory.gait) * Math.min(1, delta * 8);
  const gait = memory.gait;
  memory.stride += delta * (4.5 + state.speed * 3.8) * motion.stride * gait;
  const step = Math.sin(memory.stride);
  const wind = THREE.MathUtils.clamp(-state.tilt / WIND_FULL, 0, 1);
  const blow = THREE.MathUtils.clamp(state.tilt / BLOW_FULL, 0, 1);
  const breath = Math.sin(state.elapsed * 1.6);
  const calm = 1 - Math.max(wind, blow);

  // Legs: a walk, and a braced stance (weapon-side foot back) for the blow.
  const swing = 0.62 * motion.stride * gait;
  const [left, right] = rig.legs;
  left.hip.rotation.x = -step * swing - wind * 0.34 - blow * 0.5;
  right.hip.rotation.x = step * swing + wind * 0.22 + blow * 0.42;
  left.knee.rotation.x = Math.max(0, -Math.cos(memory.stride)) * swing * 1.25 + wind * 0.5 + blow * 0.34;
  right.knee.rotation.x = Math.max(0, Math.cos(memory.stride)) * swing * 1.25 + wind * 0.3 + blow * 0.08;
  rig.root.position.y = rig.frame.leg - Math.abs(Math.cos(memory.stride)) * 0.016 * gait - wind * 0.035 - blow * 0.02 + breath * 0.003 * calm;
  rig.root.rotation.z = step * 0.035 * gait;

  // Trunk: counter-swing in the walk, coil and release in the blow.
  rig.waist.rotation.y = step * 0.16 * gait;
  rig.chest.rotation.x = breath * 0.012 * calm;
  rig.head.rotation.y = Math.sin(state.elapsed * 0.6) * 0.1 * calm * (1 - gait);
  rig.head.rotation.x = 0;

  // Arms at rest and in the walk.
  const [off, main] = rig.arms;
  const rest = (arm: Arm, side: number, phase: number): void => {
    arm.shoulder.rotation.set(phase * swing * 0.8 + breath * 0.02, 0, side * (motion.carry + breath * 0.012));
    arm.elbow.rotation.set(-0.22 - Math.max(0, -phase) * swing * 0.5 - gait * 0.25, 0, 0);
  };
  rest(off, 1, step);
  rest(main, -1, -step);

  const k = Math.max(wind, blow);
  if (k > 0) {
    const mix = (from: number, to: number): number => from + (to - from) * k;
    switch (motion.blow) {
      case "punch": {
        // Guard up, the weapon fist drawn to the ribs, then driven straight out.
        rig.waist.rotation.y += wind * 0.6 - blow * 0.55;
        main.shoulder.rotation.x = mix(main.shoulder.rotation.x, wind > 0 ? 0.55 : -1.5);
        main.elbow.rotation.x = mix(main.elbow.rotation.x, wind > 0 ? -2.0 : -0.08);
        off.shoulder.rotation.x = mix(off.shoulder.rotation.x, wind > 0 ? -1.0 : 0.35);
        off.elbow.rotation.x = mix(off.elbow.rotation.x, wind > 0 ? -1.5 : -1.7);
        break;
      }
      case "thrust": {
        // The lance couched under the arm, drawn back, then run through.
        rig.waist.rotation.y += wind * 0.42 - blow * 0.36;
        main.shoulder.rotation.x = mix(main.shoulder.rotation.x, wind > 0 ? 0.25 : -1.25);
        main.elbow.rotation.x = mix(main.elbow.rotation.x, wind > 0 ? -1.75 : -0.35);
        off.shoulder.rotation.x = mix(off.shoulder.rotation.x, wind > 0 ? -0.95 : -0.3);
        off.elbow.rotation.x = mix(off.elbow.rotation.x, -1.2);
        rig.chest.rotation.x += blow * 0.22;
        break;
      }
      case "slash": {
        // Both blades thrown wide and high, then scissored across the body.
        rig.waist.rotation.y += wind * 0.3 - blow * 0.3;
        for (const [arm, side] of [[off, 1], [main, -1]] as const) {
          arm.shoulder.rotation.x = mix(arm.shoulder.rotation.x, wind > 0 ? -2.3 : -0.95);
          arm.shoulder.rotation.z = mix(arm.shoulder.rotation.z, side * (wind > 0 ? 1.0 : -0.55));
          arm.elbow.rotation.x = mix(arm.elbow.rotation.x, wind > 0 ? -0.9 : -0.35);
        }
        rig.chest.rotation.x += blow * 0.3 - wind * 0.14;
        break;
      }
      case "brace": {
        // The tower plants itself and squares its shields to take the gun's kick.
        for (const [arm, side] of [[off, 1], [main, -1]] as const) {
          arm.shoulder.rotation.x = mix(arm.shoulder.rotation.x, -0.5);
          arm.shoulder.rotation.z = mix(arm.shoulder.rotation.z, side * 0.5);
          arm.elbow.rotation.x = mix(arm.elbow.rotation.x, -1.1);
        }
        rig.chest.rotation.x += -wind * 0.1 + blow * 0.2;
        break;
      }
      case "cast": {
        // The orb hand raised high to gather, then thrown forward; the other arm swept wide.
        main.shoulder.rotation.x = mix(main.shoulder.rotation.x, wind > 0 ? -2.75 : -1.45);
        main.shoulder.rotation.z = mix(main.shoulder.rotation.z, wind > 0 ? -0.3 : 0);
        main.elbow.rotation.x = mix(main.elbow.rotation.x, wind > 0 ? -0.5 : -0.1);
        off.shoulder.rotation.x = mix(off.shoulder.rotation.x, wind > 0 ? -0.5 : 0.3);
        off.shoulder.rotation.z = mix(off.shoulder.rotation.z, wind > 0 ? 1.0 : 0.6);
        rig.chest.rotation.x += -wind * 0.16 + blow * 0.2;
        rig.head.rotation.x = -wind * 0.25;
        break;
      }
      case "cleave": {
        // The greatsword taken up over the crown in both hands and brought down.
        rig.waist.rotation.y += wind * 0.2 - blow * 0.12;
        main.shoulder.rotation.x = mix(main.shoulder.rotation.x, wind > 0 ? -2.85 : -0.75);
        main.elbow.rotation.x = mix(main.elbow.rotation.x, wind > 0 ? -0.65 : -0.15);
        off.shoulder.rotation.x = mix(off.shoulder.rotation.x, wind > 0 ? -2.5 : -0.7);
        off.shoulder.rotation.z = mix(off.shoulder.rotation.z, wind > 0 ? -0.5 : -0.4);
        off.elbow.rotation.x = mix(off.elbow.rotation.x, wind > 0 ? -1.1 : -0.5);
        rig.chest.rotation.x += -wind * 0.2 + blow * 0.34;
        break;
      }
    }
  }
  return { wind, blow, gait };
}

interface Made {
  rig: Rig;
  motion: Motion;
  height: number;
  muzzle?: THREE.Object3D;
  /** Body-specific motion on top of the shared pose (capes, plumes, recoil). */
  extra?: (delta: number, state: BeastState, pose: { wind: number; blow: number; gait: number }) => void;
  fire?: () => void;
}

function finish(body: BeastBody, b: Builder, made: Made): Beast {
  const memory = { stride: 0, gait: 0 };
  return {
    body,
    group: b.group,
    materials: b.materials,
    meshes: b.meshes,
    muzzle: made.muzzle ?? null,
    height: made.height,
    fire: made.fire ?? (() => {}),
    update(delta, state) {
      const pose = animate(made.rig, made.motion, memory, delta, state);
      made.extra?.(delta, state, pose);
    },
  };
}

/** A cape hung from the back of the shoulders in three panels, so it can sway. */
export function cape(b: Builder, rig: Rig, width: number, length: number): THREE.Group[] {
  const panels: THREE.Group[] = [];
  for (const [index, x] of [-width * 0.34, 0, width * 0.34].entries()) {
    const hinge = b.joint(rig.chest, [x, -0.01, -rig.frame.shoulder * 0.42]);
    hinge.rotation.x = 0.16;
    b.part(
      hinge,
      plate([
        [-width * 0.19, 0],
        [width * 0.19, 0],
        [width * (0.24 + (index === 1 ? 0.02 : 0)), -length * (index === 1 ? 1 : 0.94)],
        [0, -length * (index === 1 ? 1.06 : 0.98)],
        [-width * (0.24 + (index === 1 ? 0.02 : 0)), -length * (index === 1 ? 1 : 0.94)],
      ], 0.012, 0.003),
      "cloth",
      [0, 0, 0],
    );
    panels.push(hinge);
  }
  // The clasp bar across the shoulders.
  b.part(rig.chest, tube(0.014, 0.014, width * 0.95, 8), "trim", [0, 0, -rig.frame.shoulder * 0.4], [0, 0, HALF]);
  return panels;
}

export function swayCape(panels: THREE.Group[], state: BeastState, pose: { wind: number; blow: number; gait: number }): void {
  panels.forEach((panel, index) => {
    panel.rotation.x = 0.14 + pose.gait * 0.16 + pose.blow * 0.08 + Math.sin(state.elapsed * 1.9 + index * 0.9) * (0.03 + pose.gait * 0.05);
    panel.rotation.z = Math.sin(state.elapsed * 1.3 + index * 1.7) * 0.03;
  });
}

// ------------------------------------------------------------------- footman

/** The pawn: the smallest and the plainest, and it fights with its hands. */
function buildFootman(color: Faction): Beast {
  const b = new Builder(LOOKS[color]);
  const frame: Frame = { leg: 0.37, torso: 0.23, shoulder: 0.118, hip: 0.052, arm: 0.27, limb: 0.04, head: 0.06, neck: 0.022 };
  const rig = frameUp(b, frame);
  cuirass(b, rig, 0.092);
  spaulders(b, rig, 0.05, 2);
  // Chest: a raised pawn-head boss, the rank's badge.
  b.part(rig.waist, dome(0.026), "trim", [0, frame.torso * 0.56, 0.07], [HALF, 0, 0], [1, 0.6, 1]);
  // Helm: a smooth round skull (the pawn's ball), a low comb and a visor slit.
  const r = frame.head;
  b.part(rig.head, ball(r), "plate", [0, 0, 0], [0, 0, 0], [1, 1.08, 1.04]);
  b.part(rig.head, plate([[-r * 1.02, -r * 0.2], [r * 0.2, r * 1.2], [r * 1.02, r * 0.86], [r * 0.9, -r * 0.2]], r * 0.2, 0.004), "trim", [0, r * 0.02, 0], [0, -HALF, 0]);
  b.part(rig.head, block(r * 1.5, r * 0.3, r * 0.5, 0.006), "under", [0, -r * 0.02, r * 0.72]);
  eyes(b, rig.head, r, -r * 0.02);
  b.part(rig.head, block(r * 1.2, r * 0.6, r * 0.7, 0.01), "plate", [0, -r * 0.62, r * 0.5]);
  // Knuckle studs: these fists are the weapon.
  for (const arm of rig.arms) for (const x of [-0.018, 0, 0.018]) b.part(arm.hand, cone(0.011, 0.03, 6), "trim", [x, -0.035, 0.036], [HALF, 0, 0]);
  return finish("footman", b, { rig, motion: { blow: "punch", stride: 1.1, carry: 0.14 }, height: 0.82 });
}

// -------------------------------------------------------------------- lancer

/** The horse's head in profile (nose towards +X), as on the chess knight. */
const HORSE_HEAD: readonly Pair[] = [
  [-0.062, -0.07],
  [-0.07, 0.0],
  [-0.058, 0.07],
  [-0.03, 0.118],
  [-0.012, 0.165],
  [0.012, 0.128],
  [0.045, 0.108],
  [0.092, 0.05],
  [0.13, -0.008],
  [0.142, -0.05],
  [0.12, -0.075],
  [0.085, -0.062],
  [0.05, -0.03],
  [0.03, -0.07],
];

/**
 * The head cut from its profile and then carved: narrow at the nose and at the
 * ears, full at the cheek, so it reads as a horse from the front as well as
 * from the side.
 */
function horseHead(): THREE.BufferGeometry {
  return shared("horse-head", () => {
    const geometry = plate(HORSE_HEAD, 0.12, 0.016).clone();
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i += 1) {
      const x = position.getX(i);
      const y = position.getY(i);
      const nose = THREE.MathUtils.smoothstep(x, 0.0, 0.14);
      const crown = THREE.MathUtils.smoothstep(y, 0.07, 0.165);
      position.setZ(i, position.getZ(i) * (1 - nose * 0.48) * (1 - crown * 0.55));
    }
    geometry.computeVertexNormals();
    return geometry;
  });
}

/** The lance's turn at the wrist when it is carried upright beside the body. */
const LANCE_AT_REST = 0.12;

/** The knight: a horse-helmed rider on iron hooves, with a lance as long as it is tall. */
function buildLancer(color: Faction): Beast {
  const b = new Builder(LOOKS[color]);
  const frame: Frame = { leg: 0.4, torso: 0.26, shoulder: 0.15, hip: 0.07, arm: 0.3, limb: 0.052, head: 0.07, neck: 0.03 };
  const rig = frameUp(b, frame, { feet: "hoof" });
  cuirass(b, rig, 0.122);
  spaulders(b, rig, 0.078, 3);
  // Tassets: two plates over the thighs.
  for (const side of [1, -1]) b.part(rig.root, plate([[-0.045, 0], [0.045, 0], [0.036, -0.11], [0, -0.135], [-0.036, -0.11]], 0.02), "plate", [side * 0.07, -0.005, 0.06], [-0.12, 0, 0]);
  b.part(rig.waist, plate([[0, 0.05], [0.04, 0], [0, -0.05], [-0.04, 0]], 0.02), "trim", [0, frame.torso * 0.52, 0.094]);
  // Helm: the horse's head, thick and bevelled like the carved piece, with a
  // steel mane down the back of the neck and a plume.
  const head = rig.head;
  b.part(head, horseHead(), "plate", [0, 0, 0.0], [0, -HALF, 0]);
  b.part(head, plate([[-0.07, -0.06], [-0.08, 0.02], [-0.062, 0.1], [-0.02, 0.17], [-0.03, 0.09], [-0.045, 0.02], [-0.045, -0.06]], 0.03, 0.006), "trim", [0, 0.008, 0], [0, -HALF, 0]);
  for (const side of [1, -1]) {
    b.part(head, cone(0.018, 0.06, 5), "plate", [side * 0.034, 0.135, -0.012], [-0.25, 0, -side * 0.2]);
    b.part(head, ball(0.012), "glow", [side * 0.05, 0.048, 0.04], [0, 0, 0], [0.5, 1, 1.4]);
    b.part(head, ball(0.008), "under", [side * 0.034, -0.045, 0.128]);
  }
  // Bridle band across the nose.
  b.part(head, block(0.108, 0.014, 0.03, 0.004), "trim", [0, -0.012, 0.096], [0.6, 0, 0]);
  const plume = b.joint(head, [0, 0.16, -0.02]);
  b.part(plume, plate([[0, 0], [0.02, 0.05], [-0.01, 0.11], [-0.07, 0.13], [-0.14, 0.08], [-0.17, 0.0], [-0.1, 0.05], [-0.05, 0.04]], 0.016, 0.004), "cloth", [0, 0, 0], [0, -HALF, 0]);

  // The lance: turned in one piece, with a vamplate to guard the hand.
  const lance = b.joint(rig.arms[1].hand, [0, -0.02, 0]);
  lance.rotation.x = LANCE_AT_REST;
  b.part(lance, turned([
    [0.012, -0.26],
    [0.02, -0.25],
    [0.016, -0.06],
    [0.02, -0.02],
    [0.085, 0.0],
    [0.09, 0.012],
    [0.04, 0.05],
    [0.034, 0.12],
    [0.022, 0.42],
    [0.0, 0.62],
  ], 18), "plate", [0, 0, 0]);
  b.part(lance, ring(0.088, 0.008), "trim", [0, 0.008, 0], [HALF, 0, 0]);
  b.part(lance, ring(0.036, 0.006), "trim", [0, 0.12, 0], [HALF, 0, 0]);
  b.part(lance, ball(0.022), "trim", [0, -0.265, 0]);
  // A small heater shield on the other arm.
  b.part(rig.arms[0].elbow, plate([[-0.07, 0.07], [0.07, 0.07], [0.07, -0.02], [0, -0.12], [-0.07, -0.02]], 0.022, 0.006), "plate", [0.045, -0.07, 0.0], [0, HALF, 0]);
  b.part(rig.arms[0].elbow, plate([[0, 0.035], [0.028, 0], [0, -0.05], [-0.028, 0]], 0.012, 0.003), "trim", [0.06, -0.07, 0.0], [0, HALF, 0]);

  return finish("lancer", b, {
    rig,
    motion: { blow: "thrust", stride: 1.25, carry: 0.16 },
    height: 0.98,
    extra(_delta, state, pose) {
      plume.rotation.x = -pose.gait * 0.5 - pose.blow * 0.4 + Math.sin(state.elapsed * 2.4) * 0.06;
      // Carried upright at rest, couched forward on the move, and laid along
      // the arm for the thrust.
      const carried = LANCE_AT_REST + pose.gait * 1.8;
      lance.rotation.x = carried + (Math.PI - carried) * Math.max(pose.wind, pose.blow);
      rig.head.rotation.x = -pose.wind * 0.3 + pose.blow * 0.25;
    },
  });
}

// --------------------------------------------------------------- blademaster

/** A long single-edged blade, tip towards +Y. */
const ARM_BLADE: readonly Pair[] = [
  [-0.012, -0.02],
  [0.03, -0.03],
  [0.042, 0.06],
  [0.03, 0.22],
  [0.004, 0.36],
  [-0.014, 0.2],
];

/** The bishop: a mitred duellist with a blade for each forearm and a halo of steel behind its head. */
function buildBlademaster(color: Faction): Beast {
  const b = new Builder(LOOKS[color]);
  const frame: Frame = { leg: 0.43, torso: 0.27, shoulder: 0.13, hip: 0.058, arm: 0.3, limb: 0.044, head: 0.062, neck: 0.034 };
  const rig = frameUp(b, frame, { fists: false });
  cuirass(b, rig, 0.1, 0.7);
  spaulders(b, rig, 0.06, 2);
  // Shoulder fins sweeping up and out.
  for (const [index, arm] of rig.arms.entries()) {
    const side = index === 0 ? 1 : -1;
    b.part(arm.shoulder, plate([[0, 0], [0.05, 0.02], [0.13, 0.12], [0.06, 0.07], [0.0, 0.05]], 0.016, 0.004), "plate", [side * 0.03, 0.03, 0], [0, side > 0 ? 0 : Math.PI, 0]);
  }
  // A long split fauld, like the skirts of the carved bishop.
  for (const side of [1, -1]) {
    b.part(rig.root, plate([[-0.05, 0], [0.05, 0], [0.04, -0.17], [0.0, -0.22], [-0.03, -0.16]], 0.014, 0.004), "plate", [side * 0.06, -0.01, 0.055], [-0.1, side * 0.3, 0]);
    b.part(rig.root, plate([[-0.05, 0], [0.05, 0], [0.04, -0.15], [0.0, -0.19], [-0.03, -0.14]], 0.014, 0.004), "plate", [side * 0.06, -0.01, -0.055], [0.12, -side * 0.3, 0]);
  }
  b.part(rig.waist, plate([[0, 0.06], [0.014, 0.014], [0.05, 0], [0.014, -0.014], [0, -0.08], [-0.014, -0.014], [-0.05, 0], [-0.014, 0.014]], 0.014, 0.003), "trim", [0, frame.torso * 0.54, 0.078]);
  // Helm: the bishop's mitre, tall and pointed, with the diagonal cut across it.
  const r = frame.head;
  const head = rig.head;
  b.part(head, turned([
    [r * 0.72, -r * 0.9],
    [r * 0.98, -r * 0.4],
    [r * 1.02, r * 0.2],
    [r * 0.8, r * 0.95],
    [r * 0.42, r * 1.7],
    [0.0, r * 2.35],
  ]), "plate", [0, 0, 0]);
  b.part(head, block(r * 2.3, r * 0.16, r * 0.5, 0.004), "under", [0, r * 0.95, r * 0.55], [0, 0, 0.62]);
  b.part(head, ball(r * 0.2), "trim", [0, r * 2.4, 0]);
  b.part(head, ring(r * 1.0, r * 0.09), "trim", [0, -r * 0.35, 0], [HALF, 0, 0]);
  b.part(head, block(r * 1.3, r * 0.2, r * 0.4, 0.004), "under", [0, r * 0.02, r * 0.82]);
  eyes(b, head, r, r * 0.02, 0.3);
  // The halo: a ring of steel with rays, floating behind the mitre.
  const halo = b.joint(rig.chest, [0, frame.neck + r * 1.5, -0.075]);
  b.part(halo, ring(0.135, 0.01), "trim", [0, 0, 0]);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    b.part(halo, cone(0.014, 0.07, 4), "plate", [Math.cos(a) * 0.168, Math.sin(a) * 0.168, 0], [0, 0, a - HALF]);
  }
  // Blades in place of hands, edge outwards.
  for (const [index, arm] of rig.arms.entries()) {
    const side = index === 0 ? 1 : -1;
    b.part(arm.elbow, plate(ARM_BLADE, 0.014, 0.005), "plate", [side * 0.012, -0.06, 0.005], [Math.PI, side > 0 ? 0 : Math.PI, 0]);
    b.part(arm.elbow, plate([[-0.016, 0.0], [0.034, -0.008], [0.04, 0.05], [-0.016, 0.05]], 0.022, 0.004), "trim", [side * 0.012, -0.07, 0.005], [Math.PI, side > 0 ? 0 : Math.PI, 0]);
  }
  return finish("blademaster", b, {
    rig,
    motion: { blow: "slash", stride: 1.2, carry: 0.2 },
    height: 0.98,
    extra(delta, state, pose) {
      halo.rotation.z += delta * (0.5 + pose.wind * 5 + pose.blow * 3);
      halo.position.y = frame.neck + r * 1.5 + Math.sin(state.elapsed * 1.4) * 0.008;
    },
  });
}

// ------------------------------------------------------------------- bastion

/** The rook: a walking tower. Battlements for a collar, tower shields on its arms, a gun in its chest. */
function buildBastion(color: Faction): Beast {
  const b = new Builder(LOOKS[color]);
  const frame: Frame = { leg: 0.44, torso: 0.38, shoulder: 0.235, hip: 0.105, arm: 0.4, limb: 0.074, head: 0.06, neck: 0.0 };
  const rig = frameUp(b, frame);
  const { torso } = frame;
  // The keep: a round tower for a trunk, banded with courses of stone-cut plate.
  b.part(rig.root, turned([
    [0.15, -0.05],
    [0.19, -0.02],
    [0.185, 0.1],
    [0.17, 0.12],
  ], 24), "under", [0, 0, 0]);
  b.part(rig.waist, turned([
    [0.17, 0.0],
    [0.19, 0.02],
    [0.2, torso * 0.52],
    [0.225, torso * 0.6],
    [0.225, torso * 0.8],
    [0.15, torso * 0.82],
  ], 24), "plate", [0, 0, 0]);
  for (const y of [0.05, 0.11, 0.17]) b.part(rig.waist, ring(0.197 + (y - 0.05) * 0.03, 0.006), "under", [0, y, 0], [HALF, 0, 0]);
  // Masonry joints: short upright bars, staggered course by course.
  for (let course = 0; course < 3; course += 1) {
    for (let i = 0; i < 10; i += 1) {
      const a = ((i + (course % 2) * 0.5) / 10) * Math.PI * 2;
      // Leave the gun port clear.
      if (Math.abs(Math.sin(a)) < 0.35 && Math.cos(a) > 0) continue;
      b.part(rig.waist, block(0.006, 0.055, 0.008, 0.002), "under", [Math.sin(a) * 0.199, 0.05 + course * 0.06 + 0.03, Math.cos(a) * 0.199], [0, a, 0]);
    }
  }
  // Battlements: merlons round the top of the tower.
  for (let i = 0; i < 10; i += 1) {
    const a = ((i + 0.5) / 10) * Math.PI * 2;
    b.part(rig.waist, block(0.085, 0.07, 0.04, 0.008), "plate", [Math.sin(a) * 0.205, torso * 0.8 + 0.03, Math.cos(a) * 0.205], [0, a, 0]);
  }
  b.part(rig.waist, ring(0.225, 0.012), "trim", [0, torso * 0.6, 0], [HALF, 0, 0]);
  b.part(rig.waist, ring(0.192, 0.012), "trim", [0, 0.02, 0], [HALF, 0, 0]);
  // A skirt of long plates, like the foot of the carved rook.
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    b.part(rig.root, plate([[-0.05, 0], [0.05, 0], [0.062, -0.27], [0, -0.3], [-0.062, -0.27]], 0.014, 0.004), "plate", [Math.sin(a) * 0.168, -0.03, Math.cos(a) * 0.168], [0, a, 0], [1, 1, 1]).rotateX(-0.2);
  }
  // The head sits low inside the battlements: a small square keep with a slit.
  const head = rig.head;
  b.part(head, block(0.11, 0.1, 0.11, 0.012), "plate", [0, -0.005, 0]);
  b.part(head, block(0.13, 0.03, 0.13, 0.008), "trim", [0, 0.05, 0]);
  b.part(head, block(0.085, 0.022, 0.03, 0.004), "under", [0, 0.0, 0.05]);
  eyes(b, head, 0.06, 0.0, 0.34);
  // The gun: a banded bore in the breastwork.
  const gun = b.joint(rig.waist, [0, torso * 0.36, 0.17]);
  b.part(gun, tube(0.06, 0.068, 0.07, 18), "trim", [0, 0, 0.0], [HALF, 0, 0]);
  const barrel = b.joint(gun, [0, 0, 0]);
  b.part(barrel, tube(0.042, 0.05, 0.16, 18), "under", [0, 0, 0.05], [HALF, 0, 0]);
  b.part(barrel, tube(0.05, 0.046, 0.024, 18), "trim", [0, 0, 0.122], [HALF, 0, 0]);
  b.part(barrel, tube(0.03, 0.03, 0.01, 14), "glow", [0, 0, 0.128], [HALF, 0, 0]);
  const muzzle = b.joint(barrel, [0, 0, 0.14]);
  // Tower shields: a tall curved pavise on each forearm, and round caps on the shoulders.
  spaulders(b, rig, 0.105, 2);
  for (const [index, arm] of rig.arms.entries()) {
    const side = index === 0 ? 1 : -1;
    const shield = b.joint(arm.elbow, [side * 0.075, -0.05, 0]);
    b.part(shield, plate([[-0.1, 0.19], [0, 0.22], [0.1, 0.19], [0.11, -0.12], [0, -0.2], [-0.11, -0.12]], 0.026, 0.008), "plate", [0, 0, 0], [0, side * HALF, 0]);
    b.part(shield, plate([[-0.03, 0.09], [0.03, 0.09], [0.03, 0.03], [0.06, 0.03], [0.06, -0.03], [0.03, -0.03], [0.03, -0.1], [-0.03, -0.1], [-0.03, -0.03], [-0.06, -0.03], [-0.06, 0.03], [-0.03, 0.03]], 0.012, 0.003), "trim", [side * 0.018, 0.01, 0], [0, side * HALF, 0]);
  }

  let kick = 0;
  return finish("bastion", b, {
    rig,
    motion: { blow: "brace", stride: 0.72, carry: 0.2 },
    height: 1.2,
    muzzle,
    fire() {
      kick = 1;
    },
    extra(delta, _state, pose) {
      kick = Math.max(0, kick - delta * 3);
      const recoil = kick * kick;
      barrel.position.z = -0.06 * recoil;
      rig.waist.rotation.x = -recoil * 0.16 - pose.wind * 0.03;
      rig.root.position.z = -recoil * 0.04;
      // The whole tower rolls from foot to foot as it walks.
      rig.root.rotation.z *= 2.2;
    },
  });
}

// ----------------------------------------------------------------- sorceress

/** The queen: crowned and mantled, robed to the ground, with fire gathered above her open hand. */
function buildSorceress(color: Faction): Beast {
  const b = new Builder(LOOKS[color]);
  const frame: Frame = { leg: 0.5, torso: 0.27, shoulder: 0.115, hip: 0.05, arm: 0.3, limb: 0.038, head: 0.062, neck: 0.04 };
  const rig = frameUp(b, frame, { fists: false, feet: "none" });
  const { torso } = frame;
  // The robe: a long bell of plate to the floor, fluted with gilt ribs.
  b.part(rig.root, turned([
    [0.21, -0.5],
    [0.2, -0.47],
    [0.15, -0.3],
    [0.105, -0.1],
    [0.09, 0.02],
    [0.07, 0.07],
  ], 28), "plate", [0, 0, 0]);
  b.part(rig.root, ring(0.205, 0.01), "trim", [0, -0.485, 0], [HALF, 0, 0]);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    b.part(rig.root, tube(0.006, 0.009, 0.42, 6), "trim", [Math.sin(a) * 0.146, -0.28, Math.cos(a) * 0.146], [-0.262 * Math.cos(a), 0, 0.262 * Math.sin(a)]);
  }
  b.part(rig.root, ring(0.09, 0.012), "trim", [0, 0.025, 0], [HALF, 0, 0]);
  // A slim bodice.
  b.part(rig.waist, turned([
    [0.068, -0.02],
    [0.06, torso * 0.2],
    [0.085, torso * 0.52],
    [0.09, torso * 0.68],
    [0.07, torso * 0.8],
    [0.03, torso * 0.86],
  ]), "plate", [0, 0, 0], [0, 0, 0], [1, 1, 0.78]);
  b.part(rig.waist, ball(0.022), "glow", [0, torso * 0.58, 0.062], [0, 0, 0], [1, 1.3, 0.6]);
  b.part(rig.waist, ring(0.03, 0.006), "trim", [0, torso * 0.58, 0.064]);
  // The mantle: a wide winged collar standing up behind the head.
  for (const side of [1, -1]) {
    b.part(rig.chest, plate([[0, -0.02], [0.07, -0.01], [0.2, 0.06], [0.25, 0.2], [0.17, 0.13], [0.1, 0.11], [0.03, 0.14], [0, 0.07]], 0.014, 0.004), "plate", [0, -0.005, -0.045], [-0.18, side > 0 ? -0.3 : Math.PI + 0.3, 0]);
    b.part(rig.chest, plate([[0.02, 0.0], [0.19, 0.07], [0.235, 0.18], [0.2, 0.085], [0.02, 0.02]], 0.02, 0.003), "trim", [0, -0.003, -0.04], [-0.18, side > 0 ? -0.3 : Math.PI + 0.3, 0]);
  }
  spaulders(b, rig, 0.05, 2);
  const panels = cape(b, rig, 0.26, 0.62);
  // The head: a smooth mask under the queen's coronet of tall points.
  const r = frame.head;
  const head = rig.head;
  b.part(head, ball(r), "plate", [0, 0, 0], [0, 0, 0], [0.92, 1.12, 1]);
  b.part(head, block(r * 1.2, r * 0.18, r * 0.4, 0.004), "under", [0, r * 0.08, r * 0.82]);
  eyes(b, head, r, r * 0.08, 0.3);
  b.part(head, ring(r * 0.95, r * 0.1), "trim", [0, r * 0.62, 0], [HALF, 0, 0]);
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    const tall = i === 0 ? 2.2 : i % 2 === 0 ? 1.45 : 1.75;
    b.part(head, cone(r * 0.17, r * tall, 4), "trim", [Math.sin(a) * r * 0.86, r * (0.62 + tall / 2), Math.cos(a) * r * 0.86], [0.16 * Math.cos(a), a, -0.16 * Math.sin(a)]);
    b.part(head, ball(r * 0.11), i % 2 === 0 ? "glow" : "trim", [Math.sin(a) * r * 0.98, r * (0.62 + tall) + r * 0.02, Math.cos(a) * r * 0.98]);
  }
  // Long hair of fine steel falling behind the shoulders.
  b.part(head, plate([[-r * 0.85, r * 0.3], [r * 0.85, r * 0.3], [r * 1.05, -r * 2.2], [0, -r * 2.9], [-r * 1.05, -r * 2.2]], 0.016, 0.004), "under", [0, 0, -r * 0.7], [0.14, 0, 0]);
  // Open hands; fire hangs over the right one.
  for (const arm of rig.arms) {
    b.part(arm.hand, block(0.04, 0.05, 0.022, 0.006), "plate", [0, -0.025, 0]);
    for (const x of [-0.014, 0, 0.014]) b.part(arm.hand, cone(0.007, 0.045, 5), "plate", [x, -0.068, 0], [Math.PI, 0, 0]);
  }
  const orb = b.joint(rig.arms[1].hand, [0, -0.13, 0.02]);
  b.part(orb, ball(0.034), "glow", [0, 0, 0]);
  const rings = [b.joint(orb, [0, 0, 0]), b.joint(orb, [0, 0, 0])];
  b.part(rings[0], ring(0.052, 0.004), "trim", [0, 0, 0]);
  b.part(rings[1], ring(0.062, 0.004), "trim", [0, 0, 0], [HALF, 0, 0]);

  return finish("sorceress", b, {
    rig,
    motion: { blow: "cast", stride: 0.5, carry: 0.3 },
    height: 1.1,
    muzzle: orb,
    extra(delta, state, pose) {
      swayCape(panels, state, pose);
      // She glides: the robe hides the feet, so the legs stay still under it.
      for (const leg of rig.legs) {
        leg.hip.rotation.x = 0;
        leg.knee.rotation.x = 0;
      }
      rig.root.position.y = frame.leg + 0.025 + Math.sin(state.elapsed * 1.5) * 0.012 + pose.wind * 0.03;
      rig.root.rotation.z = 0;
      rig.root.rotation.x = pose.gait * 0.1;
      rings[0].rotation.y += delta * (1.6 + pose.wind * 9);
      rings[1].rotation.z += delta * (1.1 + pose.wind * 7);
      orb.scale.setScalar(1 + pose.wind * 0.7 + Math.sin(state.elapsed * 5) * 0.05);
      // The orb hand is held out, palm up, even at rest.
      if (pose.wind === 0 && pose.blow === 0) {
        rig.arms[1].shoulder.rotation.x = -0.75;
        rig.arms[1].elbow.rotation.x = -1.2;
      }
    },
  });
}

// ----------------------------------------------------------------- sovereign

/** The king: the tallest of them, crowned with the cross, caped, and carrying a greatsword. */
function buildSovereign(color: Faction): Beast {
  const b = new Builder(LOOKS[color]);
  const frame: Frame = { leg: 0.5, torso: 0.33, shoulder: 0.185, hip: 0.082, arm: 0.36, limb: 0.06, head: 0.075, neck: 0.03 };
  const rig = frameUp(b, frame);
  const { torso } = frame;
  cuirass(b, rig, 0.148);
  spaulders(b, rig, 0.105, 3);
  // Shoulder crests rising like the arms of the crown.
  for (const [index, arm] of rig.arms.entries()) {
    const side = index === 0 ? 1 : -1;
    b.part(arm.shoulder, plate([[0, 0], [0.06, 0.0], [0.1, 0.13], [0.04, 0.08], [0.0, 0.07]], 0.02, 0.005), "trim", [side * 0.04, 0.05, 0], [0, side > 0 ? 0 : Math.PI, 0]);
  }
  // The royal breast: a gilt cross and a jewel.
  b.part(rig.waist, plate([[-0.012, 0.07], [0.012, 0.07], [0.012, 0.02], [0.045, 0.02], [0.045, -0.004], [0.012, -0.004], [0.012, -0.08], [-0.012, -0.08], [-0.012, -0.004], [-0.045, -0.004], [-0.045, 0.02], [-0.012, 0.02]], 0.016, 0.003), "trim", [0, torso * 0.54, 0.116]);
  b.part(rig.waist, ball(0.016), "glow", [0, torso * 0.54 + 0.008, 0.128]);
  // Tassets and a long front tabard.
  for (const side of [1, -1]) b.part(rig.root, plate([[-0.06, 0], [0.06, 0], [0.05, -0.15], [0, -0.19], [-0.05, -0.15]], 0.022, 0.006), "plate", [side * 0.09, -0.01, 0.07], [-0.12, side * 0.25, 0]);
  b.part(rig.root, plate([[-0.045, 0], [0.045, 0], [0.05, -0.27], [0, -0.32], [-0.05, -0.27]], 0.012, 0.003), "cloth", [0, -0.02, 0.105], [-0.06, 0, 0]);
  const panels = cape(b, rig, 0.4, 0.74);
  // Helm: a great helm with a cross-cut visor, under the king's crown and its cross.
  const r = frame.head;
  const head = rig.head;
  b.part(head, turned([
    [r * 0.8, -r * 0.95],
    [r * 1.0, -r * 0.5],
    [r * 1.02, r * 0.4],
    [r * 0.86, r * 0.85],
    [r * 0.3, r * 1.05],
  ]), "plate", [0, 0, 0]);
  b.part(head, block(r * 1.3, r * 0.16, r * 0.4, 0.004), "under", [0, r * 0.08, r * 0.86]);
  b.part(head, block(r * 0.16, r * 1.0, r * 0.4, 0.004), "under", [0, -r * 0.2, r * 0.86]);
  eyes(b, head, r, r * 0.08, 0.34);
  b.part(head, ring(r * 1.04, r * 0.12), "trim", [0, r * 0.6, 0], [HALF, 0, 0]);
  for (let i = 0; i < 8; i += 1) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    b.part(head, plate([[-r * 0.2, 0], [r * 0.2, 0], [r * 0.26, r * 0.5], [0, r * 0.95], [-r * 0.26, r * 0.5]], r * 0.14, 0.003), "trim", [Math.sin(a) * r * 1.02, r * 0.62, Math.cos(a) * r * 1.02], [0, a, 0]).rotateX(0.2);
  }
  b.part(head, dome(r * 0.8), "cloth", [0, r * 0.75, 0], [0, 0, 0], [1, 0.7, 1]);
  b.part(head, plate([[-r * 0.1, 0], [r * 0.1, 0], [r * 0.1, r * 0.4], [r * 0.34, r * 0.4], [r * 0.34, r * 0.6], [r * 0.1, r * 0.6], [r * 0.1, r * 0.95], [-r * 0.1, r * 0.95], [-r * 0.1, r * 0.6], [-r * 0.34, r * 0.6], [-r * 0.34, r * 0.4], [-r * 0.1, r * 0.4]], r * 0.2, 0.004), "trim", [0, r * 1.28, 0]);
  // The greatsword, point down from the right hand.
  const sword = b.joint(rig.arms[1].hand, [0, -0.02, 0.01]);
  sword.rotation.x = 0.04;
  b.part(sword, plate([[-0.03, 0], [0.03, 0], [0.026, -0.33], [0, -0.41], [-0.026, -0.33]], 0.014, 0.006), "plate", [0, -0.03, 0]);
  b.part(sword, block(0.006, 0.31, 0.018, 0.002), "under", [0, -0.2, 0]);
  b.part(sword, block(0.17, 0.026, 0.034, 0.008), "trim", [0, -0.02, 0]);
  b.part(sword, tube(0.014, 0.014, 0.11, 10), "under", [0, 0.045, 0]);
  b.part(sword, ball(0.024), "trim", [0, 0.105, 0]);
  b.part(sword, ball(0.012), "glow", [0, -0.02, 0.02]);

  return finish("sovereign", b, {
    rig,
    motion: { blow: "cleave", stride: 0.85, carry: 0.17 },
    height: 1.26,
    extra(_delta, state, pose) {
      swayCape(panels, state, pose);
      // The blade always runs on from the forearm: point to the ground at
      // rest, over the crown in the wind-up, down through the enemy in the blow.
      sword.rotation.x = 0.04 - pose.wind * 0.35 + pose.blow * 0.25;
    },
  });
}

/** How much larger than drawn the bodies stand on the board. */
const BODY_SCALE = 1.2;

const BUILDERS: Record<BeastBody, (color: Faction) => Beast> = {
  footman: buildFootman,
  lancer: buildLancer,
  blademaster: buildBlademaster,
  bastion: buildBastion,
  sorceress: buildSorceress,
  sovereign: buildSovereign,
};

export function buildBeast(body: BeastBody, color: Faction): Beast {
  const made = BUILDERS[body](color);
  // The bodies are drawn at the size of the chess pieces they stand for, and
  // shown a little larger: a duel is watched from across the board.
  made.group.scale.setScalar(BODY_SCALE);
  const beast: Beast = { ...made, height: made.height * BODY_SCALE };
  beast.group.name = `beast_${body}_${color}`;
  for (const mesh of beast.meshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return beast;
}

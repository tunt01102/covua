/**
 * The seven warriors of the board games, built in code from the same joints and
 * plates as the chess warhost (scene/beasts.ts). Every shape is this game's own.
 *
 *   soldier    conical war hat, round shield and spear
 *   guard      a robed swordsman with a winged official's cap and two swords
 *   elephant   a war elephant: tusks, armour cloth and a howdah
 *   horseman   a rider with a crescent glaive on an armoured horse
 *   chariot    a two-wheeled war chariot with its driver and halberd
 *   cannon     a bronze gun on a carriage, and the gunner behind it
 *   general    plumed helm, four banners on the back, a great glaive
 *
 * Every body faces +Z and stands on y = 0. `update` poses it from its ground
 * speed and how far into a blow it is.
 */
import * as THREE from "three";

import {
  Builder,
  HALF,
  animate,
  ball,
  block,
  cape,
  cone,
  cuirass,
  dome,
  eyes,
  frameUp,
  plate,
  ring,
  spaulders,
  swayCape,
  tube,
  turned,
  type Blow,
  type Frame,
  type Rig,
  type Slot,
  type SlotLook,
} from "../../scene/beasts";

export type FighterKind = "soldier" | "guard" | "elephant" | "horseman" | "chariot" | "cannon" | "general";
export type FighterLook = Record<Slot, SlotLook>;

export interface Pose {
  /** Ground speed, world units a second. */
  speed: number;
  /** -1 fully wound up … 0 at rest … 1 blow landed. */
  blow: number;
  elapsed: number;
}

export interface FighterBody {
  kind: FighterKind;
  group: THREE.Group;
  materials: THREE.MeshStandardMaterial[];
  /** Height above the board. */
  height: number;
  /** Half its length: how much room it needs in front of an enemy. */
  reach: number;
  /** Where a shot leaves from; null for those that fight hand to hand. */
  muzzle: THREE.Object3D | null;
  update(delta: number, pose: Pose): void;
}

const metal = (color: number, roughness = 0.32, metalness = 0.85): SlotLook => ({ color, roughness, metalness });

export const LOOKS: Record<"red" | "black" | "onyx" | "pearl", FighterLook> = {
  red: { plate: metal(0xc23a26), under: metal(0x4a1712, 0.55, 0.5), trim: metal(0xf0c25a, 0.22, 0.95), cloth: metal(0xa31c18, 0.6, 0.2), glow: metal(0xffd58a, 0.35, 0.1) },
  black: { plate: metal(0x4b5a72), under: metal(0x1d222c, 0.55, 0.5), trim: metal(0xb9c8dc, 0.22, 0.95), cloth: metal(0x1f3a5a, 0.6, 0.2), glow: metal(0x8fd4ff, 0.35, 0.1) },
  onyx: { plate: metal(0x3d3f49, 0.25), under: metal(0x17181d, 0.5, 0.5), trim: metal(0xd9a441, 0.22, 0.95), cloth: metal(0x2b2230, 0.6, 0.2), glow: metal(0xffb45a, 0.35, 0.1) },
  pearl: { plate: metal(0xe6e4dc, 0.24, 0.6), under: metal(0x8a8f9c, 0.5, 0.5), trim: metal(0x7fa6cf, 0.22, 0.95), cloth: metal(0xcfd8e6, 0.6, 0.15), glow: metal(0xa8e4ff, 0.35, 0.1) },
};

type Extra = (pose: Pose, delta: number, wind: number, hit: number) => void;

/** A two-legged body: the shared walk and blows, and whatever the rank adds. */
function walker(kind: FighterKind, b: Builder, rig: Rig, options: { blow: Blow; stride: number; carry: number; height: number; reach?: number; extra?: Extra }): FighterBody {
  const memory = { stride: 0, gait: 0 };
  return {
    kind,
    group: b.group,
    materials: b.materials,
    height: options.height,
    reach: options.reach ?? 0.4,
    muzzle: null,
    update(delta, pose) {
      const tilt = pose.blow < 0 ? pose.blow * 0.2 : pose.blow * 0.34;
      const state = { speed: pose.speed, tilt, elapsed: pose.elapsed };
      animate(rig, options, memory, delta, state);
      options.extra?.(pose, delta, Math.max(0, -pose.blow), Math.max(0, pose.blow));
    },
  };
}

// ----------------------------------------------------------------- weapons

/** A shaft held in the hand, running along +Y. */
function shaft(b: Builder, hand: THREE.Object3D, below: number, above: number, r = 0.011): THREE.Group {
  const grip = b.joint(hand, [0, -0.02, 0.01]);
  b.part(grip, tube(r, r, below + above, 10), "under", [0, (above - below) / 2, 0]);
  b.part(grip, ball(r * 1.8), "trim", [0, -below, 0]);
  return grip;
}

const SPEARHEAD = [[0, 0], [0.026, 0.05], [0, 0.17], [-0.026, 0.05]] as const;
/** The broad curved blade of a glaive. */
const GLAIVE = [[-0.014, 0], [0.02, 0.02], [0.075, 0.12], [0.07, 0.25], [0.02, 0.37], [0.032, 0.24], [0.004, 0.14], [-0.03, 0.1]] as const;

/** Upright at the side at rest, levelled at the enemy in the blow. */
const POLE_REST = 0.12;
function levelPole(pole: THREE.Group, speed: number, wind: number, hit: number): void {
  const carried = POLE_REST + THREE.MathUtils.clamp(speed, 0, 1) * 0.9;
  pole.rotation.x = carried + (Math.PI - carried) * Math.max(wind, hit);
}

// ----------------------------------------------------------------- walkers

function soldier(b: Builder): FighterBody {
  const frame: Frame = { leg: 0.37, torso: 0.23, shoulder: 0.12, hip: 0.052, arm: 0.27, limb: 0.04, head: 0.06, neck: 0.022 };
  const rig = frameUp(b, frame);
  cuirass(b, rig, 0.095);
  spaulders(b, rig, 0.048, 2);
  const r = frame.head;
  b.part(rig.head, ball(r), "under", [0, 0, 0]);
  eyes(b, rig.head, r, 0.004);
  // The conical war hat with its tuft.
  b.part(rig.head, cone(r * 2.5, r * 1.5, 28), "plate", [0, r * 1.1, 0]);
  b.part(rig.head, ring(r * 2.46, r * 0.12), "trim", [0, r * 0.36, 0], [HALF, 0, 0]);
  b.part(rig.head, cone(r * 0.4, r * 1.1, 8), "cloth", [0, r * 2.2, 0]);
  // Skirt plates.
  for (const side of [1, -1]) b.part(rig.root, plate([[-0.045, 0], [0.045, 0], [0.05, -0.14], [-0.05, -0.14]], 0.014, 0.004), "cloth", [side * 0.05, 0, 0.06], [-0.1, side * 0.2, 0]);
  // Round shield.
  const shield = b.joint(rig.arms[0].elbow, [0.045, -0.08, 0.02]);
  shield.rotation.y = HALF * 0.75;
  b.part(shield, tube(0.12, 0.125, 0.02, 28), "plate", [0, 0, 0], [HALF, 0, 0]);
  b.part(shield, ring(0.12, 0.01), "trim", [0, 0, 0.004]);
  b.part(shield, dome(0.036), "trim", [0, 0, 0.008], [HALF, 0, 0]);
  const spear = shaft(b, rig.arms[1].hand, 0.26, 0.4);
  b.part(spear, plate(SPEARHEAD, 0.012, 0.004), "trim", [0, 0.39, 0]);
  b.part(spear, cone(0.03, 0.06, 10), "cloth", [0, 0.37, 0]);
  return walker("soldier", b, rig, { blow: "thrust", stride: 1.1, carry: 0.16, height: 0.92, extra: (pose, _d, wind, hit) => levelPole(spear, pose.speed, wind, hit) });
}

function guard(b: Builder): FighterBody {
  const frame: Frame = { leg: 0.42, torso: 0.27, shoulder: 0.125, hip: 0.055, arm: 0.3, limb: 0.042, head: 0.062, neck: 0.03 };
  const rig = frameUp(b, frame);
  cuirass(b, rig, 0.1, 0.72);
  spaulders(b, rig, 0.055, 1);
  // A long court robe split at the sides.
  for (const z of [1, -1]) b.part(rig.root, plate([[-0.1, 0.02], [0.1, 0.02], [0.135, -0.3], [-0.135, -0.3]], 0.012, 0.003), "cloth", [0, 0, z * 0.066], [-z * 0.09, 0, 0]);
  b.part(rig.root, ring(0.105, 0.014), "trim", [0, 0.01, 0], [HALF, 0, 0], [1, 0.76, 1]);
  b.part(rig.waist, block(0.09, 0.09, 0.014, 0.004), "trim", [0, frame.torso * 0.5, 0.076]);
  // The official's cap: a stepped crown with two long wings.
  const r = frame.head;
  b.part(rig.head, ball(r), "under", [0, 0, 0], [0, 0, 0], [0.95, 1.08, 1]);
  eyes(b, rig.head, r, 0.004);
  b.part(rig.head, tube(r * 1.02, r * 1.08, r * 0.8, 18), "plate", [0, r * 0.72, 0]);
  b.part(rig.head, block(r * 1.5, r * 0.95, r * 0.9, 0.014), "plate", [0, r * 1.4, -r * 0.35]);
  b.part(rig.head, ring(r * 1.07, r * 0.09), "trim", [0, r * 0.4, 0], [HALF, 0, 0]);
  for (const side of [1, -1]) b.part(rig.head, block(r * 2.1, r * 0.34, 0.01, 0.004), "plate", [side * r * 2, r * 0.95, -r * 0.55], [0, 0, side * 0.06]);
  // Two straight swords, edge to the enemy, point up along the forearm.
  for (const arm of rig.arms) {
    const sword = b.joint(arm.hand, [0, -0.03, 0.01]);
    sword.rotation.x = HALF * 1.12;
    b.part(sword, plate([[-0.014, 0], [0.014, 0], [0.012, 0.34], [0, 0.4], [-0.012, 0.34]], 0.01, 0.003), "trim", [0, 0.03, 0]);
    b.part(sword, block(0.07, 0.016, 0.026, 0.005), "plate", [0, 0.024, 0]);
    b.part(sword, tube(0.01, 0.01, 0.08, 8), "under", [0, -0.02, 0]);
    b.part(sword, plate([[-0.012, 0], [0.012, 0], [0.004, -0.09], [-0.008, -0.09]], 0.006, 0.002), "cloth", [0, -0.06, 0]);
  }
  return walker("guard", b, rig, { blow: "slash", stride: 1.15, carry: 0.24, height: 1.02 });
}

function general(b: Builder): FighterBody {
  const frame: Frame = { leg: 0.48, torso: 0.33, shoulder: 0.18, hip: 0.08, arm: 0.36, limb: 0.058, head: 0.073, neck: 0.03 };
  const rig = frameUp(b, frame);
  const { torso } = frame;
  cuirass(b, rig, 0.146);
  spaulders(b, rig, 0.1, 3);
  // The mirror plate of a commander, and a belt with a lion's boss.
  b.part(rig.waist, tube(0.062, 0.062, 0.016, 24), "trim", [0, torso * 0.52, 0.11], [HALF, 0, 0]);
  b.part(rig.waist, dome(0.034), "glow", [0, torso * 0.52, 0.116], [HALF, 0, 0], [1, 0.5, 1]);
  b.part(rig.root, dome(0.05), "trim", [0, 0.0, 0.1], [HALF, 0, 0], [1, 0.7, 1]);
  for (const side of [1, -1]) b.part(rig.root, plate([[-0.065, 0], [0.065, 0], [0.075, -0.2], [0, -0.24], [-0.075, -0.2]], 0.02, 0.005), "plate", [side * 0.09, -0.01, 0.07], [-0.12, side * 0.3, 0]);
  const cloak = cape(b, rig, 0.36, 0.66);
  // Four command banners fanned out behind the shoulders.
  const flags: THREE.Group[] = [];
  for (const [index, lean] of [-0.62, -0.24, 0.24, 0.62].entries()) {
    const pole = b.joint(rig.chest, [lean * 0.16, -0.05, -0.1]);
    pole.rotation.z = -lean;
    b.part(pole, tube(0.006, 0.006, 0.56, 6), "under", [0, 0.28, 0]);
    const flag = b.joint(pole, [0, 0.54, 0]);
    b.part(flag, plate([[0, 0], [0, -0.2], [(index < 2 ? -1 : 1) * 0.15, -0.1]], 0.008, 0.002), "cloth", [0, 0, 0]);
    b.part(pole, cone(0.012, 0.04, 6), "trim", [0, 0.58, 0]);
    flags.push(flag);
  }
  // Helm: a tall crown, cheek guards and a phoenix plume.
  const r = frame.head;
  b.part(rig.head, ball(r), "under", [0, 0, 0]);
  eyes(b, rig.head, r, 0.004, 0.34);
  b.part(rig.head, turned([[r * 1.12, -r * 0.1], [r * 1.14, r * 0.35], [r * 0.95, r * 0.95], [r * 0.34, r * 1.45], [r * 0.12, r * 1.95], [0, r * 2.1]]), "plate", [0, 0, 0]);
  b.part(rig.head, ring(r * 1.14, r * 0.13), "trim", [0, r * 0.32, 0], [HALF, 0, 0]);
  b.part(rig.head, plate([[0, r * 0.2], [r * 0.4, r * 0.9], [0, r * 1.5], [-r * 0.4, r * 0.9]], 0.012, 0.003), "trim", [0, r * 0.05, r * 1.04], [-0.25, 0, 0]);
  for (const side of [1, -1]) b.part(rig.head, block(r * 0.26, r * 1.15, r * 1.0, 0.01), "plate", [side * r * 1.02, -r * 0.42, -r * 0.1]);
  // A beard of steel wire: no face, but an age.
  b.part(rig.head, cone(r * 0.42, r * 1.5, 10), "under", [0, -r * 1.25, r * 0.62], [Math.PI - 0.25, 0, 0], [1, 1, 0.5]);
  const plume = b.joint(rig.head, [0, r * 1.95, 0]);
  b.part(plume, plate([[0, 0], [0.03, 0.07], [0, 0.17], [-0.08, 0.2], [-0.16, 0.12], [-0.19, 0], [-0.1, 0.09], [-0.04, 0.06]], 0.014, 0.004), "cloth", [0, 0, 0], [0, -HALF, 0]);
  const glaive = shaft(b, rig.arms[1].hand, 0.4, 0.42, 0.014);
  b.part(glaive, plate(GLAIVE, 0.018, 0.006), "trim", [0, 0.41, 0], [0, HALF, 0], [1.25, 1.1, 1]);
  b.part(glaive, ring(0.026, 0.01), "plate", [0, 0.41, 0], [HALF, 0, 0]);
  b.part(glaive, cone(0.034, 0.08, 10), "cloth", [0, 0.36, 0]);
  return walker("general", b, rig, {
    blow: "cleave",
    stride: 0.9,
    carry: 0.2,
    height: 1.36,
    reach: 0.55,
    extra(pose, _delta, wind, hit) {
      swayCape(cloak, { speed: pose.speed, tilt: 0, elapsed: pose.elapsed }, { wind, blow: hit, gait: Math.min(1, pose.speed) });
      flags.forEach((flag, index) => (flag.rotation.y = Math.sin(pose.elapsed * 3.1 + index) * 0.35));
      plume.rotation.x = Math.sin(pose.elapsed * 2.2) * 0.07 - hit * 0.3;
      glaive.rotation.x = POLE_REST - wind * 0.5 + hit * 1.1;
    },
  });
}

// ------------------------------------------------------------- four-legged

interface Quad {
  legs: { hip: THREE.Group; knee: THREE.Group }[];
  body: THREE.Group;
  tall: number;
}

/** Four jointed legs under a trunk: front left, front right, back left, back right. */
function fourLegs(b: Builder, tall: number, wide: number, long: number, limb: number): Quad {
  const body = b.joint(b.group, [0, tall, 0]);
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([side, end]) => {
    const hip = b.joint(body, [side * wide, 0, end * long]);
    b.part(hip, turned([[limb * 0.8, -tall * 0.55], [limb * 1.25, -tall * 0.15], [limb * 1.1, 0.02]], 14), "plate", [0, 0, 0]);
    const knee = b.joint(hip, [0, -tall * 0.5, 0]);
    b.part(knee, ball(limb * 0.95), "trim", [0, 0, 0]);
    b.part(knee, turned([[limb * 1.05, -tall * 0.5], [limb * 0.95, -tall * 0.42], [limb * 0.66, -tall * 0.3], [limb * 0.8, 0]], 14), "plate", [0, 0, 0]);
    return { hip, knee };
  });
  return { legs, body, tall };
}

/** A walk or gallop for four legs, rearing up in the wind-up and crashing down with the blow. */
function trot(quad: Quad, memory: { stride: number; gait: number }, delta: number, pose: Pose, rear: number, swing: number): void {
  const moving = THREE.MathUtils.clamp(pose.speed / 1.1, 0, 1);
  memory.gait += (moving - memory.gait) * Math.min(1, delta * 8);
  memory.stride += delta * (5 + pose.speed * 4) * memory.gait;
  const wind = Math.max(0, -pose.blow);
  const hit = Math.max(0, pose.blow);
  quad.legs.forEach((leg, index) => {
    const phase = memory.stride + (index === 0 || index === 3 ? 0 : Math.PI);
    const front = index < 2;
    leg.hip.rotation.x = Math.sin(phase) * swing * memory.gait - (front ? wind * 1.1 : 0) + (front ? hit * -0.35 : hit * 0.3);
    leg.knee.rotation.x = Math.max(0, Math.cos(phase)) * swing * 1.2 * memory.gait + (front ? wind * 1.4 : 0);
  });
  quad.body.rotation.x = -wind * rear + hit * rear * 0.35;
  quad.body.position.y = quad.tall + wind * rear * 0.16 + Math.abs(Math.sin(memory.stride)) * 0.02 * memory.gait + Math.sin(pose.elapsed * 1.6) * 0.003;
}

/** The upper half of a warrior, sitting or standing on something. */
function rider(b: Builder, parent: THREE.Object3D, at: [number, number, number], scale: number, legs: boolean): Rig {
  const seat = b.joint(parent, at);
  seat.scale.setScalar(scale);
  // A second builder over the same materials, so the rider hangs from the seat.
  const inner = Object.create(b, { group: { value: seat } }) as Builder;
  const frame: Frame = { leg: legs ? 0.34 : 0.02, torso: 0.25, shoulder: 0.125, hip: 0.07, arm: 0.28, limb: 0.042, head: 0.06, neck: 0.024 };
  const rig = frameUp(inner, frame, { feet: legs ? "sabaton" : "none" });
  if (!legs) for (const leg of rig.legs) leg.hip.visible = false;
  cuirass(inner, rig, 0.1);
  spaulders(inner, rig, 0.056, 2);
  const r = frame.head;
  b.part(rig.head, ball(r), "under", [0, 0, 0]);
  eyes(b, rig.head, r, 0.004);
  b.part(rig.head, turned([[r * 1.1, -r * 0.05], [r * 1.1, r * 0.4], [r * 0.8, r * 1.0], [r * 0.15, r * 1.4], [0, r * 1.8]]), "plate", [0, 0, 0]);
  b.part(rig.head, ring(r * 1.1, r * 0.12), "trim", [0, r * 0.3, 0], [HALF, 0, 0]);
  b.part(rig.head, cone(r * 0.35, r * 1.3, 8), "cloth", [0, r * 2.1, -r * 0.15], [-0.35, 0, 0]);
  return rig;
}

function horseman(b: Builder): FighterBody {
  const quad = fourLegs(b, 0.44, 0.075, 0.2, 0.04);
  const { body } = quad;
  b.part(body, ball(0.13), "plate", [0, 0.05, 0.02], [0, 0, 0], [0.92, 0.95, 2.1]);
  // Barding: a cloth over the quarters, edged.
  b.part(body, ball(0.137), "cloth", [0, 0.06, -0.12], [0, 0, 0], [0.98, 0.92, 1.35]);
  b.part(body, ring(0.13, 0.01), "trim", [0, 0.05, 0.16], [0, 0, 0], [0.96, 1, 1]);
  const neck = b.joint(body, [0, 0.12, 0.2]);
  neck.rotation.x = 0.55;
  b.part(neck, turned([[0.085, -0.04], [0.07, 0.1], [0.052, 0.24], [0.04, 0.28]], 16), "plate", [0, 0, 0], [0, 0, 0], [0.8, 1, 1.15]);
  b.part(neck, plate([[-0.02, 0], [0.055, 0.04], [0.06, 0.26], [0.02, 0.33], [-0.01, 0.2]], 0.02, 0.005), "cloth", [0, 0, -0.045], [0, HALF, 0]);
  const head = b.joint(neck, [0, 0.27, 0.01]);
  head.rotation.x = 1.05;
  b.part(head, turned([[0.03, 0.2], [0.036, 0.17], [0.042, 0.1], [0.056, 0.02], [0.03, -0.045]].reverse() as [number, number][], 14), "plate", [0, 0, 0], [0, 0, 0], [0.82, 1, 1]);
  // Chanfron: the armoured face, with a small spike.
  b.part(head, plate([[-0.03, -0.02], [0.03, -0.02], [0.022, 0.14], [0, 0.17], [-0.022, 0.14]], 0.014, 0.004), "trim", [0, 0.01, -0.05], [0.1, 0, 0]);
  b.part(head, cone(0.012, 0.05, 6), "trim", [0, 0.02, -0.075], [-HALF, 0, 0]);
  for (const side of [1, -1]) {
    b.part(head, cone(0.016, 0.055, 5), "plate", [side * 0.03, -0.05, -0.02], [Math.PI - 0.5, 0, 0]);
    b.part(head, ball(0.01), "glow", [side * 0.043, 0.035, -0.02]);
  }
  const tail = b.joint(body, [0, 0.1, -0.27]);
  b.part(tail, cone(0.035, 0.32, 8), "cloth", [0, -0.14, -0.03], [Math.PI + 0.2, 0, 0]);
  const rig = rider(b, body, [0, 0.17, -0.02], 0.92, false);
  for (const side of [1, -1]) b.part(body, turned([[0.022, -0.24], [0.034, -0.12], [0.045, 0]], 12), "plate", [side * 0.115, 0.16, 0.0], [-0.35, 0, side * 0.2]);
  const glaive = shaft(b, rig.arms[1].hand, 0.3, 0.4, 0.012);
  b.part(glaive, plate(GLAIVE, 0.016, 0.005), "trim", [0, 0.39, 0], [0, HALF, 0]);
  const memory = { stride: 0, gait: 0 };
  const riding = { stride: 0, gait: 0 };
  return {
    kind: "horseman", group: b.group, materials: b.materials, height: 1.24, reach: 0.62, muzzle: null,
    update(delta, pose) {
      trot(quad, memory, delta, pose, 0.62, 0.75);
      const tilt = pose.blow < 0 ? pose.blow * 0.2 : pose.blow * 0.34;
      animate(rig, { blow: "thrust", stride: 0, carry: 0.2 }, riding, delta, { speed: 0, tilt, elapsed: pose.elapsed });
      rig.root.position.y = 0.02;
      neck.rotation.x = 0.55 + Math.sin(memory.stride * 1) * 0.08 * memory.gait - Math.max(0, -pose.blow) * 0.35 + Math.sin(pose.elapsed * 0.9) * 0.03;
      tail.rotation.x = 0.1 + memory.gait * 0.5 + Math.sin(pose.elapsed * 2.1) * 0.06;
      tail.rotation.z = Math.sin(pose.elapsed * 1.4) * 0.1;
      levelPole(glaive, pose.speed, Math.max(0, -pose.blow), Math.max(0, pose.blow));
    },
  };
}

function elephant(b: Builder): FighterBody {
  const quad = fourLegs(b, 0.42, 0.13, 0.19, 0.075);
  const { body } = quad;
  b.part(body, ball(0.23), "plate", [0, 0.13, -0.02], [0, 0, 0], [0.98, 0.98, 1.42]);
  // Battle cloth over the back.
  b.part(body, ball(0.238), "cloth", [0, 0.14, -0.04], [0, 0, 0], [1, 0.98, 0.95]);
  for (const z of [0.18, -0.26]) b.part(body, ring(0.222, 0.012), "trim", [0, 0.14, z], [0, 0, 0], [0.98, 0.98, 1]);
  const head = b.joint(body, [0, 0.27, 0.32]);
  b.part(head, ball(0.15), "plate", [0, 0, 0.02], [0, 0, 0], [0.95, 1.05, 0.95]);
  // Armoured brow.
  b.part(head, plate([[-0.07, 0.09], [0.07, 0.09], [0.05, -0.04], [0, -0.09], [-0.05, -0.04]], 0.022, 0.006), "trim", [0, 0.04, 0.155], [-0.18, 0, 0]);
  const ears = [1, -1].map((side) => {
    const ear = b.joint(head, [side * 0.12, 0.03, -0.02]);
    b.part(ear, plate([[0, 0.11], [0.12, 0.13], [0.17, 0.02], [0.13, -0.12], [0.05, -0.16], [0, -0.05]], 0.016, 0.004), "plate", [0, 0, 0], [0, side > 0 ? 0 : Math.PI, 0]);
    b.part(head, ball(0.015), "glow", [side * 0.105, 0.03, 0.115]);
    // Tusks, capped with metal.
    b.part(head, ring(0.15, 0.021, 1.35), "trim", [side * 0.075, 0.03, 0.12], [0, -HALF, 0], [1, 1, 1]).rotation.set(0.35, -HALF, 0);
    return ear;
  });
  // Trunk: five rings, each hung from the last.
  const trunk: THREE.Group[] = [];
  let hang: THREE.Object3D = b.joint(head, [0, -0.04, 0.13]);
  for (let i = 0; i < 5; i += 1) {
    const joint = b.joint(hang, [0, i === 0 ? 0 : -0.082, 0]);
    const r = 0.052 - i * 0.007;
    b.part(joint, tube(r, r - 0.006, 0.095, 12), "plate", [0, -0.04, 0]);
    b.part(joint, ball(r * 0.98), "under", [0, 0, 0]);
    trunk.push(joint);
    hang = joint;
  }
  // The howdah, with an archer's rail and a parasol.
  const howdah = b.joint(body, [0, 0.36, -0.06]);
  b.part(howdah, block(0.27, 0.05, 0.27, 0.012), "under", [0, 0, 0]);
  for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.part(howdah, tube(0.012, 0.012, 0.3, 8), "trim", [x * 0.12, 0.15, z * 0.12]);
  for (const side of [1, -1]) {
    b.part(howdah, block(0.27, 0.07, 0.014, 0.004), "cloth", [0, 0.06, side * 0.125]);
    b.part(howdah, block(0.014, 0.07, 0.27, 0.004), "cloth", [side * 0.125, 0.06, 0]);
  }
  b.part(howdah, cone(0.24, 0.13, 4), "cloth", [0, 0.36, 0], [0, Math.PI / 4, 0]);
  b.part(howdah, ball(0.024), "trim", [0, 0.43, 0]);
  const memory = { stride: 0, gait: 0 };
  return {
    kind: "elephant", group: b.group, materials: b.materials, height: 1.24, reach: 0.72, muzzle: null,
    update(delta, pose) {
      trot(quad, memory, delta, pose, 0.42, 0.42);
      const wind = Math.max(0, -pose.blow);
      const hit = Math.max(0, pose.blow);
      head.rotation.x = -wind * 0.4 + hit * 0.45 + Math.sin(pose.elapsed * 1.1) * 0.03;
      trunk.forEach((joint, index) => {
        joint.rotation.x = 0.1 + Math.sin(pose.elapsed * 1.5 - index * 0.5) * 0.09 - wind * 0.62 + hit * -0.16;
        joint.rotation.z = Math.sin(pose.elapsed * 0.9 - index * 0.4) * 0.05;
      });
      ears.forEach((ear, index) => (ear.rotation.y = (index === 0 ? 1 : -1) * (0.35 + Math.sin(pose.elapsed * 1.7) * 0.14 + wind * 0.4)));
    },
  };
}

// ----------------------------------------------------------------- wheeled

function wheel(b: Builder, parent: THREE.Object3D, x: number, y: number, z: number, r: number): THREE.Group {
  const hub = b.joint(parent, [x, y, z]);
  b.part(hub, ring(r, r * 0.12), "plate", [0, 0, 0], [0, HALF, 0]);
  b.part(hub, tube(r * 0.18, r * 0.18, 0.07, 12), "trim", [0, 0, 0], [0, 0, HALF]);
  for (let i = 0; i < 4; i += 1) b.part(hub, block(0.016, r * 1.9, 0.022, 0.004), "under", [0, 0, 0], [(i * Math.PI) / 4, 0, 0]);
  return hub;
}

function chariot(b: Builder): FighterBody {
  const body = b.joint(b.group, [0, 0.27, 0]);
  const r = 0.25;
  const wheels = [1, -1].map((side) => {
    const hub = wheel(b, b.group, side * 0.29, r + 0.03, -0.04, r);
    // Scythes on the hubs.
    b.part(hub, cone(0.03, 0.15, 6), "trim", [side * 0.1, 0, 0], [0, 0, -side * HALF]);
    return hub;
  });
  b.part(body, tube(0.02, 0.02, 0.58, 10), "under", [0, 0.01, -0.04], [0, 0, HALF]);
  // The car: a curved front wall with a tiger-faced boss, side rails and a floor.
  b.part(body, block(0.42, 0.05, 0.44, 0.014), "under", [0, 0.05, -0.04]);
  b.part(body, plate([[-0.22, 0], [0.22, 0], [0.24, 0.24], [0.12, 0.32], [-0.12, 0.32], [-0.24, 0.24]], 0.04, 0.012), "plate", [0, 0.06, 0.19], [-0.1, 0, 0]);
  b.part(body, dome(0.075), "trim", [0, 0.21, 0.2], [HALF, 0, 0], [1, 0.6, 1]);
  for (const side of [1, -1]) {
    b.part(body, plate([[-0.22, 0], [0.2, 0], [0.2, 0.25], [-0.2, 0.12]], 0.026, 0.008), "plate", [side * 0.215, 0.06, -0.03], [0, -HALF, 0]);
    b.part(body, ball(0.016), "glow", [side * 0.034, 0.23, 0.245]);
  }
  // The pole runs out in front to an armoured ram's head.
  b.part(body, tube(0.022, 0.03, 0.34, 10), "under", [0, 0.05, 0.36], [HALF, 0, 0]);
  b.part(body, cone(0.065, 0.2, 4), "trim", [0, 0.05, 0.6], [HALF, Math.PI / 4, 0]);
  for (const side of [1, -1]) b.part(body, ring(0.045, 0.013, 4.2), "plate", [side * 0.055, 0.07, 0.51], [0, HALF, 0]);
  const rig = rider(b, body, [0, 0.07, -0.06], 0.98, true);
  const halberd = shaft(b, rig.arms[1].hand, 0.3, 0.46, 0.012);
  b.part(halberd, plate(SPEARHEAD, 0.012, 0.004), "trim", [0, 0.45, 0]);
  b.part(halberd, plate([[0, 0.02], [0.15, 0.05], [0.13, -0.03], [0, -0.03]], 0.012, 0.004), "trim", [0, 0.42, 0], [0, -HALF, 0]);
  const flag = b.joint(body, [-0.18, 0.1, -0.2]);
  b.part(flag, tube(0.008, 0.008, 0.86, 6), "under", [0, 0.42, 0]);
  const cloth = b.joint(flag, [0, 0.82, 0]);
  b.part(cloth, plate([[0, 0], [0, -0.22], [-0.2, -0.17], [-0.15, -0.11], [-0.2, -0.04]], 0.008, 0.002), "cloth", [0, 0, 0], [0, -HALF, 0]);
  const standing = { stride: 0, gait: 0 };
  return {
    kind: "chariot", group: b.group, materials: b.materials, height: 1.28, reach: 0.7, muzzle: null,
    update(delta, pose) {
      const wind = Math.max(0, -pose.blow);
      const hit = Math.max(0, pose.blow);
      for (const hub of wheels) hub.rotation.x += (pose.speed * delta) / r;
      body.rotation.x = -wind * 0.16 + hit * 0.1;
      body.position.y = 0.27 + Math.abs(Math.sin(pose.elapsed * 17)) * 0.012 * Math.min(1, pose.speed);
      const tilt = pose.blow < 0 ? pose.blow * 0.2 : pose.blow * 0.34;
      animate(rig, { blow: "cleave", stride: 0, carry: 0.2 }, standing, delta, { speed: 0, tilt, elapsed: pose.elapsed });
      halberd.rotation.x = POLE_REST - wind * 0.4 + hit * 1.3;
      cloth.rotation.y = Math.sin(pose.elapsed * 3.4) * 0.3;
    },
  };
}

function cannon(b: Builder): FighterBody {
  const r = 0.17;
  const wheels = [1, -1].map((side) => wheel(b, b.group, side * 0.2, r + 0.02, 0.1, r));
  const gun = b.joint(b.group, [0, 0.27, 0.1]);
  b.part(gun, tube(0.018, 0.018, 0.4, 10), "under", [0, -0.08, 0], [0, 0, HALF]);
  const barrel = b.joint(gun, [0, 0.02, 0]);
  barrel.rotation.x = HALF - 0.12;
  // A bronze gun, ringed, its muzzle flared like an open mouth.
  b.part(barrel, turned([[0, -0.25], [0.05, -0.245], [0.1, -0.2], [0.108, -0.1], [0.09, 0.02], [0.078, 0.2], [0.074, 0.3], [0.105, 0.36], [0.1, 0.38], [0.06, 0.38], [0.055, 0.2]], 24), "trim", [0, 0, 0]);
  for (const y of [-0.1, 0.04, 0.2]) b.part(barrel, ring(y < 0 ? 0.108 : y < 0.1 ? 0.092 : 0.08, 0.012), "plate", [0, y, 0], [HALF, 0, 0]);
  b.part(barrel, ball(0.03), "trim", [0, -0.27, 0]);
  const fuse = b.part(barrel, ball(0.014), "glow", [0, -0.17, -0.11]);
  const muzzle = b.joint(barrel, [0, 0.42, 0]);
  // Carriage and trail.
  for (const side of [1, -1]) b.part(b.group, plate([[-0.3, -0.12], [-0.24, -0.16], [0.16, 0.0], [0.14, 0.1], [0.02, 0.09]], 0.03, 0.008), "plate", [side * 0.1, 0.2, 0.05], [0, -HALF, 0]);
  // The gunner stands behind with a linstock.
  const post = b.joint(b.group, [0.04, 0, -0.34]);
  const inner = Object.create(b, { group: { value: post } }) as Builder;
  const frame: Frame = { leg: 0.35, torso: 0.22, shoulder: 0.115, hip: 0.05, arm: 0.26, limb: 0.038, head: 0.058, neck: 0.02 };
  const rig = frameUp(inner, frame);
  cuirass(inner, rig, 0.092);
  b.part(rig.head, ball(0.058), "under", [0, 0, 0]);
  eyes(b, rig.head, 0.058, 0.004);
  // A cloth-wrapped cap with a brim.
  b.part(rig.head, dome(0.066), "plate", [0, 0.012, 0]);
  b.part(rig.head, ring(0.066, 0.016), "cloth", [0, 0.02, 0], [HALF, 0, 0]);
  b.part(rig.head, ball(0.018), "trim", [0, 0.08, 0]);
  const stock = shaft(b, rig.arms[1].hand, 0.08, 0.26, 0.009);
  b.part(stock, ball(0.018), "glow", [0, 0.27, 0]);
  const memory = { stride: 0, gait: 0 };
  let recoil = 0;
  let fired = false;
  return {
    kind: "cannon", group: b.group, materials: b.materials, height: 0.92, reach: 0.55, muzzle,
    update(delta, pose) {
      const wind = Math.max(0, -pose.blow);
      const hit = Math.max(0, pose.blow);
      if (hit > 0.4 && !fired) recoil = 1;
      fired = hit > 0.4;
      recoil = Math.max(0, recoil - delta * 2.2);
      gun.position.z = 0.1 - recoil * 0.12;
      gun.rotation.x = -recoil * 0.12;
      for (const hub of wheels) hub.rotation.x += (pose.speed * delta) / r;
      fuse.scale.setScalar(1 + wind * 1.6 + Math.sin(pose.elapsed * 30) * 0.25 * wind);
      animate(rig, { blow: "thrust", stride: 1, carry: 0.16 }, memory, delta, { speed: pose.speed, tilt: pose.blow < 0 ? pose.blow * 0.2 : 0, elapsed: pose.elapsed });
      stock.rotation.x = 0.5 + wind * 1.2;
    },
  };
}

const BUILDERS: Record<FighterKind, (b: Builder) => FighterBody> = { soldier, guard, elephant, horseman, chariot, cannon, general };
export const FIGHTER_KINDS = Object.keys(BUILDERS) as FighterKind[];

export function buildFighter(kind: FighterKind, look: FighterLook): FighterBody {
  const body = BUILDERS[kind](new Builder(look));
  body.group.name = `fighter_${kind}`;
  body.group.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });
  return body;
}


/**
 * The warhost's mounts and machines, built in code: a war chariot with a
 * cannon, a war horse and a war elephant. They replace the soldier's sculpt
 * for the rook, the knight and the bishop when the "warhost" fighting style is
 * on (core/fightStyle.ts).
 *
 * Every body faces +Z, stands on y = 0 and fits inside one board tile. There
 * is no skeleton: legs, wheels, trunk and barrel are small groups turned by
 * `update()` from how fast the figure is travelling and how far into a blow it
 * is, so the engine's hand-driven lunge / slide / topple paths carry them.
 *
 * Geometry is shared by every body of a kind (and never disposed - it lives
 * as long as the page). Materials are per body, because each figure burns
 * away, fades and flashes on its own.
 */

import * as THREE from "three";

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
  /** Where a shot leaves from (the cannon's mouth). Null for the animals. */
  readonly muzzle: THREE.Object3D | null;
  /** Height of the body, for effects that sit on top of it. */
  readonly height: number;
  update(delta: number, state: BeastState): void;
  /** The cannon kicks back. No effect on the animals. */
  fire(): void;
}

interface Palette {
  hide: number;
  armour: number;
  trim: number;
  dark: number;
}

/** Ivory and gold against obsidian and ember, after the classic chess pieces. */
const PALETTE: Record<Faction, Record<BeastBody, Palette>> = {
  w: {
    horse: { hide: 0xe8e0cf, armour: 0xb9c0cc, trim: 0xc9983a, dark: 0x4a3a2a },
    elephant: { hide: 0xb7b1a6, armour: 0x3f6fb8, trim: 0xc9983a, dark: 0xf3ead6 },
    chariot: { hide: 0x8a6a45, armour: 0xb9c0cc, trim: 0xc9983a, dark: 0x2b2b30 },
  },
  b: {
    horse: { hide: 0x1d1b21, armour: 0x4b3f46, trim: 0xc8652f, dark: 0x0c0b0e },
    elephant: { hide: 0x3b3840, armour: 0x8c2a22, trim: 0xc8652f, dark: 0xe6dcc6 },
    chariot: { hide: 0x2a2228, armour: 0x4b3f46, trim: 0xc8652f, dark: 0x101014 },
  },
};

type Slot = keyof Palette;

const geometryCache = new Map<string, THREE.BufferGeometry>();
function shared(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let geometry = geometryCache.get(key);
  if (!geometry) {
    geometry = make();
    geometryCache.set(key, geometry);
  }
  return geometry;
}
const box = (w: number, h: number, d: number): THREE.BufferGeometry => shared(`box:${w}:${h}:${d}`, () => new THREE.BoxGeometry(w, h, d));
const ball = (r: number): THREE.BufferGeometry => shared(`ball:${r}`, () => new THREE.SphereGeometry(r, 18, 14));
/** A cylinder standing on its base; `top` and `bottom` are radii. */
const tube = (top: number, bottom: number, h: number, sides = 14): THREE.BufferGeometry =>
  shared(`tube:${top}:${bottom}:${h}:${sides}`, () => new THREE.CylinderGeometry(top, bottom, h, sides));
const cone = (r: number, h: number, sides = 12): THREE.BufferGeometry => shared(`cone:${r}:${h}:${sides}`, () => new THREE.ConeGeometry(r, h, sides));
const ring = (r: number, thick: number): THREE.BufferGeometry => shared(`ring:${r}:${thick}`, () => new THREE.TorusGeometry(r, thick, 8, 22));

class Builder {
  readonly group = new THREE.Group();
  readonly materials: THREE.MeshStandardMaterial[] = [];
  readonly meshes: THREE.Mesh[] = [];
  private bySlot = new Map<Slot, THREE.MeshStandardMaterial>();

  constructor(private palette: Palette) {}

  material(slot: Slot): THREE.MeshStandardMaterial {
    let material = this.bySlot.get(slot);
    if (!material) {
      const metal = slot === "armour" || slot === "trim";
      material = new THREE.MeshStandardMaterial({
        color: this.palette[slot],
        roughness: slot === "trim" ? 0.32 : metal ? 0.42 : 0.78,
        metalness: slot === "trim" ? 0.85 : metal ? 0.7 : 0.05,
      });
      this.bySlot.set(slot, material);
      this.materials.push(material);
    }
    return material;
  }

  /** Adds a part to `parent` at a position (and optional rotation / scale). */
  part(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    slot: Slot,
    at: [number, number, number],
    turn: [number, number, number] = [0, 0, 0],
    scale: [number, number, number] = [1, 1, 1],
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, this.material(slot));
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    mesh.scale.set(...scale);
    parent.add(mesh);
    this.meshes.push(mesh);
    return mesh;
  }

  /** An empty joint to hang moving parts from. */
  joint(parent: THREE.Object3D, at: [number, number, number]): THREE.Group {
    const joint = new THREE.Group();
    joint.position.set(...at);
    parent.add(joint);
    return joint;
  }
}

const HALF = Math.PI / 2;

/** A leg hung from its hip: `length` long, swinging about the hip's X axis. */
function leg(b: Builder, parent: THREE.Object3D, at: [number, number, number], length: number, thick: number, slot: Slot, hoof: Slot): THREE.Group {
  const hip = b.joint(parent, at);
  b.part(hip, tube(thick, thick * 0.78, length), slot, [0, -length / 2, 0]);
  b.part(hip, tube(thick * 0.95, thick * 1.05, thick * 0.9), hoof, [0, -length + thick * 0.4, 0]);
  return hip;
}

// ------------------------------------------------------------------- horse

function buildHorse(color: Faction): Beast {
  const b = new Builder(PALETTE[color].horse);
  const body = b.joint(b.group, [0, 0.5, 0]);
  // Barrel of the chest and the quarters behind it.
  b.part(body, ball(0.15), "hide", [0, 0, 0.02], [0, 0, 0], [1, 1.02, 2.0]);
  b.part(body, ball(0.14), "hide", [0, 0.01, -0.17], [0, 0, 0], [1.02, 1.04, 1.1]);
  // Barding: a plated caparison over the back with a saddle and a gilt edge.
  b.part(body, box(0.25, 0.16, 0.3), "armour", [0, 0.07, -0.02]);
  b.part(body, box(0.27, 0.025, 0.32), "trim", [0, -0.015, -0.02]);
  b.part(body, box(0.14, 0.05, 0.16), "dark", [0, 0.17, -0.03]);
  b.part(body, box(0.06, 0.07, 0.03), "trim", [0, 0.2, 0.05]);
  // Chest plate.
  b.part(body, ball(0.1), "armour", [0, -0.01, 0.24], [0, 0, 0], [1.15, 1.2, 0.6]);

  const neck = b.joint(body, [0, 0.06, 0.22]);
  // A deep, arched neck, thick where it joins the shoulder.
  b.part(neck, tube(0.075, 0.115, 0.34), "hide", [0, 0.14, 0.06], [0.42, 0, 0]);
  // Mane down the crest of the neck.
  b.part(neck, box(0.035, 0.3, 0.06), "dark", [0, 0.17, -0.02], [0.42, 0, 0]);
  const head = b.joint(neck, [0, 0.3, 0.14]);
  // The skull, then the long nose dropping away from it.
  b.part(head, box(0.11, 0.13, 0.15), "hide", [0, 0, 0.03], [0.75, 0, 0]);
  b.part(head, box(0.085, 0.09, 0.19), "hide", [0, -0.09, 0.13], [0.95, 0, 0]);
  // Chanfron: the face plate, with a short spike between the eyes.
  b.part(head, box(0.1, 0.025, 0.24), "armour", [0, -0.01, 0.135], [0.9, 0, 0]);
  b.part(head, cone(0.018, 0.09), "trim", [0, 0.07, 0.1], [0.9, 0, 0]);
  b.part(head, ball(0.016), "dark", [0.058, 0.0, 0.07]);
  b.part(head, ball(0.016), "dark", [-0.058, 0.0, 0.07]);
  b.part(head, cone(0.022, 0.08, 6), "hide", [0.04, 0.1, -0.02]);
  b.part(head, cone(0.022, 0.08, 6), "hide", [-0.04, 0.1, -0.02]);

  const tail = b.joint(body, [0, 0.07, -0.3]);
  b.part(tail, tube(0.028, 0.012, 0.3, 8), "dark", [0, -0.13, -0.04], [0.3, 0, 0]);

  const legs = [
    leg(b, body, [0.09, -0.06, 0.19], 0.43, 0.044, "hide", "dark"),
    leg(b, body, [-0.09, -0.06, 0.19], 0.43, 0.044, "hide", "dark"),
    leg(b, body, [0.09, -0.05, -0.22], 0.44, 0.05, "hide", "dark"),
    leg(b, body, [-0.09, -0.05, -0.22], 0.44, 0.05, "hide", "dark"),
  ];

  let stride = 0;
  let gait = 0;
  return {
    body: "horse",
    group: b.group,
    materials: b.materials,
    meshes: b.meshes,
    muzzle: null,
    height: 0.98,
    fire() {},
    update(delta, state) {
      const moving = THREE.MathUtils.clamp(state.speed / 1.2, 0, 1);
      gait += (moving - gait) * Math.min(1, delta * 8);
      stride += delta * (5 + state.speed * 4.5) * gait;
      const rear = Math.max(0, -state.tilt) * 3.2;
      const drive = Math.max(0, state.tilt) * 1.6;
      const swing = 0.62 * gait;
      // A trot: diagonal pairs move together.
      legs[0].rotation.x = Math.sin(stride) * swing - rear * 0.9 - drive * 0.5;
      legs[1].rotation.x = Math.sin(stride + Math.PI) * swing - rear * 1.25 - drive * 0.2;
      legs[2].rotation.x = Math.sin(stride + Math.PI) * swing + drive * 0.5;
      legs[3].rotation.x = Math.sin(stride) * swing + drive * 0.35;
      body.position.y = 0.5 + Math.abs(Math.sin(stride)) * 0.022 * gait;
      // Rearing lifts the forehand; the engine's tilt leans the whole figure.
      body.rotation.x = -rear * 0.22;
      const breath = Math.sin(state.elapsed * 1.7);
      neck.rotation.x = 0.05 * breath - rear * 0.12 + drive * 0.35 + Math.sin(stride * 2) * 0.05 * gait;
      head.rotation.x = 0.06 * Math.sin(state.elapsed * 1.1 + 1) + drive * 0.2;
      tail.rotation.z = Math.sin(state.elapsed * 2.3) * 0.25;
      tail.rotation.x = -0.25 * gait;
    },
  };
}

// ---------------------------------------------------------------- elephant

function buildElephant(color: Faction): Beast {
  const b = new Builder(PALETTE[color].elephant);
  const body = b.joint(b.group, [0, 0.47, 0]);
  b.part(body, ball(0.21), "hide", [0, 0, -0.04], [0, 0, 0], [1, 1, 1.42]);
  // The war blanket and the howdah: a small fighting tower on the back.
  b.part(body, box(0.36, 0.2, 0.32), "armour", [0, 0.07, -0.05]);
  b.part(body, box(0.38, 0.03, 0.34), "trim", [0, -0.04, -0.05]);
  b.part(body, box(0.24, 0.1, 0.22), "dark", [0, 0.23, -0.06]);
  for (const x of [-0.11, 0.11]) for (const z of [-0.16, 0.04]) b.part(body, box(0.03, 0.16, 0.03), "trim", [x, 0.31, z]);
  b.part(body, cone(0.2, 0.1, 4), "trim", [0, 0.44, -0.06], [0, Math.PI / 4, 0]);

  const head = b.joint(body, [0, 0.07, 0.25]);
  b.part(head, ball(0.15), "hide", [0, 0, 0.05], [0, 0, 0], [1, 1.08, 1]);
  // Brow plate and a gilt boss on the forehead.
  b.part(head, ball(0.1), "armour", [0, 0.07, 0.13], [0, 0, 0], [1.1, 0.9, 0.5]);
  b.part(head, ball(0.035), "trim", [0, 0.1, 0.18]);
  const ears = [b.joint(head, [0.13, 0.04, 0.0]), b.joint(head, [-0.13, 0.04, 0.0])];
  b.part(ears[0], ball(0.12), "hide", [0.08, 0, -0.02], [0, 0, 0], [1, 1.15, 0.12]);
  b.part(ears[1], ball(0.12), "hide", [-0.08, 0, -0.02], [0, 0, 0], [1, 1.15, 0.12]);
  // Tusks, capped in metal.
  for (const x of [-0.075, 0.075]) {
    b.part(head, cone(0.03, 0.26, 10), "dark", [x, -0.12, 0.2], [HALF + 0.35, 0, 0]);
    b.part(head, tube(0.033, 0.033, 0.04, 10), "trim", [x, -0.085, 0.11], [HALF + 0.35, 0, 0]);
  }
  // The trunk: four joints, each a little thinner, hanging from the face.
  const trunk: THREE.Group[] = [];
  let parent: THREE.Object3D = head;
  let at: [number, number, number] = [0, -0.05, 0.17];
  for (let i = 0; i < 4; i += 1) {
    const joint = b.joint(parent, at);
    const radius = 0.052 - i * 0.008;
    b.part(joint, tube(radius, radius - 0.008, 0.11, 10), "hide", [0, -0.055, 0]);
    trunk.push(joint);
    parent = joint;
    at = [0, -0.1, 0];
  }

  const tail = b.joint(body, [0, 0.04, -0.33]);
  b.part(tail, tube(0.016, 0.01, 0.2, 6), "hide", [0, -0.1, 0]);

  const legs = [
    leg(b, body, [0.12, -0.1, 0.14], 0.36, 0.066, "hide", "dark"),
    leg(b, body, [-0.12, -0.1, 0.14], 0.36, 0.066, "hide", "dark"),
    leg(b, body, [0.12, -0.1, -0.2], 0.36, 0.07, "hide", "dark"),
    leg(b, body, [-0.12, -0.1, -0.2], 0.36, 0.07, "hide", "dark"),
  ];

  let stride = 0;
  let gait = 0;
  return {
    body: "elephant",
    group: b.group,
    materials: b.materials,
    meshes: b.meshes,
    muzzle: null,
    height: 0.96,
    fire() {},
    update(delta, state) {
      const moving = THREE.MathUtils.clamp(state.speed / 1.0, 0, 1);
      gait += (moving - gait) * Math.min(1, delta * 6);
      stride += delta * (3.2 + state.speed * 2.6) * gait;
      const wind = Math.max(0, -state.tilt) * 3.4;
      const blow = Math.max(0, state.tilt) * 2.2;
      const swing = 0.4 * gait;
      // An elephant ambles: the two legs of one side follow each other.
      legs[0].rotation.x = Math.sin(stride) * swing - wind * 0.5;
      legs[1].rotation.x = Math.sin(stride + Math.PI) * swing - wind * 0.7;
      legs[2].rotation.x = Math.sin(stride + HALF) * swing;
      legs[3].rotation.x = Math.sin(stride + HALF + Math.PI) * swing;
      body.position.y = 0.47 + Math.abs(Math.sin(stride)) * 0.014 * gait;
      body.rotation.z = Math.sin(stride) * 0.03 * gait;
      // Head goes up with the trunk on the wind-up, then the tusks come down.
      head.rotation.x = -wind * 0.3 + blow * 0.42 + Math.sin(state.elapsed * 0.9) * 0.03;
      const flap = Math.sin(state.elapsed * 2.1) * 0.22 + 0.2;
      ears[0].rotation.y = -flap - wind * 0.5;
      ears[1].rotation.y = flap + wind * 0.5;
      const sway = Math.sin(state.elapsed * 1.3) * 0.14;
      trunk.forEach((joint, index) => {
        // Curled high above the head to trumpet, whipped forward on the blow.
        joint.rotation.x = -0.16 - wind * 0.62 + blow * 0.3 + (index > 1 ? 0.25 : 0);
        joint.rotation.z = sway * (index + 1) * 0.4 * (1 - Math.min(1, wind + blow));
      });
      tail.rotation.z = Math.sin(state.elapsed * 2.6) * 0.3;
    },
  };
}

// ----------------------------------------------------------------- chariot

function buildChariot(color: Faction): Beast {
  const b = new Builder(PALETTE[color].chariot);
  const radius = 0.2;
  const car = b.joint(b.group, [0, radius, 0]);
  // The bed, its armoured sides and a pavise across the front.
  b.part(car, box(0.34, 0.05, 0.5), "hide", [0, 0.02, -0.02]);
  b.part(car, box(0.03, 0.17, 0.42), "armour", [0.165, 0.12, -0.06]);
  b.part(car, box(0.03, 0.17, 0.42), "armour", [-0.165, 0.12, -0.06]);
  b.part(car, box(0.36, 0.17, 0.03), "armour", [0, 0.12, -0.27]);
  b.part(car, box(0.36, 0.025, 0.03), "trim", [0, 0.215, -0.27]);
  b.part(car, box(0.035, 0.025, 0.44), "trim", [0.165, 0.215, -0.06]);
  b.part(car, box(0.035, 0.025, 0.44), "trim", [-0.165, 0.215, -0.06]);
  b.part(car, box(0.38, 0.24, 0.025), "armour", [0, 0.16, 0.2], [-0.16, 0, 0]);
  b.part(car, ball(0.05), "trim", [0, 0.17, 0.215], [0, 0, 0], [1, 1, 0.4]);
  // Draught pole reaching forward, and the axle under the bed.
  b.part(car, tube(0.016, 0.016, 0.26, 8), "dark", [0, -0.01, 0.34], [HALF, 0, 0]);
  b.part(car, tube(0.022, 0.022, 0.5, 8), "dark", [0, 0, -0.04], [0, 0, HALF]);
  // Scythes on the hubs: this is a war chariot.
  b.part(car, cone(0.018, 0.12, 6), "trim", [0.31, 0, -0.04], [0, 0, -HALF]);
  b.part(car, cone(0.018, 0.12, 6), "trim", [-0.31, 0, -0.04], [0, 0, HALF]);

  const wheels = [b.joint(car, [0.225, 0, -0.04]), b.joint(car, [-0.225, 0, -0.04])];
  for (const wheel of wheels) {
    b.part(wheel, ring(radius - 0.022, 0.022), "dark", [0, 0, 0], [0, HALF, 0]);
    b.part(wheel, ring(radius - 0.002, 0.008), "trim", [0, 0, 0], [0, HALF, 0]);
    b.part(wheel, tube(0.04, 0.04, 0.06, 10), "trim", [0, 0, 0], [0, 0, HALF]);
    for (let i = 0; i < 4; i += 1) b.part(wheel, box(0.018, (radius - 0.03) * 2, 0.018), "hide", [0, 0, 0], [(i * Math.PI) / 4, 0, 0]);
  }

  // The gun: a banded bronze barrel on a carriage, raised to clear the shield.
  const mount = b.joint(car, [0, 0.33, 0.0]);
  b.part(mount, box(0.14, 0.12, 0.2), "hide", [0, -0.09, -0.04]);
  b.part(mount, tube(0.02, 0.02, 0.2, 8), "dark", [0, -0.01, -0.02], [0, 0, HALF]);
  const barrel = b.joint(mount, [0, 0.02, 0]);
  barrel.rotation.x = -0.1;
  b.part(barrel, tube(0.05, 0.068, 0.5, 16), "dark", [0, 0, 0.12], [HALF, 0, 0]);
  b.part(barrel, ball(0.07), "dark", [0, 0, -0.13]);
  b.part(barrel, ball(0.024), "trim", [0, 0, -0.205]);
  for (const z of [-0.06, 0.12, 0.3]) b.part(barrel, tube(0.066 - (z + 0.06) * 0.03, 0.066 - (z + 0.06) * 0.03, 0.03, 16), "trim", [0, 0, z], [HALF, 0, 0]);
  b.part(barrel, tube(0.062, 0.056, 0.035, 16), "trim", [0, 0, 0.365], [HALF, 0, 0]);
  const muzzle = b.joint(barrel, [0, 0, 0.4]);

  let roll = 0;
  let kick = 0;
  return {
    body: "chariot",
    group: b.group,
    materials: b.materials,
    meshes: b.meshes,
    muzzle,
    height: 0.86,
    fire() {
      kick = 1;
    },
    update(delta, state) {
      roll += (state.speed * delta) / radius;
      for (const wheel of wheels) wheel.rotation.x = roll;
      kick = Math.max(0, kick - delta * 3.2);
      const recoil = kick * kick;
      barrel.position.z = -0.12 * recoil;
      // Taking aim: the muzzle dips level as the engine winds the blow up.
      barrel.rotation.x = -0.1 + Math.max(0, -state.tilt) * 0.5 - recoil * 0.22;
      car.position.y = radius + Math.abs(Math.sin(roll * 2)) * 0.006 * Math.min(1, state.speed) + recoil * 0.012;
      car.rotation.x = -recoil * 0.07;
    },
  };
}

export function buildBeast(body: BeastBody, color: Faction): Beast {
  const beast = body === "horse" ? buildHorse(color) : body === "elephant" ? buildElephant(color) : buildChariot(color);
  beast.group.name = `beast_${body}_${color}`;
  for (const mesh of beast.meshes) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return beast;
}

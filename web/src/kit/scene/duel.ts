/**
 * How a capture is fought. Two warriors close, trade blows in the manner of
 * their rank, and one falls. The script is drawn from the move itself, so both
 * players of a LAN game watch the same fight.
 */
import * as THREE from "three";

import { audio } from "../../audio/audioManager";
import type { Faction, PieceKind } from "../../core/types";
import type { EffectsSystem, ShakeSystem } from "../../scene/effects";
import { spawnGroundWave, spawnSlash } from "../../scene/strikes";
import { Ease, wait, type TweenManager } from "../../scene/tween";
import { buildFighter, type FighterBody, type FighterKind, type FighterLook } from "./fighters";

export interface Theatre {
  scene: THREE.Scene;
  tweens: TweenManager;
  effects: EffectsSystem;
  shake: ShakeSystem;
  /** Sparks per burst at the picture quality in use. */
  sparks: number;
  pan(at: THREE.Vector3): number;
}

type Style = "thrust" | "slash" | "stomp" | "gallop" | "ram" | "shot" | "cleave";
interface Manner {
  style: Style;
  /** Blows the enemy gets to parry before the last one. */
  exchanges: number;
  /** Voice of the fallen: the chess army's cries are shared by every game. */
  cry: PieceKind;
  weight: number;
}

const MANNERS: Record<FighterKind, Manner> = {
  soldier: { style: "thrust", exchanges: 1, cry: "p", weight: 0.35 },
  guard: { style: "slash", exchanges: 2, cry: "b", weight: 0.4 },
  elephant: { style: "stomp", exchanges: 1, cry: "r", weight: 1 },
  horseman: { style: "gallop", exchanges: 1, cry: "n", weight: 0.7 },
  chariot: { style: "ram", exchanges: 1, cry: "r", weight: 0.9 },
  cannon: { style: "shot", exchanges: 1, cry: "b", weight: 0.8 },
  general: { style: "cleave", exchanges: 2, cry: "k", weight: 0.9 },
};

/** Upper bound on one fight, for the watchdog, in seconds. */
export const DUEL_SECONDS = 14;

/** A warrior on the board. */
export class Fighter {
  readonly body: FighterBody;
  readonly root = new THREE.Group();
  blow = 0;
  private speed = 0;
  private elapsed = Math.random() * 10;
  private last = new THREE.Vector3();

  constructor(
    readonly kind: FighterKind,
    readonly side: Faction,
    look: FighterLook,
    readonly scale: number,
    at: THREE.Vector3,
  ) {
    this.body = buildFighter(kind, look);
    this.root.add(this.body.group);
    this.root.scale.setScalar(scale);
    this.root.position.copy(at);
    this.last.copy(at);
  }

  get height(): number {
    return this.body.height * this.scale;
  }

  get reach(): number {
    return this.body.reach * this.scale;
  }

  face(at: THREE.Vector3): void {
    const x = at.x - this.root.position.x;
    const z = at.z - this.root.position.z;
    if (Math.hypot(x, z) > 1e-4) this.root.rotation.y = Math.atan2(x, z);
  }

  setOpacity(value: number): void {
    for (const material of this.body.materials) {
      const see = value < 0.999;
      if (material.transparent !== see) {
        material.transparent = see;
        material.needsUpdate = true;
      }
      material.opacity = value;
    }
  }

  update(delta: number): void {
    if (delta <= 0) return;
    this.elapsed += delta;
    const at = this.root.position;
    const pace = Math.hypot(at.x - this.last.x, at.z - this.last.z) / delta;
    this.speed += (Math.min(4, pace) - this.speed) * Math.min(1, delta * 10);
    this.last.copy(at);
    this.body.update(delta, { speed: this.speed, blow: this.blow, elapsed: this.elapsed });
  }

  /** Geometry is shared by every body of a kind; only the paint is this one's own. */
  dispose(): void {
    this.root.removeFromParent();
    for (const material of this.body.materials) material.dispose();
  }
}

const chestOf = (fighter: Fighter): THREE.Vector3 => fighter.root.position.clone().setY(fighter.height * 0.55);

/** A small repeatable stream of numbers from a text. */
export function dice(text: string): () => number {
  let state = 2166136261;
  for (const char of text) state = Math.imul(state ^ char.charCodeAt(0), 16777619) >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

async function swing(t: Theatre, fighter: Fighter, to: number, duration: number, easing = Ease.outCubic): Promise<void> {
  const from = fighter.blow;
  await t.tweens.to({ duration, easing, onUpdate: (k) => (fighter.blow = from + (to - from) * k) });
}

/** On foot, on hooves or on wheels to a spot, facing where it goes. */
export async function advance(t: Theatre, fighter: Fighter, to: THREE.Vector3, pace = 2.6): Promise<void> {
  const from = fighter.root.position.clone();
  const distance = from.distanceTo(to);
  if (distance < 0.02) return;
  fighter.face(to);
  const hooves = fighter.kind === "horseman" || fighter.kind === "chariot";
  if (hooves) audio.hoofbeats({ pan: t.pan(from), volume: 0.8, beats: Math.max(2, Math.round(distance * 2)) });
  else if (fighter.kind === "elephant") audio.groundSlam({ pan: t.pan(from), volume: 0.35 });
  let step = 0.3;
  await t.tweens.to({
    duration: Math.min(1.7, Math.max(0.35, distance / pace)),
    easing: Ease.inOutCubic,
    onUpdate: (k) => {
      fighter.root.position.lerpVectors(from, to, k);
      if (k * distance > step) {
        step += 0.45;
        if (!hooves) audio.footstep({ pan: t.pan(fighter.root.position), volume: 0.8, timbre: fighter.kind === "soldier" ? "scuff" : "plate" });
        t.effects.spawnSmoke(fighter.root.position.clone().setY(0.05), { count: 1, radius: 0.16, scale: 0.3, growth: 2, life: 0.5, speed: 0.3, rise: 0.12, color: 0x9d9078, opacity: 0.2 });
      }
    },
  });
}

function clash(t: Theatre, at: THREE.Vector3, power: number, color = 0xffd9a0): void {
  audio.steelClash({ pan: t.pan(at), volume: 0.75, weight: power });
  t.effects.spawnBurst(at, color, Math.round(t.sparks * (0.4 + power * 0.5)), { speed: 2.6 + power, life: 0.45 });
  t.effects.spawnFlash(at, 0.7 + power * 0.6, 0.16);
  t.shake.add(0.06 + power * 0.1);
}

/** One blow in the attacker's own manner. Resolves at the moment it lands. */
async function deliver(t: Theatre, by: Fighter, on: Fighter, heavy: boolean, roll: () => number): Promise<void> {
  const { style, weight } = MANNERS[by.kind];
  const from = by.root.position.clone();
  const toward = on.root.position.clone().sub(from).setY(0).normalize();
  by.face(on.root.position);
  const at = chestOf(on);
  if (style === "shot") {
    audio.spellCharge({ pan: t.pan(from), duration: 0.4, volume: 0.35 });
    await swing(t, by, -1, 0.42);
    const muzzle = by.body.muzzle?.getWorldPosition(new THREE.Vector3()) ?? chestOf(by);
    by.blow = 1;
    audio.cannonFire({ pan: t.pan(from), volume: heavy ? 1 : 0.75 });
    t.effects.spawnFlash(muzzle, 1.8, 0.2);
    t.effects.spawnSmoke(muzzle, { count: 7, radius: 0.18, scale: 0.6, growth: 2.6, life: 1.1, speed: 0.9, rise: 0.4, color: 0xb9b2a6, opacity: 0.4 });
    t.shake.add(0.22);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshStandardMaterial({ color: 0x2a2a30, metalness: 0.8, roughness: 0.4, emissive: 0xff5a1a, emissiveIntensity: 1.2 }));
    t.scene.add(ball);
    // An arc: the gun of this game shoots over whatever stands between.
    const flight = THREE.MathUtils.clamp(muzzle.distanceTo(at) * 0.13, 0.2, 0.75);
    const lift = muzzle.distanceTo(at) * 0.16;
    await t.tweens.to({
      duration: flight,
      easing: Ease.linear,
      onUpdate: (k) => {
        ball.position.lerpVectors(muzzle, at, k);
        ball.position.y += Math.sin(Math.PI * k) * lift;
      },
    });
    ball.removeFromParent();
    ball.geometry.dispose();
    (ball.material as THREE.Material).dispose();
    t.effects.spawnBurst(at, 0xff8a3c, t.sparks, { speed: 3.4, life: 0.6 });
    void swing(t, by, 0, 0.5);
    return;
  }
  if (style === "gallop" || style === "ram") {
    // Back off, then run in.
    await t.tweens.to({ duration: 0.3, easing: Ease.outCubic, onUpdate: (k) => { by.root.position.copy(from).addScaledVector(toward, -0.35 * k); by.blow = -k; } });
    audio.hoofbeats({ pan: t.pan(from), volume: 0.9, beats: 4 });
    await t.tweens.to({ duration: 0.26, easing: Ease.inCubic, onUpdate: (k) => { by.root.position.copy(from).addScaledVector(toward, -0.35 + (0.35 + (heavy ? 0.3 : 0.16)) * k); by.blow = -1 + 2 * k; } });
    if (style === "gallop") void spawnSlash(t.scene, t.tweens, at, { color: 0xfff3d8, size: 1.3, tilt: roll() * 1.4 - 0.7 });
    void t.tweens.to({ duration: 0.45, easing: Ease.outCubic, onUpdate: (k) => { by.root.position.copy(from).addScaledVector(toward, (heavy ? 0.3 : 0.16) * (1 - k)); by.blow = 1 - k; } });
    return;
  }
  await swing(t, by, -1, style === "stomp" ? 0.5 : heavy ? 0.36 : 0.24);
  audio.bladeWhoosh({ pan: t.pan(from), volume: 0.7, weight });
  await t.tweens.to({ duration: 0.13, easing: Ease.inCubic, onUpdate: (k) => { by.blow = -1 + 2 * k; by.root.position.copy(from).addScaledVector(toward, 0.16 * k); } });
  if (style === "stomp") {
    audio.groundSlam({ pan: t.pan(from), volume: 0.9 });
    t.shake.add(0.24);
    void spawnGroundWave(t.scene, t.tweens, by.root.position.clone().addScaledVector(toward, by.reach * 0.7).setY(0.03), { color: 0xffc27a, radius: 1.5, height: 0.03, echo: false });
  } else if (style !== "thrust") {
    void spawnSlash(t.scene, t.tweens, at, { color: style === "cleave" ? 0xffdf9a : 0xdfe9ff, size: style === "cleave" ? 1.6 : 1.1, tilt: roll() * 1.8 - 0.9 });
  }
  void t.tweens.to({ duration: 0.34, easing: Ease.outCubic, onUpdate: (k) => { by.blow = 1 - k; by.root.position.copy(from).addScaledVector(toward, 0.16 * (1 - k)); } });
}

/** Knocked back a step, or aside; then back in place. */
async function parry(t: Theatre, fighter: Fighter, away: THREE.Vector3, roll: () => number): Promise<void> {
  const home = fighter.root.position.clone();
  const side = new THREE.Vector3(-away.z, 0, away.x).multiplyScalar(roll() < 0.5 ? -1 : 1);
  const push = roll() < 0.6 ? away.clone().multiplyScalar(0.18) : side.multiplyScalar(0.2);
  await t.tweens.to({ duration: 0.12, easing: Ease.outCubic, onUpdate: (k) => fighter.root.position.copy(home).addScaledVector(push, k) });
  await t.tweens.to({ duration: 0.26, easing: Ease.inOutCubic, onUpdate: (k) => fighter.root.position.copy(home).addScaledVector(push, 1 - k) });
}

/** Down it goes: thrown back, then burnt away to embers. */
export async function fall(t: Theatre, fighter: Fighter, away: THREE.Vector3, ember: number, delay = 0): Promise<void> {
  if (delay > 0) await wait(delay);
  const { cry, weight } = MANNERS[fighter.kind];
  const home = fighter.root.position.clone();
  const spin = fighter.root.quaternion.clone();
  const axis = new THREE.Vector3(away.z, 0, -away.x).normalize();
  audio.deathCry(fighter.side, cry, { pan: t.pan(home), volume: 0.7 + weight * 0.3 });
  fighter.blow = 0;
  await t.tweens.to({
    duration: 0.62,
    easing: Ease.inCubic,
    onUpdate: (k) => {
      fighter.root.position.copy(home).addScaledVector(away, 0.32 * k).setY(Math.sin(Math.PI * k) * 0.1);
      fighter.root.quaternion.setFromAxisAngle(axis, k * HALF_TURN).multiply(spin);
    },
  });
  audio.bodyFall(0.6 + weight * 0.4);
  t.shake.add(0.06 + weight * 0.1);
  const lying = fighter.root.position.clone();
  t.effects.spawnSmoke(lying.clone().setY(0.08), { count: 5, radius: 0.3, scale: 0.4, growth: 2.2, life: 0.8, speed: 0.4, rise: 0.15, color: 0x9d9078, opacity: 0.28 });
  await wait(0.18);
  t.effects.spawnBurst(lying.clone().setY(0.2), ember, t.sparks, { speed: 1.3, life: 0.9, gravity: -1.2, radius: 0.35, rise: 0.6 });
  await t.tweens.to({ duration: 0.5, easing: Ease.linear, onUpdate: (k) => fighter.setOpacity(1 - k) });
}
const HALF_TURN = Math.PI / 2 - 0.08;

/** The exchange of blows and the last one. The loser is left lying to `fall`. */
export async function fight(t: Theatre, attacker: Fighter, victim: Fighter, seed: string): Promise<THREE.Vector3> {
  const roll = dice(seed);
  const manner = MANNERS[attacker.kind];
  const away = victim.root.position.clone().sub(attacker.root.position).setY(0).normalize();
  attacker.face(victim.root.position);
  victim.face(attacker.root.position);
  await wait(0.28);
  const exchanges = Math.max(1, manner.exchanges - (roll() < 0.35 ? 1 : 0));
  for (let i = 0; i < exchanges; i += 1) {
    await deliver(t, attacker, victim, false, roll);
    clash(t, chestOf(victim), manner.weight * 0.7);
    await parry(t, victim, away, roll);
    // The other side answers, unless the gun is out of its reach.
    if (manner.style !== "shot" && roll() < 0.7) {
      await deliver(t, victim, attacker, false, roll);
      clash(t, chestOf(attacker), MANNERS[victim.kind].weight * 0.6);
      await parry(t, attacker, away.clone().negate(), roll);
    }
    await wait(0.1);
  }
  await deliver(t, attacker, victim, true, roll);
  const at = chestOf(victim);
  audio.play("capture", 0.75);
  clash(t, at, 1, 0xffb070);
  t.shake.add(0.2);
  if (manner.weight > 0.6) void spawnGroundWave(t.scene, t.tweens, victim.root.position.clone().setY(0.03), { color: 0xffb060, radius: 1.9, height: 0.03, echo: true });
  return away;
}

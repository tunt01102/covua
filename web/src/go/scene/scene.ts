/**
 * The Go board in the hall. A stone set down is only a stone, until it takes:
 * then it stands up as a warrior, the greater the capture the mightier, and
 * strikes the surrounded group from the board.
 */
import * as THREE from "three";

import { audio } from "../../audio/audioManager";
import { withWatchdog } from "../../core/combatMachine";
import type { Faction, PieceKind } from "../../core/types";
import type { SceneCallbacks, SceneOptions } from "../../kit/contract";
import type { KitController, KitMoveEvent, KitSnapshot } from "../../kit/core/controller";
import { DUEL_SECONDS, Fighter, advance, fall, fight, type Theatre } from "../../kit/scene/duel";
import { LOOKS, type FighterKind } from "../../kit/scene/fighters";
import { GridBoard } from "../../kit/scene/grid";
import { Stage } from "../../kit/scene/stage";
import { QUALITY_SETTINGS } from "../../scene/quality";
import { spawnGroundWave } from "../../scene/strikes";
import { Ease } from "../../scene/tween";
import { otherSide } from "../../kit/core/types";
import type { Go } from "../../../../server/rules/go.js";
import { Bowl, Overlay, STONE_HEIGHT, StoneField, boardSpec, stoneGeometry, stoneMaterial, type Inscription } from "./board";

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export type MoveMarks = "last" | "numbers" | "none";

const ACCENT: Record<Faction, number> = { b: 0xffb14a, w: 0x9fd4ff };
const EMBER: Record<Faction, number> = { b: 0xffa040, w: 0xd6ecff };

/** The warrior a capture of this many stones calls up. */
export const championOf = (stones: number): FighterKind => (stones >= 8 ? "general" : stones >= 3 ? "guard" : "soldier");

const sizeOf = (fen: string): number => Number(fen.split(" ")[0]);

export class GoScene extends Stage<Go> {
  private size = 9;
  private field!: StoneField;
  private overlay!: Overlay;
  private bowls: Record<Faction, Bowl> = { b: new Bowl("b"), w: new Bowl("w") };
  private ghost: THREE.Mesh;
  private ghostMaterials: Record<Faction, THREE.MeshStandardMaterial>;
  /** Stones on their way down or breaking up. */
  private loose = new Set<{ mesh: THREE.Mesh; material: THREE.MeshStandardMaterial }>();
  private fighters = new Set<Fighter>();
  private marks: MoveMarks = "last";
  private turned = false;
  private drawn = "";

  constructor(canvas: HTMLCanvasElement, controller: KitController<Go>, callbacks: SceneCallbacks, options: SceneOptions) {
    super(canvas, controller, callbacks, options, {
      near: "b",
      front: { position: v(0, 9, 8), target: v(0, 0, 0.35) },
      top: { position: v(0, 13.4, 0.4), target: v(0, 0, 0) },
      cinematic: { position: v(9.6, 4.2, 7.2), target: v(-0.4, 0.3, -0.3) },
      map: { position: v(0, 24, 0.6), target: v(0, 0, 0) },
    });
    this.ghostMaterials = { b: stoneMaterial("b"), w: stoneMaterial("w") };
    for (const material of Object.values(this.ghostMaterials)) {
      material.transparent = true;
      material.opacity = 0.5;
      material.depthWrite = false;
    }
    this.ghost = new THREE.Mesh(stoneGeometry, this.ghostMaterials.b);
    this.ghost.visible = false;
    this.scene.add(this.ghost, this.bowls.b.group, this.bowls.w.group);
    this.size = sizeOf(controller.getSnapshot().fen);
    this.board = new GridBoard(boardSpec(this.size));
    this.furnish();
    this.connect();
  }

  private get radius(): number {
    return this.board.spec.piece;
  }

  /** The parts whose size follows the board's. */
  private furnish(): void {
    this.field?.dispose();
    this.overlay?.dispose();
    this.field = new StoneField((name) => this.board.point(name), this.radius, this.size * this.size);
    this.overlay = new Overlay(this.size, this.board.spec.cell, this.radius);
    this.scene.add(this.field.group, this.overlay.mesh);
    this.ghost.scale.setScalar(this.radius);
    // Each player's bowl stands at the right hand, on the hall's floor.
    const side = this.board.width / 2 + 1.05;
    this.bowls.b.group.position.set(side, -0.42, 1.6);
    this.bowls.b.group.rotation.y = 0;
    this.bowls.w.group.position.set(-side, -0.42, -1.6);
    this.bowls.w.group.rotation.y = Math.PI;
    this.drawn = "";
  }

  protected async prepare(onProgress: (ratio: number) => void): Promise<void> {
    onProgress(0.5);
    // The letters on the board and the numbers on the stones are painted with it.
    await document.fonts?.load('700 40px "Crimson Pro"').catch(() => undefined);
    this.board.repaint();
    onProgress(0.9);
  }

  setPieceFace(face: string): void {
    this.marks = (["last", "numbers", "none"].includes(face) ? face : "last") as MoveMarks;
    if (this.ready) this.inscribe();
  }

  protected rebuild(): void {
    const size = sizeOf(this.controller.getSnapshot().fen);
    if (size !== this.size) {
      this.size = size;
      this.swapBoard(new GridBoard(boardSpec(size)));
      this.furnish();
    } else for (const name of Object.keys(this.field.entries())) this.field.set(name, null);
    for (const stone of [...this.loose]) this.discard(stone);
    for (const fighter of this.fighters) fighter.dispose();
    this.fighters.clear();
    this.ghost.visible = false;
    for (const { square, color } of this.controller.getBoard()) this.field.set(square, color);
    this.field.flush();
    this.countPrisoners();
    this.inscribe();
  }

  private countPrisoners(): void {
    const { captured } = this.controller.getSnapshot();
    const black = captured.filter((stone) => stone.color === "b").length;
    this.bowls.w.setPrisoners(black);
    this.bowls.b.setPrisoners(captured.length - black);
  }

  /** Writes the move marks and the count over the stones, when either has changed. */
  private inscribe(): void {
    const { scoring, moves, lastMove } = this.controller.getSnapshot() as KitSnapshot;
    const stones = this.field.entries();
    const notes: Inscription["notes"] = new Map();
    if (this.marks === "numbers") {
      let number = 0;
      for (const move of moves) {
        number += 1;
        if (move.to && stones[move.to]) notes.set(move.to, { text: String(number), on: stones[move.to] });
      }
    } else if (this.marks === "last" && lastMove && stones[lastMove.to]) notes.set(lastMove.to, { text: null, on: stones[lastMove.to] });
    const key = JSON.stringify([[...notes], scoring ? [scoring.dead, Array.from(scoring.owner)] : null, this.turned, this.size, Object.keys(stones).length]);
    if (key === this.drawn) return;
    this.drawn = key;
    this.overlay.draw({ notes, owner: scoring?.owner ?? null, dead: new Set(scoring?.dead), stones, turned: this.turned });
  }

  protected tick(delta: number): void {
    const turned = this.camera.position.z < -0.05;
    if (turned !== this.turned) {
      this.turned = turned;
      if (this.ready) this.inscribe();
    }
    for (const fighter of this.fighters) fighter.update(delta);
  }

  // ------------------------------------------------------------------ input

  private mayPlace(point: string): boolean {
    return this.controller.isHumanTurn() && this.controller.legalTargets(point).length > 0;
  }

  protected onHover(point: string | null): void {
    const { turn, status, phase } = this.controller.getSnapshot();
    if (status === "playing" && phase === "scoring") {
      this.ghost.visible = false;
      const group = point !== null && this.controller.canMark() && this.field.has(point);
      this.board.setHover(group ? point : null);
      this.canvas.style.cursor = group ? "pointer" : "default";
      return;
    }
    const open = point !== null && this.mayPlace(point);
    this.board.setHover(null);
    this.ghost.visible = open;
    if (open) {
      this.ghost.position.copy(this.board.point(point));
      this.ghost.material = this.ghostMaterials[turn];
    }
    this.canvas.style.cursor = open ? "pointer" : "default";
  }

  protected onTap(point: string | null): void {
    if (!point) return;
    if (this.controller.getSnapshot().phase === "scoring") {
      if (this.controller.canMark() && this.field.has(point)) this.toggleDead(point);
      return;
    }
    // A stone cannot be put on a stone: that is a slip of the hand, not a move.
    if (!this.controller.isHumanTurn() || this.field.has(point)) return;
    if (this.mayPlace(point)) {
      this.ghost.visible = false;
      void this.commit(point, point);
      return;
    }
    // Ko, or a stone with no breath.
    this.refuse(point);
    if (this.controller.isTournament()) this.controller.reportIllegalMove();
  }

  /** Turns a whole group from living to dead, or back. */
  private toggleDead(point: string): void {
    const stones = this.field.entries();
    const group = new Set([point]);
    for (const name of group) {
      const at = this.board.point(name);
      const { cell } = this.board.spec;
      for (const [x, z] of [[cell, 0], [-cell, 0], [0, cell], [0, -cell]]) {
        const next = this.board.nearest(at.x + x, at.z + z);
        if (next && stones[next] === stones[point]) group.add(next);
      }
    }
    const dead = new Set((this.controller.getSnapshot() as KitSnapshot).scoring?.dead);
    const kill = !dead.has(point);
    for (const name of group) if (kill) dead.add(name); else dead.delete(name);
    audio.blip("press");
    const action = ["mark", ...dead].join(" ");
    void this.commit(action, action);
  }

  protected clearSelection(): void {
    this.board.clearMarks();
    this.restoreMarks();
  }

  protected restoreMarks(): void {
    this.inscribe();
  }

  protected refuse(from: string): void {
    audio.blip("deny");
    if (!this.board.has(from)) return;
    this.board.setMark(from, "check");
    setTimeout(() => {
      if (!this.disposed) this.board.clearMarks(["check"]);
    }, 700);
  }

  protected onSnapshot(snapshot: KitSnapshot): void {
    this.mood(snapshot, snapshot.moves.length > this.size * this.size * 0.45);
    if (!this.ready || snapshot.busy) return;
    this.ghost.visible = this.ghost.visible && this.controller.isHumanTurn();
    this.inscribe();
  }

  /** The count is read from the whole board: nothing to close in on. */
  protected endFocus(): THREE.Vector3 | null {
    return null;
  }

  // ----------------------------------------------------------- choreography

  private loosen(at: THREE.Vector3, side: Faction): { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial } {
    const material = stoneMaterial(side);
    const mesh = new THREE.Mesh(stoneGeometry, material);
    mesh.castShadow = true;
    mesh.scale.setScalar(this.radius);
    mesh.position.copy(at);
    this.scene.add(mesh);
    const stone = { mesh, material };
    this.loose.add(stone);
    return stone;
  }

  private discard(stone: { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial }): void {
    this.loose.delete(stone);
    stone.mesh.removeFromParent();
    stone.material.dispose();
  }

  protected async perform({ record, ply }: KitMoveEvent): Promise<void> {
    this.board.clearMarks();
    this.ghost.visible = false;
    if (record.type === "pass") {
      audio.blip("press");
      await this.tweens.to({ duration: 0.45, easing: Ease.linear, onUpdate: () => undefined });
      return;
    }
    if (record.type !== "place") {
      this.inscribe();
      return;
    }
    const point = record.to;
    const at = this.field.spot(point);
    const taken = record.captured.map((stone) => stone.square);
    try {
      await this.setDown(at, record.color);
      this.field.set(point, record.color);
      this.field.flush();
      this.inscribe();
      if (taken.length === 0) return;
      if (this.cinematics && !this.tactical) await this.takeByForce(point, record.color, taken, `${record.action}:${ply}`);
      else await this.scatter(at, taken, otherSide(record.color));
    } finally {
      // Whatever was shown, the board ends as the rules left it.
      this.field.set(point, record.color);
      for (const name of taken) this.field.set(name, null);
      this.field.flush();
      this.countPrisoners();
      this.inscribe();
    }
  }

  private async setDown(at: THREE.Vector3, side: Faction): Promise<void> {
    const stone = this.loosen(at, side);
    const pan = this.stereoPan(at);
    try {
      await this.tweens.to({
        duration: 0.24,
        easing: Ease.inCubic,
        onUpdate: (t) => {
          stone.mesh.position.y = 0.95 * (1 - t);
          stone.mesh.rotation.x = 0.28 * (1 - t);
        },
      });
    } finally {
      this.discard(stone);
    }
    audio.woodTap({ pan, weight: 0.34, volume: 1.05 });
    this.board.ripple(at, ACCENT[side], this.board.spec.cell * 0.95, 0.5);
  }

  /** The captured stones break up, the nearest first. */
  private async scatter(from: THREE.Vector3, taken: string[], side: Faction): Promise<void> {
    const sparks = QUALITY_SETTINGS[this.preset].captureParticles;
    const list = taken.map((name) => ({ at: this.field.spot(name), name })).sort((a, b) => a.at.distanceTo(from) - b.at.distanceTo(from));
    for (const { name } of list) this.field.set(name, null);
    this.field.flush();
    this.inscribe();
    audio.play("capture", 0.55);
    const step = Math.min(0.07, 0.6 / list.length);
    await Promise.all(
      list.map(async ({ at }, index) => {
        const stone = this.loosen(at, side);
        const burst = Math.ceil(sparks / Math.min(6, list.length));
        try {
          await this.tweens.to({ duration: 0.001 + index * step, easing: Ease.linear, onUpdate: () => undefined });
          if (index < 14) this.effects.spawnBurst(at.clone().setY(0.2), EMBER[side], burst, { speed: 2, life: 0.55, radius: this.radius });
          stone.material.transparent = true;
          stone.material.needsUpdate = true;
          await this.tweens.to({
            duration: 0.34,
            easing: Ease.outCubic,
            onUpdate: (t) => {
              stone.mesh.position.y = t * 0.75;
              stone.mesh.rotation.z = t * 1.4;
              stone.mesh.scale.setScalar(this.radius * (1 - 0.55 * t));
              stone.material.opacity = 1 - t;
            },
          });
        } finally {
          this.discard(stone);
        }
      }),
    );
  }

  private async rise(kind: FighterKind, side: Faction, at: THREE.Vector3, scale: number, facing: THREE.Vector3): Promise<Fighter> {
    const fighter = new Fighter(kind, side, side === "b" ? LOOKS.onyx : LOOKS.pearl, scale, at);
    this.fighters.add(fighter);
    fighter.root.scale.setScalar(0.01);
    fighter.face(facing);
    this.scene.add(fighter.root);
    audio.spellCharge({ pan: this.stereoPan(at), duration: 0.4, volume: 0.4 });
    void spawnGroundWave(this.scene, this.tweens, at.clone().setY(0.03), { color: ACCENT[side], radius: 0.8, height: 0.03, echo: false });
    this.effects.spawnBurst(at.clone().setY(0.25), ACCENT[side], 14, { speed: 1.5, life: 0.7, gravity: -1.4, radius: 0.25, rise: 0.6 });
    await this.tweens.to({ duration: 0.42, easing: Ease.outBack, onUpdate: (t) => fighter.root.scale.setScalar(Math.max(0.01, fighter.scale * t)) });
    return fighter;
  }

  /** The stone that closed the net becomes a warrior; the group sends out its own, up to three. */
  private async takeByForce(point: string, side: Faction, taken: string[], seed: string): Promise<void> {
    const foe = otherSide(side);
    let settled = false;
    const act = async (): Promise<void> => {
      const home = this.field.spot(point);
      const spots = taken.map((name) => this.field.spot(name)).sort((a, b) => a.distanceTo(home) - b.distanceTo(home));
      // Small boards have room for bigger warriors.
      const scale = this.size === 9 ? 1.05 : this.size === 13 ? 0.92 : 0.8;
      const top = STONE_HEIGHT * this.radius * 0.94;
      const front = spots[0].clone().setY(top);
      const kind = championOf(taken.length);
      this.callbacks.onDuel?.({ attacker: { kind: "s" as PieceKind, color: side }, defender: { kind: "s" as PieceKind, color: foe } });
      const guards = taken.length >= 3 ? spots.slice(-Math.min(2, taken.length - 1)) : [];
      const start = home.clone().setY(top);
      const [attacker, champion, ...others] = await Promise.all([
        this.rise(kind, side, start, scale, front),
        this.rise(taken.length >= 8 ? "guard" : "soldier", foe, front, scale, home),
        ...guards.map((at) => this.rise("soldier", foe, at.clone().setY(top), scale * 0.9, home)),
      ]);
      if (settled) return;
      const toward = front.clone().sub(start).setY(0).normalize();
      const stand = front.clone().addScaledVector(toward, -(attacker.reach + champion.reach));
      const theatre: Theatre = {
        scene: this.scene,
        tweens: this.tweens,
        effects: this.effects,
        shake: this.shake,
        sparks: QUALITY_SETTINGS[this.preset].captureParticles,
        pan: (at) => this.stereoPan(at),
      };
      await Promise.all([this.enterDuel(stand, front, Math.max(attacker.height, champion.height)), advance(theatre, attacker, stand, 2.4)]);
      attacker.face(front);
      if (settled) return;
      const away = await fight(theatre, attacker, champion, seed);
      if (settled) return;
      await Promise.all([
        fall(theatre, champion, away, EMBER[foe]),
        ...others.map((fighter, index) => fall(theatre, fighter, fighter.root.position.clone().sub(stand).setY(0).normalize(), EMBER[foe], 0.12 + index * 0.12)),
        this.scatter(home, taken, foe),
        (async () => {
          await new Promise((resolve) => setTimeout(resolve, 620));
          await Promise.all([this.leaveDuel(), advance(theatre, attacker, start, 2.4)]);
        })(),
      ]);
      if (settled) return;
      await this.tweens.to({ duration: 0.28, easing: Ease.inCubic, onUpdate: (t) => attacker.root.scale.setScalar(Math.max(0.01, attacker.scale * (1 - t))) });
    };
    try {
      const done = await withWatchdog(act(), (DUEL_SECONDS + 6) * 1000, () => console.warn("[scene] a duel ran past its time", seed));
      if (!done) console.warn("[scene] duel cut short");
    } catch (error) {
      console.warn("[scene] duel failed", error);
    } finally {
      settled = true;
      await this.leaveDuel(0);
      for (const fighter of this.fighters) fighter.dispose();
      this.fighters.clear();
      this.callbacks.onDuel?.(null);
    }
  }

  /** What is standing where, for tests of the running game. */
  standing(): Record<string, string> {
    return this.field.entries();
  }

  dispose(): void {
    for (const stone of [...this.loose]) this.discard(stone);
    for (const fighter of this.fighters) fighter.dispose();
    this.field.dispose();
    this.overlay.dispose();
    this.bowls.b.dispose();
    this.bowls.w.dispose();
    for (const material of Object.values(this.ghostMaterials)) material.dispose();
    super.dispose();
  }
}

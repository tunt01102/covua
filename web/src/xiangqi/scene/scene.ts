/**
 * The xiangqi board in the hall: round pieces on the crossings, which rise as
 * the warriors they are named for when one takes another.
 */
import * as THREE from "three";

import { audio } from "../../audio/audioManager";
import { withWatchdog } from "../../core/combatMachine";
import { judgeTap } from "../../core/fairPlay";
import type { Faction, PieceKind } from "../../core/types";
import { subscribeLang } from "../../i18n";
import type { SceneCallbacks, SceneOptions } from "../../kit/contract";
import type { KitController, KitMoveEvent, KitSnapshot } from "../../kit/core/controller";
import { DUEL_SECONDS, Fighter, advance, fall, fight, type Theatre } from "../../kit/scene/duel";
import { LOOKS, type FighterKind } from "../../kit/scene/fighters";
import { GridBoard } from "../../kit/scene/grid";
import { Stage } from "../../kit/scene/stage";
import { QUALITY_SETTINGS } from "../../scene/quality";
import { spawnGroundWave } from "../../scene/strikes";
import { Ease } from "../../scene/tween";
import type { Xiangqi } from "../../../../server/rules/xiangqi.js";
import { BOARD, faceTexture, loadHanzi, type Face } from "./faces";

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

export const WARRIOR: Record<string, FighterKind> = { k: "general", a: "guard", b: "elephant", n: "horseman", r: "chariot", c: "cannon", p: "soldier" };
const ACCENT: Record<Faction, number> = { w: 0xff6a3c, b: 0x6fb8ff };
const EMBER: Record<Faction, number> = { w: 0xff9a4c, b: 0x9fd0ff };
/** How heavy each piece sounds on the wood. */
const WEIGHT: Record<string, number> = { k: 1, r: 0.85, c: 0.7, n: 0.6, b: 0.6, a: 0.45, p: 0.3 };

const RADIUS = BOARD.piece;
const THICK = 0.17;
const LIFT = 0.2;

/** A turned wooden disc: flat top, rounded rim. */
const discGeometry = new THREE.LatheGeometry(
  [[0, 0], [RADIUS * 0.9, 0], [RADIUS * 0.99, THICK * 0.22], [RADIUS, THICK * 0.5], [RADIUS * 0.985, THICK * 0.78], [RADIUS * 0.92, THICK], [0, THICK]].map(([x, y]) => new THREE.Vector2(x, y)),
  48,
);
const faceGeometry = new THREE.CircleGeometry(RADIUS * 0.915, 48);
const WOOD: Record<Faction, number> = { w: 0xc98a4a, b: 0x9a6a3a };

class Disc {
  readonly root = new THREE.Group();
  private readonly turn = new THREE.Group();
  private readonly wood: THREE.MeshStandardMaterial;
  private readonly paint: THREE.MeshStandardMaterial;
  /** 0 resting, 1 held up. */
  raised = 0;
  held = false;

  constructor(readonly kind: string, readonly side: Faction, face: Face) {
    this.wood = new THREE.MeshStandardMaterial({ color: WOOD[side], roughness: 0.48, metalness: 0, envMapIntensity: 0.7 });
    this.paint = new THREE.MeshStandardMaterial({ map: faceTexture(kind, side, face), roughness: 0.55, metalness: 0, envMapIntensity: 0.4 });
    const body = new THREE.Mesh(discGeometry, this.wood);
    body.castShadow = true;
    body.receiveShadow = true;
    const top = new THREE.Mesh(faceGeometry, this.paint);
    top.rotation.x = -Math.PI / 2;
    top.position.y = THICK + 0.002;
    top.receiveShadow = true;
    this.turn.add(body, top);
    this.root.add(this.turn);
  }

  setFace(face: Face): void {
    this.paint.map = faceTexture(this.kind, this.side, face);
  }

  /** Turns the character towards whoever is looking. */
  setYaw(yaw: number): void {
    this.turn.rotation.y = yaw;
  }

  setOpacity(value: number): void {
    for (const material of [this.wood, this.paint]) {
      const see = value < 0.999;
      if (material.transparent !== see) {
        material.transparent = see;
        material.needsUpdate = true;
      }
      material.opacity = value;
    }
  }

  update(delta: number): void {
    this.raised += ((this.held ? 1 : 0) - this.raised) * Math.min(1, delta * 14);
    this.turn.position.y = this.raised * LIFT;
  }

  dispose(): void {
    this.root.removeFromParent();
    this.wood.dispose();
    this.paint.dispose();
  }
}

export class XiangqiScene extends Stage<Xiangqi> {
  protected readonly pointerHeight = THICK;
  private discs = new Map<string, Disc>();
  /** Everything that must be animated but is not standing on a point. */
  private moving = new Set<Disc>();
  private fallen: Disc[] = [];
  private fighters = new Set<Fighter>();
  private selected: string | null = null;
  private targets = new Map<string, boolean>();
  private face: Face = "hanzi";
  private yaw = 0;
  private hovered: Disc | null = null;
  private stopListening: () => void;

  constructor(canvas: HTMLCanvasElement, controller: KitController<Xiangqi>, callbacks: SceneCallbacks, options: SceneOptions) {
    super(canvas, controller, callbacks, options, {
      near: "w",
      front: { position: v(0, 8.3, 8.7), target: v(0, 0, 0.35) },
      top: { position: v(0, 13.6, 0.4), target: v(0, 0, 0) },
      cinematic: { position: v(9.8, 4.2, 7.4), target: v(-0.4, 0.3, -0.3) },
      map: { position: v(0, 25, 0.6), target: v(0, 0, 0) },
    });
    this.board = new GridBoard(BOARD);
    this.stopListening = subscribeLang(() => this.setPieceFace(this.face));
    this.connect();
  }

  protected async prepare(onProgress: (ratio: number) => void): Promise<void> {
    onProgress(0.3);
    await loadHanzi();
    this.board.repaint();
    onProgress(0.9);
  }

  setPieceFace(face: string): void {
    this.face = (["hanzi", "letters", "icons"].includes(face) ? face : "hanzi") as Face;
    for (const disc of this.all()) disc.setFace(this.face);
  }

  private *all(): Generator<Disc> {
    yield* this.discs.values();
    yield* this.moving;
    yield* this.fallen;
  }

  protected rebuild(): void {
    for (const disc of this.all()) disc.dispose();
    for (const fighter of this.fighters) fighter.dispose();
    this.fighters.clear();
    this.discs.clear();
    this.moving.clear();
    this.fallen = [];
    this.selected = null;
    this.targets.clear();
    this.hovered = null;
    for (const { square, kind, color } of this.controller.getBoard()) {
      const disc = new Disc(kind, color, this.face);
      disc.root.position.copy(this.board.point(square));
      this.scene.add(disc.root);
      this.discs.set(square, disc);
    }
    for (const { kind, color } of this.controller.getSnapshot().captured) {
      const disc = new Disc(kind, color, this.face);
      this.scene.add(disc.root);
      this.shelve(disc);
    }
  }

  /** Captured pieces stand in a column beside the board, on their own side's right. */
  private shelve(disc: Disc): void {
    const index = this.fallen.filter((other) => other.side === disc.side).length;
    this.fallen.push(disc);
    const side = disc.side === "w" ? -1 : 1;
    const column = Math.floor(index / 9);
    disc.root.position.set(side * (this.board.width / 2 + 0.62 + column * 0.68), -0.36, side * (3.6 - (index % 9) * 0.78));
    disc.root.scale.setScalar(0.74);
    disc.setOpacity(1);
  }

  protected tick(delta: number): void {
    // Characters stay the right way up for whoever is looking, from either side.
    const goal = this.camera.position.z < -0.05 ? Math.PI : 0;
    this.yaw += (goal - this.yaw) * Math.min(1, delta * 7);
    for (const disc of this.all()) {
      disc.setYaw(this.yaw);
      disc.update(delta);
    }
    for (const fighter of this.fighters) fighter.update(delta);
  }

  // ------------------------------------------------------------------ input

  protected onHover(point: string | null): void {
    const disc = point ? (this.discs.get(point) ?? null) : null;
    const snapshot = this.controller.getSnapshot();
    const mine = disc !== null && snapshot.status === "playing" && this.controller.isHumanTurn() && disc.side === snapshot.turn;
    if (mine && this.hovered !== disc) audio.blip("hover");
    this.hovered = mine ? disc : null;
    this.board.setHover(point && (mine || this.targets.has(point)) ? point : null);
    this.canvas.style.cursor = mine || (point && this.targets.has(point)) ? "pointer" : "default";
  }

  protected onTap(point: string | null): void {
    const snapshot = this.controller.getSnapshot();
    if (snapshot.status !== "playing" || !this.controller.isHumanTurn()) return;
    const disc = point ? this.discs.get(point) : undefined;
    const verdict = judgeTap({
      touchMove: this.touchMove && this.controller.isTournament(),
      holding: this.selected !== null,
      canMove: this.targets.size > 0,
      offBoard: point === null,
      sameSquare: point !== null && point === this.selected,
      legalTarget: point !== null && this.targets.has(point),
      ownPiece: disc?.side === snapshot.turn,
    });
    if (verdict === "move" && this.selected && point) void this.commit(this.selected, point);
    else if (verdict === "select" && point) this.select(point);
    else if (verdict === "release") this.clearSelection();
    else if (verdict === "touch") {
      audio.blip("deny");
      this.controller.reportTouchViolation();
    } else if (verdict === "illegal" && this.selected) {
      const from = this.selected;
      if (!this.controller.isTournament()) this.clearSelection();
      this.refuse(from);
      if (this.controller.isTournament()) this.controller.reportIllegalMove();
    }
  }

  private select(point: string): void {
    this.clearSelection();
    const disc = this.discs.get(point);
    if (!disc) return;
    this.selected = point;
    disc.held = true;
    this.board.setMark(point, "select");
    for (const { to, capture } of this.controller.legalTargets(point)) {
      this.targets.set(to, capture);
      const far = this.board.point(to).distanceTo(this.board.point(point));
      this.board.setMark(to, capture ? "capture" : "move", capture, Math.min(0.14, far * 0.02));
    }
    audio.woodTap({ pan: this.stereoPan(disc.root.position), weight: WEIGHT[disc.kind], volume: 0.8, lift: true });
  }

  protected clearSelection(): void {
    if (this.selected) {
      const disc = this.discs.get(this.selected);
      if (disc) disc.held = false;
    }
    this.selected = null;
    this.targets.clear();
    this.board.clearMarks();
    this.restoreMarks();
  }

  isHoldingPiece(): boolean {
    return this.touchMove && this.selected !== null && this.targets.size > 0;
  }

  protected restoreMarks(): void {
    const { lastMove, inCheck, status, turn } = this.controller.getSnapshot();
    if (lastMove) {
      this.board.setMark(lastMove.from, "last");
      this.board.setMark(lastMove.to, "last");
    }
    if (inCheck && status === "playing") {
      const king = this.find("k", turn);
      if (king) this.board.setMark(king, "check");
    }
  }

  private find(kind: string, side: Faction): string | null {
    for (const [point, disc] of this.discs) if (disc.kind === kind && disc.side === side) return point;
    return null;
  }

  protected refuse(from: string): void {
    audio.blip("deny");
    const disc = this.discs.get(from);
    if (!disc) return;
    const home = this.board.point(from);
    void this.tweens.to({ duration: 0.32, easing: Ease.linear, onUpdate: (t) => disc.root.position.setX(home.x + Math.sin(t * Math.PI * 6) * 0.07 * (1 - t)) });
  }

  protected onSnapshot(snapshot: KitSnapshot): void {
    this.mood(snapshot, snapshot.captured.length >= 12);
    if (this.ready && !this.selected && !snapshot.busy) {
      this.board.clearMarks(["check"]);
      this.restoreMarks();
    }
  }

  protected endFocus(winner: Faction | null): THREE.Vector3 | null {
    if (!winner) return null;
    const point = this.find("k", winner === "w" ? "b" : "w");
    return point ? this.board.point(point, 0.2) : null;
  }

  // ----------------------------------------------------------- choreography

  protected async perform({ record, ply }: KitMoveEvent): Promise<void> {
    const { from, to } = record;
    this.clearSelection();
    this.board.clearMarks();
    const disc = this.discs.get(from);
    if (!disc) return;
    const victim = record.captured.length > 0 ? this.discs.get(to) : undefined;
    this.discs.delete(from);
    this.moving.add(disc);
    if (victim) {
      this.discs.delete(to);
      this.moving.add(victim);
    }
    const start = this.board.point(from);
    const end = this.board.point(to);
    try {
      if (victim && this.cinematics && !this.tactical) await this.duelFor(disc, victim, start, end, `${record.action}:${ply}`);
      else {
        await this.carry(disc, start, end, victim !== undefined || record.kind === "n" || record.kind === "c");
        if (victim) await this.shatter(victim);
      }
    } finally {
      if (this.moving.delete(disc)) {
        disc.root.position.copy(end);
        disc.root.visible = true;
        disc.root.scale.setScalar(1);
        disc.setOpacity(1);
        this.discs.set(to, disc);
      }
      if (victim && this.moving.delete(victim)) {
        victim.root.visible = true;
        this.shelve(victim);
      }
    }
    audio.woodTap({ pan: this.stereoPan(end), weight: WEIGHT[disc.kind], volume: 1 });
    this.board.ripple(end, ACCENT[disc.side], victim ? 1.1 : 0.75);
    this.board.setMark(from, "last");
    this.board.setMark(to, "last");
    if (record.check) {
      audio.play("check", 0.55);
      this.shake.add(0.18);
    }
  }

  /** Lifted, carried and set down, as a hand would move it. */
  private async carry(disc: Disc, from: THREE.Vector3, to: THREE.Vector3, high: boolean): Promise<void> {
    disc.held = false;
    const distance = from.distanceTo(to);
    const height = high ? 0.55 + distance * 0.05 : 0.24;
    await this.tweens.to({
      duration: Math.min(0.85, 0.3 + distance * 0.06),
      easing: Ease.inOutCubic,
      onUpdate: (t) => {
        disc.root.position.lerpVectors(from, to, t);
        disc.root.position.y = Math.sin(Math.PI * t) * height;
      },
    });
  }

  private async shatter(victim: Disc): Promise<void> {
    const at = victim.root.position.clone();
    audio.play("capture", 0.6);
    this.effects.spawnBurst(at.clone().setY(0.25), ACCENT[victim.side], QUALITY_SETTINGS[this.preset].captureParticles, { speed: 2.4, life: 0.5 });
    await this.tweens.to({
      duration: 0.22,
      easing: Ease.inCubic,
      onUpdate: (t) => {
        victim.root.scale.setScalar(1 - 0.6 * t);
        victim.setOpacity(1 - t);
      },
    });
  }

  private get theatre(): Theatre {
    return {
      scene: this.scene,
      tweens: this.tweens,
      effects: this.effects,
      shake: this.shake,
      sparks: QUALITY_SETTINGS[this.preset].captureParticles,
      pan: (at) => this.stereoPan(at),
    };
  }

  /** The piece sinks into a ring of light and its warrior stands up out of it. */
  private async rise(disc: Disc, at: THREE.Vector3): Promise<Fighter> {
    const fighter = new Fighter(WARRIOR[disc.kind], disc.side, disc.side === "w" ? LOOKS.red : LOOKS.black, 1.12, at);
    this.fighters.add(fighter);
    fighter.root.scale.setScalar(0.01);
    this.scene.add(fighter.root);
    this.summon(at, disc.side);
    await this.tweens.to({
      duration: 0.42,
      easing: Ease.outBack,
      onUpdate: (t) => {
        disc.root.scale.setScalar(Math.max(0.01, 1 - t));
        fighter.root.scale.setScalar(Math.max(0.01, fighter.scale * t));
      },
    });
    disc.root.visible = false;
    return fighter;
  }

  private summon(at: THREE.Vector3, side: Faction): void {
    audio.spellCharge({ pan: this.stereoPan(at), duration: 0.4, volume: 0.45 });
    void spawnGroundWave(this.scene, this.tweens, at.clone().setY(0.03), { color: ACCENT[side], radius: 0.9, height: 0.03, echo: false });
    this.effects.spawnBurst(at.clone().setY(0.2), ACCENT[side], 16, { speed: 1.5, life: 0.7, gravity: -1.4, radius: 0.3, rise: 0.6 });
  }

  private async duelFor(disc: Disc, victim: Disc, from: THREE.Vector3, to: THREE.Vector3, seed: string): Promise<void> {
    disc.held = false;
    let settled = false;
    const act = async (): Promise<void> => {
      const theatre = this.theatre;
      this.callbacks.onDuel?.({
        attacker: { kind: disc.kind as PieceKind, color: disc.side },
        defender: { kind: victim.kind as PieceKind, color: victim.side },
      });
      const [attacker, defender] = await Promise.all([this.rise(disc, from), this.rise(victim, to)]);
      const toward = to.clone().sub(from).normalize();
      const room = attacker.reach + defender.reach;
      const gap = from.distanceTo(to);
      // The gun fires from where it stands, over the screen; the others close in.
      const stand = attacker.kind === "cannon" || gap <= room ? from.clone() : to.clone().addScaledVector(toward, -room);
      attacker.face(to);
      defender.face(from);
      await Promise.all([this.enterDuel(stand, to, Math.max(attacker.height, defender.height)), advance(theatre, attacker, stand, 3)]);
      if (settled) return;
      const away = await fight(theatre, attacker, defender, seed);
      if (settled) return;
      await Promise.all([
        fall(theatre, defender, away, EMBER[victim.side]),
        (async () => {
          await new Promise((resolve) => setTimeout(resolve, 520));
          await Promise.all([this.leaveDuel(), advance(theatre, attacker, to, 2.4)]);
        })(),
      ]);
      if (settled) return;
      // Back to wood.
      this.summon(to, disc.side);
      disc.root.position.copy(to);
      disc.root.visible = true;
      await this.tweens.to({
        duration: 0.32,
        easing: Ease.inOutCubic,
        onUpdate: (t) => {
          attacker.root.scale.setScalar(Math.max(0.01, attacker.scale * (1 - t)));
          disc.root.scale.setScalar(Math.max(0.01, t));
        },
      });
    };
    try {
      const done = await withWatchdog(act(), (DUEL_SECONDS + 6) * 1000, () => console.warn("[scene] a duel ran past its time", seed));
      if (!done) console.warn("[scene] duel cut short");
    } catch (error) {
      console.warn("[scene] duel failed", error);
    } finally {
      // Whatever happened on stage, the board gets its piece and its camera back.
      settled = true;
      await this.leaveDuel(0);
      for (const fighter of this.fighters) fighter.dispose();
      this.fighters.clear();
      this.callbacks.onDuel?.(null);
    }
  }

  /** What is standing where, for tests of the running game. */
  standing(): Record<string, string> {
    return Object.fromEntries([...this.discs].map(([point, disc]) => [point, disc.side + disc.kind]));
  }

  dispose(): void {
    this.stopListening();
    for (const disc of this.all()) disc.dispose();
    for (const fighter of this.fighters) fighter.dispose();
    super.dispose();
  }
}

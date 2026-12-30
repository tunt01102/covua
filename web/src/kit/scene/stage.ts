/**
 * The hall round a board game's board: renderer, cameras, arenas, picture
 * quality, the flat map, the duel close-up. A game extends it with its own
 * board, pieces and choreography. It answers the calls the shared interface
 * makes (kit/contract.ts, SceneLike), as the chess SceneEngine does.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

import { audio } from "../../audio/audioManager";
import type { FightStyle } from "../../core/fightStyle";
import type { Faction, GameSnapshot } from "../../core/types";
import { ARENA_LOOKS, type ArenaLook, type ArenaTheme } from "../../scene/arena";
import { Battlefield } from "../../scene/battlefield";
import { EffectsSystem, ShakeSystem } from "../../scene/effects";
import { CastleHall, buildEnvironmentMap, disposeEnvironment } from "../../scene/environment";
import { JungleOverlay } from "../../scene/jungle";
import { OVERHEAD_READING, lensViewOf } from "../../scene/lens";
import { PostFX } from "../../scene/postfx";
import { AUTO_QUALITY_FLOOR, QUALITY_ORDER, QUALITY_SETTINGS, averageFps, type QualityPreset } from "../../scene/quality";
import { readReviewState } from "../../scene/reviewState";
import type { CameraPreset } from "../../scene/sceneEngine";
import { disposeStrikeAssets } from "../../scene/strikes";
import { Ease, TweenManager } from "../../scene/tween";
import type { SceneCallbacks, SceneLike, SceneOptions } from "../contract";
import type { KitController, KitMoveEvent, KitSnapshot } from "../core/controller";
import type { BoardGame } from "../core/types";
import { GridBoard } from "./grid";

export interface Shot {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

export interface StageShots {
  /** Which side sits at the near edge, where row 0 of the board is. */
  near: Faction;
  front: Shot;
  top: Shot;
  cinematic: Shot;
  /** Straight above, for the flat map. */
  map: Shot;
}

const FOV = 46;
const MAP_FOV = 28;
/** The aspect the shots were composed for; narrower windows are pulled back to it. */
const REF_ASPECT = 16 / 9;
const MAX_NARROW_FOV = 60;

export abstract class Stage<G extends BoardGame> implements SceneLike {
  protected readonly renderer: THREE.WebGLRenderer;
  protected readonly scene = new THREE.Scene();
  protected readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 260);
  protected readonly controls: OrbitControls;
  protected readonly tweens = new TweenManager();
  protected readonly effects = new EffectsSystem();
  protected readonly shake = new ShakeSystem();
  protected readonly postfx: PostFX;
  protected preset: QualityPreset;
  protected board!: GridBoard;
  protected elapsed = 0;
  protected interactive = true;
  protected cinematics = true;
  protected tactical = false;
  protected touchMove = false;
  protected sink: ((from: string, to: string) => boolean) | null = null;
  protected disposed = false;
  protected ready = false;

  private readonly hall: CastleHall;
  private readonly battlefield: Battlefield;
  private readonly jungle: JungleOverlay;
  private readonly cameraLamp: THREE.DirectionalLight;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly review = readReviewState();
  private arena: ArenaTheme;
  private rotateBoard = true;
  private running = false;
  private frameId = 0;
  private lastFrameTime = 0;
  private frameErrors = 0;
  private baseFov = FOV;
  private frameScaleApplied = 1;
  private cameraMoveId = 0;
  private endReturn: Shot | null = null;
  private endCinematic = false;
  private duel: { shot: Shot; minDistance: number; interactive: boolean } | null = null;
  private attract = false;
  private showcase = false;
  private showcaseOrbitSpeed = 0.32;
  private covered = 0;
  private lastManualCameraAt = -999;
  private introPlaying = false;
  private introSkipped = false;
  private orbiting = false;
  private cameraFlipped = false;
  private mapReturn: Shot | null = null;
  private struck: THREE.Object3D[] = [];
  private pressed: { x: number; y: number } | null = null;
  private fpsSamples: number[] = [];
  private lastFpsReport = 0;
  private lastQualityStepAt = -1e9;
  private userQualityPin = false;

  protected constructor(
    protected readonly canvas: HTMLCanvasElement,
    protected readonly controller: KitController<G>,
    protected readonly callbacks: SceneCallbacks,
    options: SceneOptions,
    protected readonly shots: StageShots,
  ) {
    this.preset = this.review.quality ?? options.quality;
    this.arena = this.review.arena ?? options.arena;
    const look = ARENA_LOOKS[this.arena];
    const settings = QUALITY_SETTINGS[this.preset];

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.msaaSamples > 0, powerPreference: "high-performance", alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.maxPixelRatio));
    this.renderer.shadowMap.enabled = settings.shadows;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = look.exposure;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene.background = new THREE.Color(look.background);
    this.scene.fog = new THREE.FogExp2(look.fog.color, look.fog.density);

    this.camera.position.copy(shots.front.position);
    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.rotateSpeed = 0.55;
    this.controls.minPolarAngle = 0.12;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.08;
    this.controls.enablePan = false;
    this.controls.target.copy(shots.front.target);

    this.hall = new CastleHall(this.preset, look);
    this.battlefield = new Battlefield(this.preset, look);
    this.jungle = new JungleOverlay(this.preset, look);
    this.scene.add(this.hall.group, this.battlefield.group, this.jungle.group, this.effects.group);

    // Travels with the camera, so whatever faces the player is never in shadow.
    this.cameraLamp = new THREE.DirectionalLight(look.lamp.color, look.lamp.intensity);
    this.cameraLamp.position.set(0, 1.5, 2.5);
    this.camera.add(this.cameraLamp, this.cameraLamp.target);
    this.cameraLamp.target.position.set(0, 0, -1);
    this.scene.add(this.camera);

    this.scene.environment = buildEnvironmentMap(this.renderer, look);
    this.scene.environmentIntensity = look.environment.intensity;
    this.postfx = new PostFX(this.renderer, this.scene, this.camera);
    this.postfx.setGrade(look.grade);
    this.postfx.setBloom(look.bloom);
    this.postfx.setPreset(this.preset);
    if (this.review.noPost) this.postfx.forceDirect("no-post baseline gate");
  }

  // --------------------------------------------------- what a game fills in

  /** Fetches whatever the game needs before its first picture. */
  protected abstract prepare(onProgress: (ratio: number) => void): Promise<void>;
  /** Puts the position on the board from scratch. */
  protected abstract rebuild(): void;
  /** Acts out one move. The record has already been played. */
  protected abstract perform(event: KitMoveEvent): Promise<void>;
  /** Something the game animates by itself. */
  protected abstract tick(delta: number): void;
  protected abstract onTap(point: string | null): void;
  protected abstract onHover(point: string | null): void;
  /** The marks that stand on the board between moves: last move, check. */
  protected abstract restoreMarks(): void;
  protected abstract clearSelection(): void;
  /** What the camera closes in on when a game ends. Null leaves it where it is. */
  protected abstract endFocus(winner: Faction | null): THREE.Vector3 | null;
  /** A move that was refused. */
  protected abstract refuse(from: string): void;
  protected onMapView(_active: boolean): void {}
  protected onSnapshot(_snapshot: KitSnapshot): void {}

  /** Height at which the pointer's ray is read: the top of the pieces. */
  protected readonly pointerHeight: number = 0;

  /** Called at the end of the game's own constructor, once its board exists. */
  protected connect(): void {
    this.scene.add(this.board.group);
    this.board.applyArena(ARENA_LOOKS[this.arena]);
    this.ground.constant = -this.pointerHeight;
    this.controls.addEventListener("start", this.onManualCamera);
    this.controls.addEventListener("change", this.onManualCameraChange);
    this.canvas.addEventListener("pointermove", this.onPointerMove);
    this.canvas.addEventListener("pointerdown", this.onPointerDown);
    window.addEventListener("pointerup", this.onPointerUp);
    window.addEventListener("resize", this.handleResize);
    this.canvas.addEventListener("webglcontextlost", this.onContextLost);
    this.canvas.addEventListener("webglcontextrestored", this.onContextRestored);

    this.controller.setAnimator(async (event) => {
      await this.perform(event);
      if (this.rotateBoard && !this.tactical && !event.isGameOver && this.controller.getSnapshot().mode === "hotseat") await this.orbitBy(Math.PI, 1.15);
    });
    this.controller.on("state", (snapshot) => this.onSnapshot(snapshot));
    this.controller.on("reset", () => {
      this.leaveEndCinematic();
      this.rebuild();
      this.restoreMarks();
    });
    this.controller.on("illegal", ({ from }) => this.refuse(from));
    this.controller.on("gameover", (result) => void this.playEnd(result.winner));
    this.handleResize();
    // ?probe=1: lets a test of the running game find the points on the screen.
    if (this.review.probe) (window as unknown as { __stage: unknown }).__stage = this;
  }

  /** Replaces the board (another size of Go board). */
  protected swapBoard(board: GridBoard): void {
    this.scene.remove(this.board.group);
    this.board.dispose();
    this.board = board;
    this.scene.add(board.group);
    board.applyArena(ARENA_LOOKS[this.arena]);
  }

  // ------------------------------------------------------------------- loop

  async load(): Promise<void> {
    await this.prepare((ratio) => this.callbacks.onLoadProgress(ratio));
    if (this.disposed) return;
    this.ready = true;
    this.rebuild();
    this.restoreMarks();
    this.renderer.compile(this.scene, this.camera);
    this.callbacks.onLoadProgress(1);
    this.callbacks.onReady();
  }

  start(): void {
    if (this.running || this.disposed) return;
    this.running = true;
    this.lastFrameTime = performance.now();
    const loop = (): void => {
      if (!this.running) return;
      this.frameId = requestAnimationFrame(loop);
      try {
        this.frame();
      } catch (error) {
        this.frameErrors += 1;
        if (this.frameErrors <= 3) console.error("[scene] frame failed", error);
        if (this.frameErrors === 3) this.postfx.forceDirect("repeated frame errors");
      }
    };
    this.frameId = requestAnimationFrame(loop);
  }

  private frame(): void {
    const now = performance.now();
    const raw = Math.max(0, now - this.lastFrameTime);
    const delta = Math.min(0.05, raw / 1000);
    this.lastFrameTime = now;
    this.elapsed += delta;
    // Choreography keeps to the clock on the wall even when frames are slow.
    this.tweens.update(Math.min(0.25, raw / 1000));
    this.hall.update(delta);
    this.battlefield.update(delta, this.camera);
    this.jungle.update(delta, this.camera);
    this.board.update(delta);
    this.effects.update(delta);
    this.shake.update(delta);
    this.tick(delta);

    const idle = this.elapsed - this.lastManualCameraAt > 3.2;
    // Seen from above the board is being read: the showcase stops turning it.
    const reading = lensViewOf(this.camera.position, this.controls.target, this.tactical).elevation > OVERHEAD_READING;
    this.controls.autoRotate = !this.tactical && !this.duel && (this.attract || (this.showcase && idle && !reading));
    this.controls.autoRotateSpeed = this.attract ? 0.45 : this.showcaseOrbitSpeed;
    this.controls.update();
    this.postfx.aim(lensViewOf(this.camera.position, this.controls.target, this.tactical));
    this.camera.position.add(this.shake.offset);
    this.postfx.render(delta);
    this.camera.position.sub(this.shake.offset);
    this.sampleFps(raw / 1000);
  }

  private sampleFps(delta: number): void {
    // A stall (a hidden window, a shader being built) is not a frame rate.
    if (delta <= 0 || delta > 1) return;
    this.fpsSamples.push(delta);
    if (this.fpsSamples.length > 120) this.fpsSamples.shift();
    if (this.elapsed - this.lastFpsReport < 1) return;
    this.lastFpsReport = this.elapsed;
    const average = averageFps(this.fpsSamples);
    this.callbacks.onFps(Math.round(average));
    // Step the picture down when the machine cannot keep up, unless the player chose it.
    if (this.review.pinQuality || this.userQualityPin || this.elapsed < 8 || this.fpsSamples.length < 100 || average >= 58) return;
    if (this.elapsed - this.lastQualityStepAt < 6 || this.duel || this.controller.getSnapshot().busy) return;
    const index = QUALITY_ORDER.indexOf(this.preset);
    if (index <= QUALITY_ORDER.indexOf(AUTO_QUALITY_FLOOR)) return;
    this.lastQualityStepAt = this.elapsed;
    this.fpsSamples = [];
    this.setQuality(QUALITY_ORDER[index - 1]);
    this.callbacks.onQualityAdjusted(this.preset);
  }

  // ---------------------------------------------------------------- pointer

  private pointAt(event: PointerEvent): string | null {
    const box = this.canvas.getBoundingClientRect();
    const pointer = new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, -((event.clientY - box.top) / box.height) * 2 + 1);
    this.raycaster.setFromCamera(pointer, this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.ground, new THREE.Vector3());
    return hit ? this.board.nearest(hit.x, hit.z) : null;
  }

  /** Where a point is on the screen, in CSS pixels: how a test (or a coach mark) finds it. */
  screenOf(point: string): { x: number; y: number } {
    this.camera.updateMatrixWorld();
    const at = this.board.point(point, this.pointerHeight).project(this.camera);
    const box = this.canvas.getBoundingClientRect();
    return { x: box.left + ((at.x + 1) / 2) * box.width, y: box.top + ((1 - at.y) / 2) * box.height };
  }

  private onPointerMove = (event: PointerEvent): void => {
    if (this.interactive) this.onHover(this.pointAt(event));
  };

  private onPointerDown = (event: PointerEvent): void => {
    if (this.interactive && event.button === 0) this.pressed = { x: event.clientX, y: event.clientY };
  };

  private onPointerUp = (event: PointerEvent): void => {
    const down = this.pressed;
    this.pressed = null;
    // A press that travelled was the camera being swung round, not a tap.
    if (!this.interactive || !down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 8) return;
    this.onTap(this.pointAt(event));
  };

  /** Sends a move off, to the relay when playing online. */
  protected async commit(from: string, to: string): Promise<void> {
    if (this.sink) {
      // The relay speaks in whole actions ("h3e3"), as the record does.
      const action = from === to ? from : from + to;
      const sent = this.sink(action, action);
      this.clearSelection();
      if (!sent) this.refuse(from);
      return;
    }
    if (!(await this.controller.tryMove(from, to))) this.refuse(from);
  }

  protected stereoPan(at: THREE.Vector3): number {
    return THREE.MathUtils.clamp(at.clone().project(this.camera).x, -1, 1) * 0.6;
  }

  // ---------------------------------------------------------------- cameras

  private shotOf(preset: CameraPreset): Shot {
    if (preset === "top" || preset === "cinematic") return this.shots[preset];
    const { front, near } = this.shots;
    const isNear = (preset === "black" ? "b" : "w") === near;
    if (isNear) return front;
    return { position: front.position.clone().setZ(-front.position.z), target: front.target.clone().setZ(-front.target.z) };
  }

  /** Shape of the part of the window no panel covers: the board is framed for this. */
  private clearAspect(): number {
    const width = this.canvas.parentElement?.clientWidth ?? window.innerWidth;
    return this.camera.aspect * (1 - this.covered / Math.max(1, width));
  }

  /** A panel covers this many pixels on the left: the board moves over to what is left of the window. */
  keepClear(left: number): void {
    const width = this.canvas.parentElement?.clientWidth ?? window.innerWidth;
    // On a narrow window the panel lies across the top instead, and there is nothing to move over to.
    this.covered = left > 0 && left < width / 2 ? left : 0;
    this.handleResize();
  }

  private effectiveFov(base: number): number {
    const aspect = this.clearAspect();
    if (!Number.isFinite(aspect) || aspect >= REF_ASPECT) return base;
    const half = THREE.MathUtils.degToRad(base) / 2;
    const wanted = THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(half) * REF_ASPECT) / Math.max(aspect, 0.2)));
    return Math.min(Math.max(base, wanted), MAX_NARROW_FOV);
  }

  /** How much further back the camera must stand for the board to fill a narrow window as it does a wide one. */
  protected frameScale(): number {
    const aspect = Math.max(this.clearAspect(), 0.2);
    if (!Number.isFinite(aspect) || aspect >= REF_ASPECT) return 1;
    const half = THREE.MathUtils.degToRad(this.camera.fov) / 2;
    const shown = Math.min(half, Math.atan(Math.tan(half) * aspect));
    const wanted = THREE.MathUtils.degToRad(this.baseFov) / 2;
    return THREE.MathUtils.clamp(Math.tan(wanted) / Math.tan(shown), 1, 3);
  }

  private applyFraming(): void {
    this.camera.fov = this.effectiveFov(this.baseFov);
    this.camera.updateProjectionMatrix();
    const next = this.frameScale();
    if (Math.abs(next - this.frameScaleApplied) > 1e-4) {
      const offset = this.camera.position.clone().sub(this.controls.target).multiplyScalar(next / this.frameScaleApplied);
      this.camera.position.copy(this.controls.target).add(offset);
    }
    this.frameScaleApplied = next;
    this.controls.minDistance = (this.tactical ? 11 : 4.5) * next;
    this.controls.maxDistance = (this.tactical ? 40 : 19) * next;
  }

  private framed(shot: Shot): Shot {
    const scale = this.frameScale();
    return { position: shot.position.clone().sub(shot.target).multiplyScalar(scale).add(shot.target), target: shot.target.clone() };
  }

  /** Flies the camera to a shot. A later flight takes it over. */
  private async fly(shot: Shot, duration: number, fov = this.baseFov, exact = false): Promise<void> {
    const id = (this.cameraMoveId += 1);
    const fromPosition = this.camera.position.clone();
    const fromTarget = this.controls.target.clone();
    const fromFov = this.camera.fov;
    this.baseFov = fov;
    const toFov = this.effectiveFov(fov);
    const goal = exact ? shot : this.framed(shot);
    this.controls.enabled = false;
    await this.tweens.to({
      duration,
      easing: Ease.inOutCubic,
      onUpdate: (t) => {
        if (id !== this.cameraMoveId) return;
        this.camera.position.lerpVectors(fromPosition, goal.position, t);
        this.controls.target.lerpVectors(fromTarget, goal.target, t);
        this.camera.fov = fromFov + (toFov - fromFov) * t;
        this.camera.updateProjectionMatrix();
      },
    });
    if (id === this.cameraMoveId) this.controls.enabled = this.interactive && !this.attract;
  }

  setCameraPreset(preset: CameraPreset): void {
    this.endReturn = null;
    this.cameraFlipped = false;
    if (this.tactical) this.setTacticalView(false, this.shotOf(preset));
    else void this.fly(this.shotOf(preset), 1.1);
  }

  /** Swings the camera round the middle of the board; what it looks at swings with it, so both sides get the same picture. */
  protected async orbitBy(angle: number, duration: number): Promise<void> {
    if (this.orbiting) return;
    this.orbiting = true;
    const id = (this.cameraMoveId += 1);
    const target = this.controls.target;
    const from = target.clone();
    const up = new THREE.Vector3(0, 1, 0);
    const around = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(target));
    const start = around.theta;
    this.controls.enabled = false;
    try {
      await this.tweens.to({
        duration,
        easing: Ease.inOutCubic,
        onUpdate: (t) => {
          if (id !== this.cameraMoveId) return;
          around.theta = start + angle * t;
          target.copy(from).applyAxisAngle(up, angle * t);
          this.camera.position.setFromSpherical(around).add(target);
          this.camera.lookAt(target);
        },
      });
    } finally {
      this.orbiting = false;
      if (id === this.cameraMoveId) this.controls.enabled = this.interactive;
    }
  }

  flipCamera(): void {
    if (this.orbiting) return;
    this.cameraFlipped = !this.cameraFlipped;
    this.callbacks.onCameraFlipped?.(this.cameraFlipped);
    void this.orbitBy(Math.PI, 0.95);
  }

  async playIntro(): Promise<void> {
    if (this.introPlaying) return;
    this.introPlaying = true;
    this.introSkipped = false;
    this.interactive = false;
    this.controls.enabled = false;
    this.postfx.setCinematic(true, 7);
    const home = this.shotOf(this.shots.near === "b" ? "black" : "white");
    const path: Shot[] = [
      { position: new THREE.Vector3(13.5, 2.1, 12.5), target: new THREE.Vector3(5, 3.2, 3.5) },
      { position: new THREE.Vector3(9, 2.4, 11), target: new THREE.Vector3(0, 1.4, 0) },
      { position: new THREE.Vector3(2.6, 4.2, 10), target: new THREE.Vector3(0, 0.6, 0) },
      home,
    ];
    this.camera.position.copy(path[0].position);
    this.controls.target.copy(path[0].target);
    for (const shot of path.slice(1)) {
      if (this.introSkipped || this.disposed) break;
      await this.fly(shot, 2.3);
      this.controls.enabled = false;
    }
    const opening = this.framed(home);
    this.camera.position.copy(opening.position);
    this.controls.target.copy(opening.target);
    this.postfx.setCinematic(false);
    this.introPlaying = false;
    this.interactive = true;
    this.controls.enabled = true;
  }

  skipIntro(): void {
    if (!this.introPlaying) return;
    this.introSkipped = true;
    this.tweens.cancelAll();
  }

  private async playEnd(winner: Faction | null): Promise<void> {
    audio.play("fanfare", 0.7);
    const focus = this.endFocus(winner);
    if (this.tactical || !focus) return;
    this.postfx.setCinematic(true, Math.max(4, this.camera.position.distanceTo(focus) * 0.55));
    this.endCinematic = true;
    this.shake.add(0.35);
    this.endReturn ??= { position: this.camera.position.clone(), target: this.controls.target.clone() };
    const away = this.camera.position.clone().sub(focus).normalize().multiplyScalar(3.8);
    await this.fly({ position: focus.clone().add(away).setY(2.3), target: focus }, 2.4, this.baseFov, true);
  }

  /** A new position is on the board: step back from the end-of-game close-up. */
  private leaveEndCinematic(): void {
    if (this.endCinematic) {
      this.endCinematic = false;
      this.postfx.setCinematic(this.showcase || this.attract, 9, true);
    }
    const back = this.endReturn;
    this.endReturn = null;
    if (back) void this.fly(back, 0.7, this.baseFov, true);
  }

  // --------------------------------------------------------- duel close-up

  /**
   * Brings the camera down beside two fighters, from whichever side the player
   * is already looking from.
   */
  protected async enterDuel(a: THREE.Vector3, b: THREE.Vector3, tallest: number): Promise<void> {
    if (this.duel) return;
    const mid = a.clone().add(b).multiplyScalar(0.5).setY(0);
    const axis = b.clone().sub(a).setY(0);
    const separation = axis.length();
    if (separation < 1e-4) axis.set(0, 0, 1);
    axis.normalize();
    const side = new THREE.Vector3(-axis.z, 0, axis.x);
    const toCamera = this.camera.position.clone().sub(mid).setY(0).normalize();
    if (side.dot(toCamera) < 0) side.negate();
    const distance = (2.1 + separation * 0.8 + Math.max(0, tallest - 0.95) * 1.9) * this.frameScale();
    const position = mid
      .clone()
      .addScaledVector(side.multiplyScalar(0.9).addScaledVector(toCamera, 0.4).normalize(), distance)
      .setY(0.95 + separation * 0.22 + tallest * 0.3);
    this.duel = {
      shot: { position: this.camera.position.clone(), target: this.controls.target.clone() },
      minDistance: this.controls.minDistance,
      interactive: this.interactive,
    };
    this.interactive = false;
    this.controls.minDistance = 0.5;
    this.postfx.setCinematic(true, Math.max(2, distance));
    await this.fly({ position, target: mid.setY(tallest * 0.5) }, 0.62, this.baseFov, true);
  }

  protected async leaveDuel(duration = 0.8): Promise<void> {
    const stage = this.duel;
    if (!stage) return;
    this.duel = null;
    this.interactive = stage.interactive;
    if (duration > 0) await this.fly(stage.shot, duration, this.baseFov, true);
    this.camera.position.copy(stage.shot.position);
    this.controls.target.copy(stage.shot.target);
    this.controls.minDistance = stage.minDistance;
    this.controls.enabled = this.interactive && !this.attract;
    this.postfx.setCinematic(this.showcase || this.attract, 9, true);
  }

  // --------------------------------------------------------------- flat map

  isTacticalView(): boolean {
    return this.tactical;
  }

  setTacticalView(active: boolean, exit?: Shot): void {
    if (this.tactical === active) return;
    this.tactical = active;
    this.callbacks.onTacticalView?.(active);
    const look = ARENA_LOOKS[this.arena];
    if (active) {
      const { position, target } = this.camera.position.z < 0 ? this.mirrored(this.shots.map) : this.shots.map;
      this.mapReturn = { position: this.camera.position.clone(), target: this.controls.target.clone() };
      this.strikeWorld();
      this.applyMapLight(look);
      this.controls.enableRotate = false;
      this.controls.minDistance = 11;
      this.controls.maxDistance = 40;
      void this.fly({ position, target }, 0.95, MAP_FOV).then(() => this.applyFraming());
    } else {
      this.restoreWorld();
      (this.scene.background as THREE.Color).setHex(look.background);
      (this.scene.fog as THREE.FogExp2).density = look.fog.density;
      this.renderer.toneMappingExposure = look.exposure;
      this.controls.enableRotate = true;
      this.controls.minDistance = 4.5;
      const back = exit ?? this.mapReturn ?? this.shots.front;
      const exact = !exit && this.mapReturn !== null;
      this.mapReturn = null;
      void this.fly(back, 0.95, FOV, exact).then(() => this.applyFraming());
    }
    this.onMapView(active);
  }

  private mirrored(shot: Shot): Shot {
    return { position: shot.position.clone().setZ(-shot.position.z), target: shot.target.clone().setZ(-shot.target.z) };
  }

  private applyMapLight(look: ArenaLook): void {
    (this.scene.background as THREE.Color).setHex(look.background).multiplyScalar(0.16);
    (this.scene.fog as THREE.FogExp2).density = 0;
    this.renderer.toneMappingExposure = look.exposure * 1.12;
  }

  /** Hides the world but keeps its lights: the board is lit as it was a moment ago. */
  private strikeWorld(): void {
    for (const group of [this.hall.group, this.battlefield.group, this.jungle.group]) {
      for (const child of group.children) {
        if ((child as THREE.Light).isLight || !child.visible) continue;
        child.visible = false;
        this.struck.push(child);
      }
    }
  }

  private restoreWorld(): void {
    for (const object of this.struck) object.visible = true;
    this.struck = [];
  }

  // --------------------------------------------------------------- settings

  setArena(theme: ArenaTheme): void {
    if (theme === this.arena || this.review.arena) return;
    this.arena = theme;
    const look = ARENA_LOOKS[theme];
    this.renderer.toneMappingExposure = look.exposure;
    (this.scene.background as THREE.Color).setHex(look.background);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.setHex(look.fog.color);
    fog.density = look.fog.density;
    this.hall.applyArena(look);
    this.battlefield.applyArena(look);
    this.jungle.applyArena(look);
    this.board.applyArena(look);
    this.postfx.setGrade(look.grade);
    this.postfx.setBloom(look.bloom);
    this.cameraLamp.color.setHex(look.lamp.color);
    this.cameraLamp.intensity = look.lamp.intensity;
    if (this.tactical) {
      this.restoreWorld();
      this.strikeWorld();
      this.applyMapLight(look);
    }
    const previous = this.scene.environment;
    this.scene.environment = buildEnvironmentMap(this.renderer, look);
    this.scene.environmentIntensity = look.environment.intensity;
    disposeEnvironment(previous);
  }

  setQuality(preset: QualityPreset): void {
    if (preset === this.preset || this.review.quality) return;
    this.preset = preset;
    const settings = QUALITY_SETTINGS[preset];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, settings.maxPixelRatio));
    this.renderer.shadowMap.enabled = settings.shadows;
    if (this.tactical) this.restoreWorld();
    this.hall.applyQuality(preset);
    this.battlefield.applyQuality(preset);
    this.jungle.applyQuality(preset);
    if (this.tactical) this.strikeWorld();
    this.postfx.setPreset(preset);
    this.handleResize();
  }

  setUserQualityPin(pinned: boolean): void {
    this.userQualityPin = pinned;
  }

  /** One style of fight in these games. */
  setFightStyle(_style: FightStyle): void {}

  setRankBadges(_enabled: boolean): void {}

  setCaptureCinematics(enabled: boolean): void {
    this.cinematics = enabled;
  }

  setRotateBoard(enabled: boolean): void {
    this.rotateBoard = enabled;
  }

  setTouchMove(enabled: boolean): void {
    this.touchMove = enabled;
  }

  isHoldingPiece(): boolean {
    return false;
  }

  setMoveSink(sink: ((from: string, to: string) => boolean) | null): void {
    this.sink = sink;
  }

  setInteractive(interactive: boolean): void {
    this.interactive = interactive;
    if (this.duel) this.duel.interactive = interactive;
    this.controls.enabled = interactive && !this.introPlaying && !this.attract && !this.duel;
    if (!interactive) {
      this.clearSelection();
      this.onHover(null);
    }
  }

  setShowcase(active: boolean, orbitSpeed = 0.32): void {
    if (this.showcase === active && this.showcaseOrbitSpeed === orbitSpeed) return;
    this.showcase = active;
    this.showcaseOrbitSpeed = orbitSpeed;
    this.postfx.setCinematic(active, 9, true);
  }

  setAttract(active: boolean): void {
    this.attract = active;
    this.postfx.setCinematic(active, 10, true);
    if (active) void this.fly(this.shots.cinematic, 2);
    else this.controls.enabled = this.interactive;
  }

  resync(): void {
    if (!this.ready) return;
    this.rebuild();
    this.restoreMarks();
  }

  showHint(points: string[]): void {
    this.clearSelection();
    this.board.clearMarks(["select", "move", "capture", "hint"]);
    points.forEach((point, index) => this.board.setMark(point, points.length > 1 && index === 0 ? "select" : "hint", true, index * 0.15));
  }

  previewMove(move: { from: string; to: string } | null): void {
    this.board.clearMarks();
    if (!move) {
      this.restoreMarks();
      return;
    }
    this.board.setMark(move.from, "hint", true);
    this.board.setMark(move.to, "hint", true);
  }

  handleResize = (): void => {
    const parent = this.canvas.parentElement;
    const width = parent?.clientWidth ?? window.innerWidth;
    const height = parent?.clientHeight ?? window.innerHeight;
    this.camera.aspect = width / Math.max(1, height);
    if (this.covered > 0) this.camera.setViewOffset(width, height, -this.covered / 2, 0, width, height);
    else this.camera.clearViewOffset();
    this.applyFraming();
    this.renderer.setSize(width, height, false);
    this.postfx.setSize(width, height);
  };

  private onManualCamera = (): void => {
    this.lastManualCameraAt = this.elapsed;
  };

  private onManualCameraChange = (): void => {
    if (!this.controls.autoRotate && !this.orbiting) this.lastManualCameraAt = this.elapsed;
  };

  private onContextLost = (event: Event): void => {
    event.preventDefault();
    this.running = false;
    cancelAnimationFrame(this.frameId);
    this.callbacks.onContextLost();
  };

  private onContextRestored = (): void => {
    // The sky the metal and lacquer reflect was drawn on the card, and went with it.
    const previous = this.scene.environment;
    this.scene.environment = buildEnvironmentMap(this.renderer, ARENA_LOOKS[this.arena]);
    disposeEnvironment(previous);
    this.postfx.setPreset(this.preset);
    this.handleResize();
    this.start();
    this.callbacks.onContextRestored?.();
  };

  protected mood(snapshot: GameSnapshot, tense: boolean): void {
    audio.setIntensity(snapshot.inCheck ? 1 : tense ? 0.6 : 0);
  }

  dispose(): void {
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.frameId);
    this.tweens.cancelAll();
    this.controller.setAnimator(null);
    this.controls.removeEventListener("start", this.onManualCamera);
    this.controls.removeEventListener("change", this.onManualCameraChange);
    this.canvas.removeEventListener("pointermove", this.onPointerMove);
    this.canvas.removeEventListener("pointerdown", this.onPointerDown);
    window.removeEventListener("pointerup", this.onPointerUp);
    window.removeEventListener("resize", this.handleResize);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onContextRestored);
    this.effects.dispose();
    disposeStrikeAssets();
    this.board.dispose();
    this.hall.dispose();
    this.battlefield.dispose();
    this.jungle.dispose();
    disposeEnvironment(this.scene.environment);
    this.scene.environment = null;
    this.postfx.dispose();
    this.controls.dispose();
    this.renderer.dispose();
    // Browsers keep only a few 3D contexts alive: hand this one back.
    this.renderer.forceContextLoss();
  }
}

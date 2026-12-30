import { Chess, type Move, type Square } from "chess.js";

import { withWatchdog } from "./combatMachine";
import { Emitter } from "./emitter";
import {
  type Animator,
  type CapturedPiece,
  type ClockState,
  type DemoOptions,
  type Difficulty,
  type Faction,
  type GameMode,
  type GameResult,
  type GameSnapshot,
  type HistoryRow,
  type LedgerMove,
  type MoveEvent,
  type PieceKind,
  type RuleSet,
  type SquareId,
  type ViolationCount,
  PIECE_VALUE,
} from "./types";
import { AiClient } from "../ai/aiClient";
import type { Level } from "../ai/levels";
import { canStillMate, illegalPenalty } from "./fairPlay";

export interface StartOptions {
  mode: GameMode;
  difficulty: Difficulty;
  playerColor: Faction;
  clockMinutes: number | null;
  /** Only read when `mode === "demo"`. */
  demo?: DemoOptions;
  /**
   * Staged starting position for deterministic review states. Invalid FEN
   * falls back to the standard opening rather than throwing.
   */
  fen?: string | null;
  /** Which of the game's starting setups to use, where it has several. */
  setup?: string;
  /** Exact engine settings for the opponent; overrides `difficulty` (tournament opponents). */
  level?: Level | unknown;
  /** Seconds added to the mover's clock after every move. */
  incrementSeconds?: number;
  /** "tournament": no take-backs, touch-move, illegal-move penalties, FIDE flag-fall. */
  rules?: RuleSet;
  /** Picks up an adjourned game: the moves so far, the clocks and the breaches. */
  resume?: { sans: string[]; /** Who made each move, where turns do not simply alternate. */ by?: Faction[]; whiteMs: number; blackMs: number; violations: ViolationCount };
}

/** A rule breach by the human player, as it happens. */
export interface ViolationEvent {
  kind: "illegal" | "touch";
  /** Half-moves played when it happened. */
  ply: number;
  /** For an illegal move: a warning (opponent gains time) or the loss of the game. */
  penalty?: "warning" | "loss";
  count: ViolationCount;
}

export const DEFAULT_DEMO: DemoOptions = {
  white: "medium",
  black: "medium",
  speed: 1,
  autoRematch: true,
};

/** How long the board sits on the final position before the next showcase game. */
const DEMO_REMATCH_DELAY_MS = 6500;

interface ControllerEvents {
  state: GameSnapshot;
  move: MoveEvent;
  check: Faction;
  gameover: GameResult;
  reset: StartOptions;
  illegal: { from: SquareId; to: SquareId };
  violation: ViolationEvent;
}

const CLOCK_TICK_MS = 100;

/**
 * Ceiling on a single animated move.
 *
 * The longest authored beat (a royal execution with the pillar held over the
 * condemned) runs well under three seconds, so this is generous headroom rather
 * than a tight budget - it only ever fires on a genuine stall.
 */
const ANIMATION_WATCHDOG_MS = 30_000;

/**
 * Owns all chess state. Rendering, audio and UI subscribe to it; it knows
 * nothing about three.js or the DOM.
 */
export class GameController extends Emitter<ControllerEvents> {
  private chess = new Chess();
  private ai = new AiClient();
  private animator: Animator | null = null;
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private rematchTimer: ReturnType<typeof setTimeout> | null = null;
  private lastTickAt = 0;
  private generation = 0;
  private paused = false;
  private demoRound = 1;
  /** Times the animator had to be force-released. Non-zero is a defect signal. */
  private animationTimeouts = 0;
  /** Resolvers waiting for the showcase to leave the paused state. */
  private resumeWaiters: (() => void)[] = [];
  /** Online only: both seats are filled and the relay accepts moves. */
  private networkReady = false;

  private status: GameSnapshot["status"] = "idle";
  private options: StartOptions = {
    mode: "ai",
    difficulty: "medium",
    playerColor: "w",
    clockMinutes: null,
  };
  private clock: ClockState = { enabled: false, initialMs: 0, incrementMs: 0, whiteMs: 0, blackMs: 0 };
  private violations: ViolationCount = { illegal: 0, touch: 0 };
  private result: GameResult | null = null;
  private thinking = false;
  private busy = false;
  private snapshot: GameSnapshot = this.buildSnapshot();

  /** The renderer registers an async animator; moves wait for it to finish. */
  setAnimator(animator: Animator | null): void {
    this.animator = animator;
  }

  getSnapshot(): GameSnapshot {
    return this.snapshot;
  }

  getBoard(): { square: SquareId; kind: PieceKind; color: Faction }[] {
    const out: { square: SquareId; kind: PieceKind; color: Faction }[] = [];
    for (const row of this.chess.board()) {
      for (const cell of row) {
        if (!cell) continue;
        out.push({ square: cell.square, kind: cell.type as PieceKind, color: cell.color as Faction });
      }
    }
    return out;
  }

  /**
   * Destinations for a piece, deduplicated by square (a promotion generates one
   * move per candidate piece) and tagged so the board can colour-code them.
   */
  legalTargets(from: SquareId): { to: SquareId; capture: boolean; castle: boolean; promotion: boolean }[] {
    const moves = this.chess.moves({ square: from as Square, verbose: true }) as Move[];
    const targets = new Map<SquareId, { to: SquareId; capture: boolean; castle: boolean; promotion: boolean }>();
    for (const move of moves) {
      const existing = targets.get(move.to);
      const entry = existing ?? { to: move.to, capture: false, castle: false, promotion: false };
      entry.capture = entry.capture || move.flags.includes("c") || move.flags.includes("e");
      entry.castle = entry.castle || move.flags.includes("k") || move.flags.includes("q");
      entry.promotion = entry.promotion || move.flags.includes("p");
      targets.set(move.to, entry);
    }
    return [...targets.values()];
  }

  isPromotion(from: SquareId, to: SquareId): boolean {
    const moves = this.chess.moves({ square: from as Square, verbose: true }) as Move[];
    return moves.some((move) => move.to === to && move.flags.includes("p"));
  }

  pieceAt(square: SquareId): { kind: PieceKind; color: Faction } | null {
    const piece = this.chess.get(square as Square);
    if (!piece) return null;
    return { kind: piece.type as PieceKind, color: piece.color as Faction };
  }

  isHumanTurn(): boolean {
    if (this.status !== "playing" || this.busy) return false;
    if (this.options.mode === "attract" || this.options.mode === "demo") return false;
    if (this.options.mode === "hotseat") return true;
    // ONLINE: the seat colour is playerColor, and the board stays locked until
    // the relay reports both seats filled. Without that second guard the host
    // could move into an empty hall before an opponent arrived.
    if (this.options.mode === "online" && !this.networkReady) return false;
    return this.chess.turn() === this.options.playerColor;
  }

  // ------------------------------------------------------------ online seams
  //
  // In online mode the RELAY is authoritative. The controller keeps its own
  // chess.js instance purely so the board, ledger and animations have something
  // local to read - every move still round-trips through the server, and any
  // disagreement is resolved by `syncToFen`, never by the local copy.

  /** Gates the board until the relay reports two seated players. */
  setNetworkReady(ready: boolean): void {
    if (this.networkReady === ready) return;
    this.networkReady = ready;
    this.publish();
  }

  isNetworkReady(): boolean {
    return this.networkReady;
  }

  /**
   * Plays a move the SERVER has already validated. Bypasses the local turn
   * check on purpose - the mover is the opponent, so `isHumanTurn()` is false
   * by definition.
   */
  async applyRemoteMove(from: SquareId, to: SquareId, promotion?: PieceKind, _color?: Faction): Promise<boolean> {
    if (this.status !== "playing") return false;
    // The opponent may answer while our own move is still being performed (a
    // capture duel runs for several seconds, and their seat may have cutscenes
    // off). Two moves animating at once corrupt the scene's piece map, so the
    // reply waits for the board to come to rest first.
    const generation = this.generation;
    while (this.busy) {
      await new Promise((resolve) => setTimeout(resolve, 40));
      if (generation !== this.generation || this.status !== "playing") return false;
    }
    return this.play(from, to, promotion);
  }

  /**
   * Divergence recovery. If the relay's FEN is not the position we hold, the
   * local board is wrong and gets rebuilt from the authoritative one. Returns
   * true when a correction actually happened, so the renderer can resync.
   */
  syncToFen(fen: string): boolean {
    if (this.chess.fen() === fen) return false;
    try {
      const next = new Chess();
      next.load(fen);
      this.chess = next;
    } catch (error) {
      console.warn("[game] relay sent an unloadable FEN", error);
      return false;
    }
    console.warn("[game] local board diverged from the relay - resynced");
    this.busy = false;
    this.publish();
    // The authoritative position may be the one that ended the game.
    this.checkEnd();
    return true;
  }

  /** The relay declared the result (resignation, timeout, abandonment). */
  applyRemoteResult(result: GameResult): void {
    if (this.status === "over") return;
    this.finish(result);
  }

  /** Mirrors the server clock. The relay owns time in online mode. */
  applyRemoteClock(clock: ClockState): void {
    if (this.options.mode !== "online") return;
    this.clock = { ...clock };
    this.publish();
  }

  start(options: StartOptions): void {
    this.generation += 1;
    this.ai.cancel();
    this.clearRematchTimer();
    this.releasePause();
    this.paused = false;
    if (options.mode !== "demo" || this.options.mode !== "demo") this.demoRound = 1;
    this.options = options.mode === "demo" ? { ...options, demo: options.demo ?? DEFAULT_DEMO } : options;
    this.chess = new Chess();
    if (options.fen) {
      try {
        this.chess.load(options.fen);
      } catch (error) {
        console.warn("[game] ignoring invalid staged FEN", error);
        this.chess = new Chess();
      }
    }
    this.status = "playing";
    this.result = null;
    this.thinking = false;
    this.busy = false;
    const ms = options.clockMinutes ? options.clockMinutes * 60_000 : 0;
    this.clock = {
      enabled: options.clockMinutes !== null,
      initialMs: ms,
      incrementMs: Math.max(0, options.incrementSeconds ?? 0) * 1000,
      whiteMs: ms,
      blackMs: ms,
    };
    this.violations = { illegal: 0, touch: 0 };
    if (options.resume) {
      // An adjourned game is rebuilt move by move so the ledger and the
      // repetition count are the real ones, not a bare position.
      try {
        for (const san of options.resume.sans) this.chess.move(san);
        this.clock.whiteMs = Math.max(0, options.resume.whiteMs);
        this.clock.blackMs = Math.max(0, options.resume.blackMs);
        this.violations = { ...options.resume.violations };
      } catch (error) {
        console.warn("[game] adjourned game could not be replayed - starting it afresh", error);
        this.chess = new Chess();
      }
    }
    this.animationTimeouts = 0;
    if (options.mode !== "online") this.networkReady = false;
    this.emit("reset", options);
    this.publish();
    // A staged FEN may already be terminal (review states, shared positions).
    // Evaluate before starting a clock or dispatching an engine search.
    if (this.checkEnd()) return;
    this.startClock();
    void this.maybeRunEngine();
  }

  stop(): void {
    this.generation += 1;
    this.ai.cancel();
    this.clearRematchTimer();
    this.stopClock();
    this.status = "idle";
    this.thinking = false;
    this.busy = false;
    this.paused = false;
    this.releasePause();
    this.publish();
  }

  // ------------------------------------------------------- showcase controls

  /**
   * Halts the showcase between plies. A search already in flight is allowed to
   * finish, but its move is held back until playback resumes.
   */
  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) {
      this.stopClock();
    } else {
      this.releasePause();
      this.startClock();
    }
    this.publish();
    if (!paused) void this.maybeRunEngine();
  }

  togglePaused(): void {
    this.setPaused(!this.paused);
  }

  isPaused(): boolean {
    return this.paused;
  }

  /** Diagnostics for the QA gate: how often the animator had to be released. */
  getAnimationTimeouts(): number {
    return this.animationTimeouts;
  }

  /** Live pacing change — takes effect on the next ply. */
  setDemoSpeed(speed: number): void {
    if (!this.options.demo) return;
    this.options = { ...this.options, demo: { ...this.options.demo, speed: clamp(speed, 0.25, 4) } };
    this.publish();
  }

  setDemoAutoRematch(autoRematch: boolean): void {
    if (!this.options.demo) return;
    this.options = { ...this.options, demo: { ...this.options.demo, autoRematch } };
    if (!autoRematch) this.clearRematchTimer();
    this.publish();
  }

  /** Restart the showcase immediately with the same settings. */
  restartDemo(): void {
    if (this.options.mode !== "demo") return;
    this.demoRound += 1;
    this.start({ ...this.options });
  }

  private releasePause(): void {
    const waiters = this.resumeWaiters;
    this.resumeWaiters = [];
    for (const resolve of waiters) resolve();
  }

  private async waitWhilePaused(): Promise<void> {
    while (this.paused && this.status === "playing") {
      await new Promise<void>((resolve) => this.resumeWaiters.push(resolve));
    }
  }

  private clearRematchTimer(): void {
    if (this.rematchTimer !== null) {
      clearTimeout(this.rematchTimer);
      this.rematchTimer = null;
    }
  }

  async tryMove(from: SquareId, to: SquareId, promotion?: PieceKind): Promise<boolean> {
    if (!this.isHumanTurn()) return false;
    return this.play(from, to, promotion);
  }

  private async play(from: SquareId, to: SquareId, promotion?: PieceKind): Promise<boolean> {
    let move: Move | null = null;
    try {
      move = this.chess.move({ from, to, promotion: promotion ?? "q" }) as Move;
    } catch {
      move = null;
    }
    if (!move) {
      this.emit("illegal", { from, to });
      return false;
    }
    if (this.clock.enabled && this.clock.incrementMs) {
      if (move.color === "w") this.clock.whiteMs += this.clock.incrementMs;
      else this.clock.blackMs += this.clock.incrementMs;
    }
    await this.commit(move);
    return true;
  }

  private async commit(move: Move): Promise<void> {
    const generation = this.generation;
    this.busy = true;

    const capture = this.buildCapture(move);
    const rook = this.buildRookTrip(move);
    const inCheck = this.chess.isCheck();
    const gameOver = this.chess.isGameOver();

    const event: MoveEvent = {
      color: move.color as Faction,
      kind: move.piece as PieceKind,
      from: move.from,
      to: move.to,
      san: move.san,
      capture,
      rook,
      promotion: (move.promotion as PieceKind | undefined) ?? null,
      isCheck: inCheck,
      isGameOver: gameOver,
    };

    this.publish();
    this.emit("move", event);
    if (inCheck) this.emit("check", this.chess.turn() as Faction);

    if (this.animator) {
      // WATCHDOG - the structural fix for the queen-freeze class of bug.
      //
      // The animator resolves its promises from inside the render loop. If that
      // loop stops (backgrounded tab, a throwing effect, tweens cancelled
      // mid-flight) those promises never settle, this await blocks forever, and
      // `busy` stays true - the game is then permanently unresponsive with no
      // error anywhere. Bounding it means a broken animation costs a dropped
      // flourish, never the turn.
      const finished = await withWatchdog(this.animator(event), ANIMATION_WATCHDOG_MS, () => {
        this.animationTimeouts += 1;
        console.warn(
          `[game] animator exceeded ${ANIMATION_WATCHDOG_MS}ms on ${event.san} - releasing the turn`,
        );
      });
      if (!finished) {
        // The board state is already authoritative (chess.js applied the move
        // before the animation started), so play continues from a correct
        // position even though the flourish was cut short.
        this.emit("state", this.snapshot);
      }
    }
    if (generation !== this.generation) return;

    this.busy = false;
    this.publish();

    if (this.checkEnd()) return;
    void this.maybeRunEngine();
  }

  private buildCapture(move: Move): MoveEvent["capture"] {
    if (move.flags.includes("e")) {
      const square = `${move.to[0]}${move.from[1]}`;
      return { square, kind: "p", color: move.color === "w" ? "b" : "w" };
    }
    if (move.captured) {
      return {
        square: move.to,
        kind: move.captured as PieceKind,
        color: move.color === "w" ? "b" : "w",
      };
    }
    return null;
  }

  private buildRookTrip(move: Move): MoveEvent["rook"] {
    if (move.flags.includes("k")) {
      const rank = move.color === "w" ? "1" : "8";
      return { from: `h${rank}`, to: `f${rank}` };
    }
    if (move.flags.includes("q")) {
      const rank = move.color === "w" ? "1" : "8";
      return { from: `a${rank}`, to: `d${rank}` };
    }
    return null;
  }

  private checkEnd(): boolean {
    if (!this.chess.isGameOver()) return false;
    const loser = this.chess.turn() as Faction;
    if (this.chess.isCheckmate()) {
      this.finish({ winner: loser === "w" ? "b" : "w", reason: "checkmate" });
      return true;
    }
    if (this.chess.isStalemate()) {
      this.finish({ winner: null, reason: "stalemate" });
      return true;
    }
    if (this.chess.isThreefoldRepetition()) {
      this.finish({ winner: null, reason: "threefold" });
      return true;
    }
    if (this.chess.isInsufficientMaterial()) {
      this.finish({ winner: null, reason: "insufficient" });
      return true;
    }
    this.finish({ winner: null, reason: "draw" });
    return true;
  }

  private finish(result: GameResult): void {
    this.generation += 1;
    this.ai.cancel();
    this.stopClock();
    this.releasePause();
    this.status = "over";
    this.thinking = false;
    this.busy = false;
    this.result = result;
    this.publish();
    this.emit("gameover", result);
    this.scheduleDemoRematch();
  }

  /** Keeps a recording session rolling: a new duel starts on its own. */
  private scheduleDemoRematch(): void {
    if (this.options.mode !== "demo" || !this.options.demo?.autoRematch) return;
    this.clearRematchTimer();
    this.rematchTimer = setTimeout(() => {
      this.rematchTimer = null;
      if (this.status !== "over" || this.options.mode !== "demo") return;
      this.demoRound += 1;
      this.start({ ...this.options });
    }, DEMO_REMATCH_DELAY_MS);
  }

  resign(): void {
    if (this.status !== "playing") return;
    const loser =
      this.options.mode === "ai" || this.options.mode === "online"
        ? this.options.playerColor
        : (this.chess.turn() as Faction);
    this.finish({ winner: loser === "w" ? "b" : "w", reason: "resignation" });
  }

  /** Undo one ply (hotseat) or a full move pair (vs computer). */
  undo(): boolean {
    // Competition games are never taken back, finished or not.
    if (this.options.rules === "tournament") return false;
    if (this.status === "over") {
      this.status = "playing";
      this.result = null;
    }
    if (this.status !== "playing" || this.busy || this.thinking) return false;
    // Online play has no takebacks: the relay holds the authoritative history
    // and the opponent never consented to rewinding it.
    if (this.options.mode === "online") return false;
    if (this.chess.history().length === 0) return false;
    this.generation += 1;
    this.ai.cancel();
    this.chess.undo();
    if (this.options.mode === "ai" && this.chess.turn() !== this.options.playerColor) {
      this.chess.undo();
    }
    this.thinking = false;
    this.busy = false;
    this.publish();
    return true;
  }

  private async maybeRunEngine(): Promise<void> {
    if (this.status !== "playing" || this.paused) return;
    const mode = this.options.mode;
    if (mode === "hotseat" || mode === "online") return;
    const turn = this.chess.turn() as Faction;
    if (mode === "ai" && turn === this.options.playerColor) return;
    if (this.thinking) return;

    const generation = this.generation;
    this.thinking = true;
    this.publish();

    const demo = mode === "demo" ? (this.options.demo ?? DEFAULT_DEMO) : null;
    const difficulty: Difficulty =
      mode === "attract" ? "medium" : demo ? (turn === "w" ? demo.white : demo.black) : this.options.difficulty;
    const started = performance.now();
    const best = await this.ai.bestMove(this.chess.fen(), (mode === "ai" && (this.options.level as Level)) || difficulty);
    if (generation !== this.generation || this.status !== "playing") {
      this.thinking = false;
      return;
    }

    // A tiny floor on think time keeps instant replies from feeling robotic;
    // the showcase lingers longer so captures and camera work land on camera.
    const elapsed = performance.now() - started;
    const base = mode === "attract" ? 900 : demo ? 1150 : 420;
    const floor = demo ? clamp(base / demo.speed, 120, 6000) : base;
    if (elapsed < floor) await wait(floor - elapsed);
    if (generation !== this.generation || this.status !== "playing") {
      this.thinking = false;
      return;
    }

    // Pausing holds the finished move back instead of throwing the search away.
    if (this.paused) {
      this.thinking = false;
      this.publish();
      await this.waitWhilePaused();
      if (generation !== this.generation || this.status !== "playing") return;
    }

    this.thinking = false;
    if (!best) {
      this.checkEnd();
      this.publish();
      return;
    }
    await this.play(best.from, best.to, best.promotion ?? undefined);
  }

  private startClock(): void {
    this.stopClock();
    if (!this.clock.enabled || this.paused || this.status !== "playing") return;
    this.lastTickAt = performance.now();
    this.clockTimer = setInterval(() => this.tickClock(), CLOCK_TICK_MS);
  }

  private stopClock(): void {
    if (this.clockTimer !== null) {
      clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
  }

  private tickClock(): void {
    if (this.status !== "playing" || this.paused) return;
    const now = performance.now();
    const delta = now - this.lastTickAt;
    this.lastTickAt = now;
    // While a move is being performed nobody's clock runs: the cutscene of the
    // computer's capture is not the player's thinking time.
    if (this.busy) return;
    const turn = this.chess.turn() as Faction;
    if (turn === "w") this.clock.whiteMs = Math.max(0, this.clock.whiteMs - delta);
    else this.clock.blackMs = Math.max(0, this.clock.blackMs - delta);

    if (this.clock.whiteMs === 0 || this.clock.blackMs === 0) {
      const loser: Faction = this.clock.whiteMs === 0 ? "w" : "b";
      this.finish({ winner: this.winnerOnForfeit(loser), reason: "timeout" });
      return;
    }
    this.publish();
  }

  /**
   * Who wins when `loser` forfeits on the clock or on a second illegal move.
   * Under tournament rules the opponent must still be able to mate; if not,
   * the game is drawn.
   */
  private winnerOnForfeit(loser: Faction): Faction | null {
    const winner: Faction = loser === "w" ? "b" : "w";
    if (this.options.rules !== "tournament") return winner;
    const pieces = this.getBoard()
      .filter((piece) => piece.color === winner)
      .map((piece) => piece.kind);
    return canStillMate(pieces) ? winner : null;
  }

  // ------------------------------------------------------- tournament conduct

  isTournament(): boolean {
    return this.options.rules === "tournament";
  }

  getViolations(): ViolationCount {
    return { ...this.violations };
  }

  /** The player tried to let go of a piece they had touched. Written down, no penalty. */
  reportTouchViolation(): void {
    if (!this.isTournament() || this.status !== "playing") return;
    this.violations = { ...this.violations, touch: this.violations.touch + 1 };
    this.publish();
    this.emit("violation", { kind: "touch", ply: this.chess.history().length, count: this.getViolations() });
  }

  /**
   * The player tried a move the rules do not allow. First time: the opponent
   * gets two minutes. Second time: the game is lost.
   */
  reportIllegalMove(): void {
    if (!this.isTournament() || this.status !== "playing") return;
    const count = this.violations.illegal + 1;
    this.violations = { ...this.violations, illegal: count };
    const penalty = illegalPenalty(count);
    const ply = this.chess.history().length;
    const player = this.options.playerColor;
    if (penalty.kind === "warning") {
      if (this.clock.enabled) {
        if (player === "w") this.clock.blackMs += penalty.opponentBonusMs;
        else this.clock.whiteMs += penalty.opponentBonusMs;
      }
      this.publish();
      this.emit("violation", { kind: "illegal", ply, penalty: "warning", count: this.getViolations() });
      return;
    }
    this.emit("violation", { kind: "illegal", ply, penalty: "loss", count: this.getViolations() });
    this.finish({ winner: this.winnerOnForfeit(player), reason: "illegal" });
  }

  private buildSnapshot(): GameSnapshot {
    const verbose = this.chess.history({ verbose: true }) as Move[];
    const sanList = verbose.map((move) => move.san);
    const history: HistoryRow[] = [];
    for (let i = 0; i < sanList.length; i += 2) {
      history.push({
        number: i / 2 + 1,
        white: sanList[i] ?? null,
        black: sanList[i + 1] ?? null,
      });
    }

    const moves: LedgerMove[] = verbose.map((move, index) => ({
      ply: index,
      number: Math.floor(index / 2) + 1,
      color: move.color as Faction,
      kind: move.piece as PieceKind,
      san: move.san,
      from: move.from,
      to: move.to,
      capture: move.flags.includes("c") || move.flags.includes("e"),
      castle: move.flags.includes("k") || move.flags.includes("q"),
      promotion: (move.promotion as PieceKind | undefined) ?? null,
      check: move.san.endsWith("+"),
      mate: move.san.endsWith("#"),
    }));

    const captured: CapturedPiece[] = [];
    let diff = 0;
    for (const move of verbose) {
      if (!move.captured) continue;
      const kind = move.captured as PieceKind;
      const color: Faction = move.color === "w" ? "b" : "w";
      captured.push({ kind, color });
      diff += color === "b" ? PIECE_VALUE[kind] : -PIECE_VALUE[kind];
    }
    for (const move of verbose) {
      if (!move.promotion) continue;
      const gain = PIECE_VALUE[move.promotion as PieceKind] - PIECE_VALUE.p;
      diff += move.color === "w" ? gain : -gain;
    }

    const last = verbose.length > 0 ? verbose[verbose.length - 1] : null;

    return {
      status: this.status,
      mode: this.options.mode,
      difficulty: this.options.difficulty,
      playerColor: this.options.playerColor,
      turn: this.chess.turn() as Faction,
      fen: this.chess.fen(),
      pgn: this.chess.pgn(),
      inCheck: this.chess.isCheck(),
      thinking: this.thinking,
      busy: this.busy,
      result: this.result,
      history,
      sanList,
      moves,
      captured,
      materialDiff: diff,
      lastMove: last ? { from: last.from, to: last.to } : null,
      clock: { ...this.clock },
      canUndo:
        verbose.length > 0 &&
        this.options.rules !== "tournament" &&
        !this.thinking &&
        !this.busy &&
        this.options.mode !== "attract" &&
        this.options.mode !== "demo" &&
        this.options.mode !== "online",
      demo: this.options.mode === "demo" ? { ...(this.options.demo ?? DEFAULT_DEMO) } : null,
      paused: this.paused,
      demoRound: this.demoRound,
      networkReady: this.networkReady,
      rules: this.options.rules ?? "casual",
      violations: { ...this.violations },
    };
  }

  private publish(): void {
    this.snapshot = this.buildSnapshot();
    this.emit("state", this.snapshot);
  }

  dispose(): void {
    this.stopClock();
    this.clearRematchTimer();
    this.releasePause();
    this.ai.dispose();
    this.clear();
  }
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

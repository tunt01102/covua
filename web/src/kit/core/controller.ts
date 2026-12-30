/**
 * Runs a game of xiangqi or Go: turns, the computer, clocks, take-backs,
 * showcase playback, LAN and tournament conduct.
 *
 * It answers the same calls as the chess GameController, so the shared
 * interface cannot tell them apart. The rules come from server/rules/, the
 * same file the LAN relay judges by.
 */
import { withWatchdog } from "../../core/combatMachine";
import { Emitter } from "../../core/emitter";
import { illegalPenalty } from "../../core/fairPlay";
import type { StartOptions, ViolationEvent } from "../../core/gameController";
import type {
  CapturedPiece,
  ClockState,
  Difficulty,
  EndReason,
  Faction,
  GameResult,
  GameSnapshot,
  LedgerMove,
  PieceKind,
  SquareId,
  ViolationCount,
} from "../../core/types";
import { otherSide, type BoardGame, type Engine, type MoveRecord, type Position, type RulesClass, type Scoring } from "./types";

/** What one game plugs in. */
export interface GameParts<G extends BoardGame> {
  rules: RulesClass<G>;
  createEngine(): Engine;
  /** Worth of a captured piece in the running tally. */
  value(kind: string): number;
  /** Position code of a starting setup (a Go board size). */
  startOf(setup: string | undefined): string | undefined;
  /** Can this side still win? False turns a loss on time into a draw. */
  canWin?(game: G, side: Faction): boolean;
  /** The game written down for the clipboard. */
  exportRecord(game: G, result: GameResult | null): string;
  /** The count, while it is being agreed (Go). */
  scoring?(game: G): Scoring | null;
}

export interface KitSnapshot extends GameSnapshot {
  phase: "play" | "scoring";
  /** Position code the game started from. */
  start: string;
  scoring: Scoring | null;
}

/** Everything the board needs to act out one move. */
export interface KitMoveEvent {
  record: MoveRecord;
  /** 0-based index among the moves of the ledger. */
  ply: number;
  isGameOver: boolean;
}

export type KitAnimator = (event: KitMoveEvent) => Promise<void>;

interface KitEvents {
  state: KitSnapshot;
  move: KitMoveEvent;
  check: Faction;
  gameover: GameResult;
  reset: StartOptions;
  illegal: { from: SquareId; to: SquareId };
  violation: ViolationEvent;
}

const DEMO = { white: "medium", black: "medium", speed: 1, autoRematch: true } as const;
const DEMO_REMATCH_DELAY_MS = 6500;
const CLOCK_TICK_MS = 100;
/** Only ever reached when an animation has truly stalled; the turn is then handed on without it. */
const ANIMATION_WATCHDOG_MS = 30_000;

/** Agreeing on the count is not a move: it is left out of the ledger. */
const isTalk = (record: MoveRecord): boolean => record.type === "mark" || record.type === "accept" || record.type === "resume";

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));
const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** How an action is stored. Going back to play must remember who asked, since the other side then moves. */
export function entryOf(record: MoveRecord): string {
  return record.type === "resume" ? `resume:${record.color}` : record.action;
}

/** Plays a stored action. */
export function playEntry(game: BoardGame, entry: string, by?: Faction): MoveRecord | null {
  const [action, side] = entry.split(":");
  if (side === "w" || side === "b") return game.play(action, side);
  return game.play(action, by);
}

export class KitController<G extends BoardGame = BoardGame> extends Emitter<KitEvents> {
  private game: G;
  private engine: Engine | null = null;
  private animator: KitAnimator | null = null;
  private clockTimer: ReturnType<typeof setInterval> | null = null;
  private rematchTimer: ReturnType<typeof setTimeout> | null = null;
  private lastTickAt = 0;
  /** Raised whenever the game on the board is replaced, so late answers are dropped. */
  private generation = 0;
  private paused = false;
  private demoRound = 1;
  private animationTimeouts = 0;
  private resumeWaiters: (() => void)[] = [];
  private networkReady = false;

  private status: GameSnapshot["status"] = "idle";
  private options: StartOptions;
  private clock: ClockState = { enabled: false, initialMs: 0, incrementMs: 0, whiteMs: 0, blackMs: 0 };
  private violations: ViolationCount = { illegal: 0, touch: 0 };
  private result: GameResult | null = null;
  private thinking = false;
  private busy = false;
  private snapshot: KitSnapshot;

  constructor(private readonly parts: GameParts<G>) {
    super();
    this.game = new parts.rules(parts.startOf(undefined));
    this.options = { mode: "ai", difficulty: "medium", playerColor: parts.rules.first, clockMinutes: null };
    this.snapshot = this.buildSnapshot();
  }

  // ------------------------------------------------------------- the board

  setAnimator(animator: KitAnimator | null): void {
    this.animator = animator;
  }

  getSnapshot(): KitSnapshot {
    return this.snapshot;
  }

  /** The rules object itself, for the board to read. Never play on it. */
  getGame(): G {
    return this.game;
  }

  getBoard(): { square: SquareId; kind: PieceKind; color: Faction }[] {
    return this.game.pieces() as { square: SquareId; kind: PieceKind; color: Faction }[];
  }

  legalTargets(from: SquareId): { to: SquareId; capture: boolean; castle: boolean; promotion: boolean }[] {
    return this.game.legal(from).map((action) => {
      const to = action.slice(from.length) || action;
      return { to, capture: this.game.get(to) !== null, castle: false, promotion: false };
    });
  }

  isPromotion(_from: SquareId, _to: SquareId): boolean {
    return false;
  }

  pieceAt(square: SquareId): { kind: PieceKind; color: Faction } | null {
    return this.game.get(square) as { kind: PieceKind; color: Faction } | null;
  }

  isHumanTurn(): boolean {
    if (this.status !== "playing" || this.busy || this.game.phase() === "scoring") return false;
    const { mode, playerColor } = this.options;
    if (mode === "attract" || mode === "demo") return false;
    if (mode === "hotseat") return true;
    if (mode === "online" && !this.networkReady) return false;
    return this.game.turn() === playerColor;
  }

  /** May the people at this board mark dead stones? The computer's own count is final. */
  canMark(): boolean {
    if (this.status !== "playing" || this.busy || this.game.phase() !== "scoring") return false;
    return this.options.mode === "hotseat" || (this.options.mode === "online" && this.networkReady);
  }

  // ------------------------------------------------------------ the network
  //
  // Online the relay decides everything; this copy exists so the board and the
  // ledger have something local to read.

  setNetworkReady(ready: boolean): void {
    if (this.networkReady === ready) return;
    this.networkReady = ready;
    this.publish();
  }

  isNetworkReady(): boolean {
    return this.networkReady;
  }

  /** Plays an action that has already been judged: the relay's, or a lesson's scripted reply. */
  async applyRemoteMove(from: SquareId, to: SquareId, _promotion?: PieceKind, color?: Faction): Promise<boolean> {
    if (this.status !== "playing") return false;
    // Two moves acted out at once would corrupt the board: wait for it to rest.
    const generation = this.generation;
    while (this.busy) {
      await wait(40);
      if (generation !== this.generation || this.status !== "playing") return false;
    }
    return this.play(this.actionOf(from, to), color);
  }

  /** Rebuilds the board from a bare position. True when something was wrong. */
  syncToFen(fen: string): boolean {
    if (this.game.fen() === fen) return false;
    const next = this.setUp(fen);
    if (!next) {
      console.warn("[game] the relay sent a position that cannot be set up");
      return false;
    }
    return this.replaceGame(next);
  }

  /** Rebuilds the game from the relay's full record. True when ours differed. */
  syncToRecord(start: string, actions: readonly string[], by: readonly Faction[]): boolean {
    const mine = this.game.moves;
    const same =
      this.game.start === start &&
      mine.length === actions.length &&
      mine.every((record, index) => record.action === actions[index] && record.color === by[index]);
    if (same) return false;
    const next = this.setUp(start);
    for (let index = 0; index < actions.length || !next; index += 1) {
      if (!next?.play(actions[index], by[index])) {
        console.warn("[game] the relay's record cannot be replayed");
        return false;
      }
    }
    return this.replaceGame(next);
  }

  private replaceGame(next: G): boolean {
    // Whatever was being acted out belonged to the old board.
    this.generation += 1;
    this.game = next;
    this.busy = false;
    this.publish();
    this.checkEnd();
    return true;
  }

  applyRemoteResult(result: GameResult): void {
    if (this.status !== "over") this.finish(result);
  }

  applyRemoteClock(clock: ClockState): void {
    if (this.options.mode !== "online") return;
    this.clock = { ...clock };
    this.publish();
  }

  // ------------------------------------------------------ starting, stopping

  start(options: StartOptions): void {
    this.generation += 1;
    this.engine?.cancel();
    this.clearRematchTimer();
    this.releasePause();
    this.paused = false;
    if (options.mode !== "demo" || this.options.mode !== "demo") this.demoRound = 1;
    this.options = options.mode === "demo" ? { ...options, demo: options.demo ?? { ...DEMO } } : options;
    this.game = this.fresh();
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
    const saved = options.resume;
    if (saved) {
      const whole = saved.sans.every((entry, index) => playEntry(this.game, entry, saved.by?.[index]) !== null);
      if (whole) {
        this.clock.whiteMs = Math.max(0, saved.whiteMs);
        this.clock.blackMs = Math.max(0, saved.blackMs);
        this.violations = { ...saved.violations };
      } else {
        console.warn("[game] the adjourned game could not be replayed - starting it afresh");
        this.game = this.fresh();
      }
    }
    this.animationTimeouts = 0;
    if (options.mode !== "online") this.networkReady = false;
    // The scene rebuilds itself on "reset": what it reads must already be the new game.
    this.snapshot = this.buildSnapshot();
    this.emit("reset", options);
    this.publish();
    if (this.checkEnd()) return;
    this.startClock();
    void this.maybeRunEngine();
  }

  /** A game from a position code, or null when the code is not a legal position. */
  private setUp(code: string | undefined): G | null {
    try {
      return new this.parts.rules(code);
    } catch {
      return null;
    }
  }

  private fresh(): G {
    const staged = this.options.fen ? this.setUp(this.options.fen) : null;
    if (this.options.fen && !staged) console.warn("[game] ignoring a staged position that is not legal");
    return staged ?? new this.parts.rules(this.parts.startOf(this.options.setup));
  }

  stop(): void {
    this.generation += 1;
    this.engine?.cancel();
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

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (paused) this.stopClock();
    else {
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

  getAnimationTimeouts(): number {
    return this.animationTimeouts;
  }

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
    if (this.rematchTimer === null) return;
    clearTimeout(this.rematchTimer);
    this.rematchTimer = null;
  }

  // ---------------------------------------------------------------- playing

  /** `from` alone when both are the same (a stone, a pass, an agreement), else the two squares joined. */
  private actionOf(from: string, to: string): string {
    return from === to || !to ? from : from + to;
  }

  async tryMove(from: SquareId, to: SquareId, _promotion?: PieceKind): Promise<boolean> {
    const action = this.actionOf(from, to);
    if (this.game.phase() === "scoring") {
      if (this.status !== "playing" || this.busy) return false;
      const { mode, playerColor } = this.options;
      if (mode !== "hotseat" && mode !== "ai") return false;
      if (action.startsWith("mark") && !this.canMark()) return false;
      // One click settles it at one screen; the computer always agrees with the count shown.
      return this.play(action, action === "resume" && mode === "ai" ? playerColor : undefined);
    }
    if (!this.isHumanTurn()) return false;
    return this.play(action);
  }

  private async play(action: string, side?: Faction): Promise<boolean> {
    const record = this.game.play(action, side);
    if (!record) {
      this.emit("illegal", { from: action, to: action });
      return false;
    }
    if (this.clock.enabled && this.clock.incrementMs && !isTalk(record)) {
      if (record.color === "w") this.clock.whiteMs += this.clock.incrementMs;
      else this.clock.blackMs += this.clock.incrementMs;
    }
    await this.commit(record);
    return true;
  }

  private async commit(record: MoveRecord): Promise<void> {
    const generation = this.generation;
    this.busy = true;
    const event: KitMoveEvent = {
      record,
      ply: this.game.moves.filter((move) => !isTalk(move)).length - 1,
      isGameOver: this.game.outcome() !== null,
    };
    this.publish();
    this.emit("move", event);
    if (record.check) this.emit("check", this.game.turn());

    if (this.animator) {
      const finished = await withWatchdog(this.animator(event), ANIMATION_WATCHDOG_MS, () => {
        this.animationTimeouts += 1;
        console.warn(`[game] ${record.action} was still being acted out after ${ANIMATION_WATCHDOG_MS} ms - moving on`);
      });
      if (!finished) this.emit("state", this.snapshot);
    }
    if (generation !== this.generation) return;
    this.busy = false;
    this.publish();
    if (this.checkEnd()) return;
    void this.maybeRunEngine();
  }

  private checkEnd(): boolean {
    const outcome = this.game.outcome();
    if (!outcome) return false;
    this.finish({ winner: outcome.winner, reason: outcome.reason as EndReason, ...(outcome.score ? { score: outcome.score } : {}) });
    return true;
  }

  private finish(result: GameResult): void {
    this.generation += 1;
    this.engine?.cancel();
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
    const { mode, playerColor } = this.options;
    const loser = mode === "ai" || mode === "online" ? playerColor : this.game.turn();
    this.finish({ winner: otherSide(loser), reason: "resignation" });
  }

  /** Takes back one move, or against the computer back to the player's own last turn. */
  undo(): boolean {
    if (!this.mayUndo()) return false;
    this.generation += 1;
    this.engine?.cancel();
    const wasOver = this.status === "over";
    this.status = "playing";
    this.result = null;
    const { mode, playerColor } = this.options;
    do this.game.undo();
    while (this.game.moves.length > 0 && (this.game.phase() === "scoring" || (mode === "ai" && this.game.turn() !== playerColor)));
    this.thinking = false;
    this.busy = false;
    this.publish();
    if (wasOver) this.startClock();
    void this.maybeRunEngine();
    return true;
  }

  private mayUndo(): boolean {
    const { mode, rules, playerColor } = this.options;
    if (rules === "tournament" || mode === "online" || mode === "attract" || mode === "demo") return false;
    if (this.status === "idle" || this.busy || this.thinking) return false;
    // Against the computer there must be a move of one's own to take back.
    return this.game.moves.some((move) => mode !== "ai" || move.color === playerColor);
  }

  // ----------------------------------------------------------- the computer

  /** The game as the engine is told it. After a return to play only what follows counts. */
  private position(): Position {
    const { moves, start } = this.game;
    let from = moves.length;
    while (from > 0 && !isTalk(moves[from - 1])) from -= 1;
    if (from === 0) return { start, actions: moves.map((move) => move.action) };
    const replay = new this.parts.rules(start);
    for (const move of moves.slice(0, from)) playEntry(replay, entryOf(move));
    return { start: replay.fen(), actions: moves.slice(from).map((move) => move.action) };
  }

  private async maybeRunEngine(): Promise<void> {
    if (this.status !== "playing" || this.paused || this.thinking || this.busy) return;
    const { mode, playerColor } = this.options;
    if (mode === "hotseat" || mode === "online") return;
    const scoring = this.game.phase() === "scoring";
    const turn = this.game.turn();
    if (mode === "ai" && (scoring || turn === playerColor)) return;

    const generation = this.generation;
    const live = (): boolean => generation === this.generation && this.status === "playing";
    this.thinking = true;
    this.publish();

    const demo = mode === "demo" ? (this.options.demo ?? { ...DEMO }) : null;
    const difficulty: Difficulty = mode === "attract" ? "medium" : demo ? (turn === "w" ? demo.white : demo.black) : this.options.difficulty;
    const started = performance.now();
    let action: string | null = "accept";
    if (!scoring) {
      this.engine ??= this.parts.createEngine();
      const strength = (mode === "ai" && this.options.level) || difficulty;
      const best = await this.engine.bestMove(this.position(), strength as Difficulty);
      if (!live()) return;
      action = best?.action ?? null;
      const legal = this.game.legal();
      if (!action || !legal.includes(action)) {
        console.warn("[game] the engine had no usable answer", action);
        action = legal.includes("pass") ? "pass" : (legal[0] ?? null);
      }
    }

    // A short floor on thinking time keeps instant replies from feeling
    // robotic; the showcase lingers so each move can be seen.
    const base = mode === "attract" ? 900 : demo ? 1150 : 420;
    const floor = demo ? clamp(base / demo.speed, 120, 6000) : base;
    const elapsed = performance.now() - started;
    if (elapsed < floor) await wait(floor - elapsed);
    if (!live()) return;
    if (this.paused) {
      this.thinking = false;
      this.publish();
      await this.waitWhilePaused();
      if (!live()) return;
    }
    this.thinking = false;
    if (!action) {
      this.checkEnd();
      this.publish();
      return;
    }
    await this.play(action);
  }

  // ----------------------------------------------------------------- clocks

  private startClock(): void {
    this.stopClock();
    if (!this.clock.enabled || this.paused || this.status !== "playing") return;
    this.lastTickAt = performance.now();
    this.clockTimer = setInterval(() => this.tickClock(), CLOCK_TICK_MS);
  }

  private stopClock(): void {
    if (this.clockTimer === null) return;
    clearInterval(this.clockTimer);
    this.clockTimer = null;
  }

  private tickClock(): void {
    if (this.status !== "playing" || this.paused) return;
    const now = performance.now();
    const delta = now - this.lastTickAt;
    this.lastTickAt = now;
    // Nobody's clock runs while a move is acted out or the count is being agreed.
    if (this.busy || this.game.phase() === "scoring") return;
    // Online the relay owns the time: this only keeps the display moving.
    const online = this.options.mode === "online";
    const key = this.game.turn() === "w" ? "whiteMs" : "blackMs";
    this.clock[key] = Math.max(0, this.clock[key] - delta);
    if (this.clock[key] === 0 && !online) {
      this.finish({ winner: this.winnerOnForfeit(this.game.turn()), reason: "timeout" });
      return;
    }
    this.publish();
  }

  private winnerOnForfeit(loser: Faction): Faction | null {
    const winner = otherSide(loser);
    if (this.options.rules !== "tournament" || !this.parts.canWin) return winner;
    return this.parts.canWin(this.game, winner) ? winner : null;
  }

  // ------------------------------------------------------ tournament conduct

  isTournament(): boolean {
    return this.options.rules === "tournament";
  }

  getViolations(): ViolationCount {
    return { ...this.violations };
  }

  reportTouchViolation(): void {
    if (!this.isTournament() || this.status !== "playing") return;
    this.violations = { ...this.violations, touch: this.violations.touch + 1 };
    this.publish();
    this.emit("violation", { kind: "touch", ply: this.game.moves.length, count: this.getViolations() });
  }

  /** First time the opponent gains two minutes; the second loses the game. */
  reportIllegalMove(): void {
    if (!this.isTournament() || this.status !== "playing") return;
    const count = this.violations.illegal + 1;
    this.violations = { ...this.violations, illegal: count };
    const penalty = illegalPenalty(count);
    const ply = this.game.moves.length;
    const player = this.options.playerColor;
    if (penalty.kind === "warning") {
      if (this.clock.enabled) this.clock[player === "w" ? "blackMs" : "whiteMs"] += penalty.opponentBonusMs;
      this.publish();
      this.emit("violation", { kind: "illegal", ply, penalty: "warning", count: this.getViolations() });
      return;
    }
    this.emit("violation", { kind: "illegal", ply, penalty: "loss", count: this.getViolations() });
    this.finish({ winner: this.winnerOnForfeit(player), reason: "illegal" });
  }

  // --------------------------------------------------------------- snapshot

  private buildSnapshot(): KitSnapshot {
    const game = this.game;
    const played = game.moves.filter((move) => !isTalk(move));
    const over = game.outcome();
    const captured: CapturedPiece[] = [];
    let materialDiff = 0;
    const moves: LedgerMove[] = played.map((move, ply) => {
      for (const piece of move.captured) {
        captured.push({ kind: piece.kind as PieceKind, color: piece.color });
        materialDiff += (piece.color === "b" ? 1 : -1) * this.parts.value(piece.kind);
      }
      return {
        ply,
        number: Math.floor(ply / 2) + 1,
        color: move.color,
        kind: move.kind as PieceKind,
        san: move.text.en,
        from: move.from ?? "",
        to: move.to ?? "",
        capture: move.captured.length > 0,
        castle: false,
        promotion: null,
        check: move.check,
        mate: over !== null && ply === played.length - 1 && (over.reason === "checkmate" || over.reason === "stalemate"),
        text: move.text,
        taken: move.captured.length,
      };
    });
    const last = played[played.length - 1];
    return {
      status: this.status,
      mode: this.options.mode,
      difficulty: this.options.difficulty,
      playerColor: this.options.playerColor,
      turn: game.turn(),
      fen: game.fen(),
      pgn: this.parts.exportRecord(game, this.result),
      inCheck: game.inCheck(),
      thinking: this.thinking,
      busy: this.busy,
      result: this.result,
      history: [],
      sanList: game.moves.map(entryOf),
      moves,
      captured,
      materialDiff,
      lastMove: last?.to ? { from: last.from, to: last.to } : null,
      clock: { ...this.clock },
      canUndo: this.mayUndo(),
      demo: this.options.mode === "demo" ? { ...(this.options.demo ?? DEMO) } : null,
      paused: this.paused,
      demoRound: this.demoRound,
      networkReady: this.networkReady,
      rules: this.options.rules ?? "casual",
      violations: { ...this.violations },
      setup: this.options.setup,
      phase: game.phase(),
      start: game.start,
      scoring: this.parts.scoring?.(game) ?? null,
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
    this.engine?.dispose();
    this.engine = null;
    this.clear();
  }
}

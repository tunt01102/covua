/**
 * The game's own xiangqi search: iterative deepening alpha-beta with a
 * transposition table, null moves and a capture search at the leaves. It plays
 * the three lower levels and stands in for Fairy-Stockfish if that engine
 * cannot start.
 */

import { Xiangqi, findKing, kingInDanger, pseudoMoves, squareName } from "../../../../server/rules/xiangqi.js";

export interface SearchLevel {
  /** Plies searched. 0 = a mostly random legal move. */
  depth: number;
  budgetMs: number;
  quiescence: boolean;
  /** Chance of a random legal move instead of the best one found. */
  blunder: number;
}

export interface SearchResult {
  action: string;
  /** Centipawns for the side to move. */
  score: number;
  depth: number;
  nodes: number;
}

export const MATE = 30000;
const INFINITY = 32000;

/** By piece code: - king advisor elephant horse chariot cannon soldier. */
const VALUE = [0, 0, 120, 120, 300, 600, 285, 70];

/** Piece-square bonus, seen from Red: PLACE[kind][index]. */
const PLACE: Int16Array[] = Array.from({ length: 8 }, () => new Int16Array(90));
for (let index = 0; index < 90; index += 1) {
  const file = index % 9;
  const rank = Math.floor(index / 9);
  const centre = 4 - Math.abs(file - 4);
  // General: best at home on the middle file.
  PLACE[1][index] = rank === 0 ? centre * 2 : -18 * rank;
  // Advisors want the heart of the palace, elephants the middle of their own side.
  PLACE[2][index] = rank === 1 ? 8 : 0;
  PLACE[3][index] = file === 4 ? 10 : file === 0 || file === 8 ? -10 : 0;
  // Horse: central and forward, worst in the corner and in front of its own general.
  PLACE[4][index] = centre * 6 + Math.min(rank, 7) * 7 - (rank === 0 ? 14 : 0) - (rank >= 9 ? 12 : 0) - (index === 13 ? 20 : 0);
  // Chariot: off the back rank, on open middle files, over the river.
  PLACE[5][index] = centre * 3 + (rank === 0 ? -12 : 0) + (rank >= 5 ? 14 : rank >= 3 ? 8 : 0) + (rank === 8 ? 8 : 0);
  // Cannon: behind its lines or bearing down the middle.
  PLACE[6][index] = centre * 3 + (file === 4 ? 14 : 0) + (rank === 9 ? 16 : rank === 2 ? 5 : 0);
  // Soldier: doubles its worth across the river, near the palace; useless on the last rank.
  const crossed = rank >= 5;
  PLACE[7][index] = crossed ? (rank === 9 ? 12 : 55 + centre * 12 + (rank - 5) * 9) : file % 4 === 0 ? 4 : 0;
}
const flip = (index: number): number => (9 - Math.floor(index / 9)) * 9 + (index % 9);

/** Everything a piece is worth where it stands: WORTH[code * 90 + index], positive for Red. */
const WORTH = new Int16Array(16 * 90);
for (let kind = 1; kind <= 7; kind += 1) {
  for (let index = 0; index < 90; index += 1) {
    WORTH[kind * 90 + index] = VALUE[kind] + PLACE[kind][index];
    WORTH[(kind | 8) * 90 + index] = -(VALUE[kind] + PLACE[kind][flip(index)]);
  }
}

// Zobrist keys: two 32-bit halves, one picks the table slot and one checks it.
const ZOBRIST_A = new Int32Array(16 * 90);
const ZOBRIST_B = new Int32Array(16 * 90);
{
  let seed = 0x2545f491;
  const next = (): number => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed | 0;
  };
  for (let i = 0; i < ZOBRIST_A.length; i += 1) {
    ZOBRIST_A[i] = next();
    ZOBRIST_B[i] = next();
  }
}
const SIDE_A = 0x5bd1e995 | 0;
const SIDE_B = 0x1b873593 | 0;

const TABLE_BITS = 19;
const TABLE = 1 << TABLE_BITS;
const EXACT = 1;
const LOWER = 2;
const UPPER = 3;

class TimeUp extends Error {}

export class Searcher {
  private lock = new Int32Array(TABLE);
  private best = new Int16Array(TABLE);
  private value = new Int16Array(TABLE);
  private info = new Uint8Array(TABLE);
  private history = new Int32Array(8100);
  private killers = new Int16Array(256);

  private cells = new Int8Array(90);
  private a = 0;
  private b = 0;
  /** Red's material and placement minus Black's. */
  private balance = 0;
  private path: number[] = [];
  private checks: boolean[] = [];
  private nodes = 0;
  private deadline = 0;
  private quiescence = true;

  /** The best move of a position, or null if there is none. */
  search(game: Xiangqi, level: SearchLevel, random: () => number = Math.random): SearchResult | null {
    const root = game.legalCodes() as number[];
    if (root.length === 0 || game.outcome()) return null;
    if (level.depth === 0 || (level.blunder > 0 && random() < level.blunder)) return this.careless(game, root, random);

    this.setUp(game);
    this.deadline = performance.now() + level.budgetMs;
    this.quiescence = level.quiescence;
    this.nodes = 0;
    this.history.fill(0);
    this.killers.fill(0);
    const black = game.turn() === "b" ? 1 : 0;
    // A touch of noise at the root keeps openings from being the same every game.
    const noise = new Map<number, number>(root.map((move) => [move, Math.floor(random() * 7)]));
    let order = root.slice().sort((x, y) => this.guess(y) - this.guess(x));
    let chosen = order[0];
    let score = 0;
    let reached = 0;
    try {
      for (let depth = 1; depth <= level.depth; depth += 1) {
        let alpha = -INFINITY;
        let top = order[0];
        for (const move of order) {
          const value = this.after(move, black, () => -this.negamax(depth - 1, -INFINITY, -alpha, black ? 0 : 1, 1, true)) + (depth > 1 ? noise.get(move)! : 0);
          if (value > alpha) {
            alpha = value;
            top = move;
          }
        }
        chosen = top;
        score = alpha;
        reached = depth;
        order = [top, ...order.filter((move) => move !== top)];
        if (Math.abs(score) > MATE - 200) break;
      }
    } catch (error) {
      if (!(error instanceof TimeUp)) throw error;
    }
    return { action: text(chosen), score, depth: reached, nodes: this.nodes };
  }

  /** The beginner: anything legal, but a piece left hanging or a mate is taken. */
  private careless(game: Xiangqi, root: number[], random: () => number): SearchResult {
    let pick = root[Math.floor(random() * root.length)];
    let best = 150;
    for (const move of root) {
      const to = move % 90;
      const taken = game.cells[to];
      const from = Math.floor(move / 90);
      const code = game.cells[from];
      const black = code & 8 ? 1 : 0;
      game.cells[to] = code;
      game.cells[from] = 0;
      const guarded = pseudoMoves(game.cells, black ? 0 : 1, [], true).some((reply: number) => reply % 90 === to);
      game.cells[from] = code;
      game.cells[to] = taken;
      const gain = (taken ? VALUE[taken & 7] : 0) - (guarded ? VALUE[code & 7] : 0);
      if (taken && gain >= best) {
        best = gain;
        pick = move;
      }
    }
    return { action: text(pick), score: 0, depth: 0, nodes: root.length };
  }

  private setUp(game: Xiangqi): void {
    // Repetitions count from the start of the game, so replay how it got here.
    const replay = new Xiangqi(game.start);
    this.path = [];
    this.checks = [];
    const push = (): void => {
      this.load(replay.cells, replay.turn() === "b");
      this.path.push(this.a);
      this.checks.push(replay.inCheck());
    };
    push();
    for (const move of game.moves) {
      if (move.captured.length > 0) {
        this.path = [];
        this.checks = [];
      }
      replay.play(move.action);
      push();
    }
    this.load(game.cells, game.turn() === "b");
  }

  private load(cells: Int8Array, black: boolean): void {
    this.cells.set(cells);
    this.a = black ? SIDE_A : 0;
    this.b = black ? SIDE_B : 0;
    this.balance = 0;
    for (let index = 0; index < 90; index += 1) {
      const code = cells[index];
      if (code === 0) continue;
      this.a ^= ZOBRIST_A[code * 90 + index];
      this.b ^= ZOBRIST_B[code * 90 + index];
      this.balance += WORTH[code * 90 + index];
    }
  }

  private guess(move: number): number {
    const taken = this.cells[move % 90];
    const mover = this.cells[Math.floor(move / 90)];
    return taken ? 100000 + VALUE[taken & 7] * 10 - VALUE[mover & 7] : this.history[move];
  }

  /** Plays a move, runs `then`, and takes it back - also when time runs out inside. */
  private after(move: number, black: 0 | 1, then: () => number): number {
    const { cells } = this;
    const from = (move / 90) | 0;
    const to = move % 90;
    const code = cells[from];
    const taken = cells[to];
    const { a, b, balance } = this;
    cells[to] = code;
    cells[from] = 0;
    this.a ^= SIDE_A ^ ZOBRIST_A[code * 90 + from] ^ ZOBRIST_A[code * 90 + to];
    this.b ^= SIDE_B ^ ZOBRIST_B[code * 90 + from] ^ ZOBRIST_B[code * 90 + to];
    this.balance += WORTH[code * 90 + to] - WORTH[code * 90 + from];
    if (taken) {
      this.a ^= ZOBRIST_A[taken * 90 + to];
      this.b ^= ZOBRIST_B[taken * 90 + to];
      this.balance -= WORTH[taken * 90 + to];
    }
    this.path.push(this.a);
    this.checks.push(kingInDanger(cells, black ? 0 : 1));
    try {
      return then();
    } finally {
      this.path.pop();
      this.checks.pop();
      cells[from] = code;
      cells[to] = taken;
      this.a = a;
      this.b = b;
      this.balance = balance;
    }
  }

  private evaluate(black: 0 | 1): number {
    const { cells } = this;
    let score = this.balance;
    // A bared general in front of chariots and cannons.
    let redGuards = 0;
    let blackGuards = 0;
    let redGuns = 0;
    let blackGuns = 0;
    for (let index = 0; index < 90; index += 1) {
      const code = cells[index];
      const kind = code & 7;
      if (kind === 2 || kind === 3) {
        if (code & 8) blackGuards += 1;
        else redGuards += 1;
      } else if (kind >= 4 && kind <= 6) {
        const weight = kind === 5 ? 3 : 2;
        if (code & 8) blackGuns += weight;
        else redGuns += weight;
      }
    }
    score -= (4 - redGuards) * blackGuns * 3;
    score += (4 - blackGuards) * redGuns * 3;
    return black ? -score : score;
  }

  /** null, or the score of a position that has come round again. */
  private repeated(ply: number): number | null {
    const last = this.path.length - 1;
    for (let i = last - 2; i >= 0; i -= 2) {
      if (this.path[i] !== this.a) continue;
      // Who was giving check all the way round? checks[n]: the side to move at n was in check.
      let mine = true;
      let theirs = true;
      for (let n = i + 1; n <= last; n += 1) {
        const mover = (last - n) % 2 === 0;
        if (mover) theirs &&= this.checks[n];
        else mine &&= this.checks[n];
      }
      if (mine === theirs) return 0;
      return mine ? -(MATE - ply - 100) : MATE - ply - 100;
    }
    return null;
  }

  private negamax(depth: number, alpha: number, beta: number, black: 0 | 1, ply: number, canPass: boolean): number {
    this.nodes += 1;
    if ((this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new TimeUp();
    const again = this.repeated(ply);
    if (again !== null) return again;
    const inCheck = this.checks[this.checks.length - 1];
    if (inCheck) depth += 1;
    if (depth <= 0) return this.quiescence ? this.quiet(alpha, beta, black, 0) : this.evaluate(black);
    if (ply > 60) return this.evaluate(black);

    const slot = this.a & (TABLE - 1);
    let hint = 0;
    if (this.lock[slot] === this.b) {
      hint = this.best[slot];
      const info = this.info[slot];
      if (info >> 2 >= depth) {
        const kind = info & 3;
        let value = this.value[slot];
        if (value > MATE - 200) value -= ply;
        else if (value < 200 - MATE) value += ply;
        if (kind === EXACT || (kind === LOWER && value >= beta) || (kind === UPPER && value <= alpha)) return value;
      }
    }

    // Null move: if standing still is already good enough, a real move is too.
    if (canPass && !inCheck && depth >= 3 && Math.abs(beta) < MATE - 200 && this.evaluate(black) >= beta && this.hasGuns(black)) {
      this.a ^= SIDE_A;
      this.b ^= SIDE_B;
      this.path.push(this.a);
      this.checks.push(false);
      let value: number;
      try {
        value = -this.negamax(depth - 3, -beta, -beta + 1, black ? 0 : 1, ply + 1, false);
      } finally {
        this.path.pop();
        this.checks.pop();
        this.a ^= SIDE_A;
        this.b ^= SIDE_B;
      }
      if (value >= beta) return beta;
    }

    const moves = pseudoMoves(this.cells, black, []) as number[];
    const killer = this.killers[ply];
    const rank = (move: number): number => (move === hint ? 1e9 : move === killer ? 50000 : this.guess(move));
    const ranks = moves.map(rank);
    let best = -INFINITY;
    let choice = 0;
    let kind = UPPER;
    let tried = 0;
    for (let i = 0; i < moves.length; i += 1) {
      let top = i;
      for (let j = i + 1; j < moves.length; j += 1) if (ranks[j] > ranks[top]) top = j;
      const move = moves[top];
      moves[top] = moves[i];
      moves[i] = move;
      const held = ranks[top];
      ranks[top] = ranks[i];
      ranks[i] = held;

      const quiet = this.cells[move % 90] === 0;
      const value = this.after(move, black, () => {
        if (kingInDanger(this.cells, black)) return -INFINITY;
        tried += 1;
        const foe = black ? 0 : 1;
        if (tried === 1) return -this.negamax(depth - 1, -beta, -alpha, foe, ply + 1, true);
        // Late quiet moves are looked at one ply less first.
        const less = quiet && depth >= 3 && tried > 6 && !inCheck && !this.checks[this.checks.length - 1] ? 1 : 0;
        let probe = -this.negamax(depth - 1 - less, -alpha - 1, -alpha, foe, ply + 1, true);
        if (probe > alpha && (less || probe < beta)) probe = -this.negamax(depth - 1, -beta, -alpha, foe, ply + 1, true);
        return probe;
      });
      if (value === -INFINITY) continue;
      if (value > best) {
        best = value;
        choice = move;
      }
      if (value > alpha) {
        alpha = value;
        kind = EXACT;
      }
      if (alpha >= beta) {
        kind = LOWER;
        if (quiet) {
          this.killers[ply] = move;
          this.history[move] += depth * depth;
        }
        break;
      }
    }
    // No move at all loses, in check or not.
    if (tried === 0) return ply - MATE;
    this.lock[slot] = this.b;
    this.best[slot] = choice;
    this.value[slot] = best > MATE - 200 ? best + ply : best < 200 - MATE ? best - ply : best;
    this.info[slot] = (Math.min(depth, 63) << 2) | kind;
    return best;
  }

  private hasGuns(black: 0 | 1): boolean {
    for (let index = 0; index < 90; index += 1) {
      const code = this.cells[index];
      if ((code & 7) >= 4 && (code & 7) <= 6 && (code & 8 ? 1 : 0) === black) return true;
    }
    return false;
  }

  /** Captures only, until the position is calm. */
  private quiet(alpha: number, beta: number, black: 0 | 1, depth: number): number {
    this.nodes += 1;
    if ((this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new TimeUp();
    const { cells } = this;
    if (findKing(cells, black) < 0) return -MATE;
    const stand = this.evaluate(black);
    if (stand >= beta || depth > 12) return stand;
    if (stand > alpha) alpha = stand;
    let best = stand;
    const moves = (pseudoMoves(cells, black, [], true) as number[]).sort((x, y) => this.guess(y) - this.guess(x));
    for (const move of moves) {
      const taken = cells[move % 90];
      if ((taken & 7) === 1) return MATE - 100;
      if (stand + VALUE[taken & 7] + 160 < alpha) continue;
      const value = this.after(move, black, () => (kingInDanger(cells, black) ? -INFINITY : -this.quiet(-beta, -alpha, black ? 0 : 1, depth + 1)));
      if (value === -INFINITY) continue;
      if (value > best) best = value;
      if (value > alpha) alpha = value;
      if (alpha >= beta) break;
    }
    return best;
  }
}

const text = (move: number): string => squareName(Math.floor(move / 90)) + squareName(move % 90);

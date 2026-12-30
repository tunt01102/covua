/**
 * The two ways the Go computer thinks:
 *
 *  - `playoutSearch`: Monte Carlo tree search that finishes games at random.
 *    Weak and quick; plays the two lowest levels and stands in for the network
 *    if that cannot be loaded.
 *  - `NetSearch`: a tree guided by the small KataGo network, for the levels above.
 */

import { BLACK, EMPTY, FastBoard, Go, WHITE, chainAt, neighbours, placeStone, pointIndex, pointName, suggestDead } from "../../../../server/rules/go.js";
import type { Suggestion } from "../../kit/core/types";
import { PASS, type NetPosition, type Seen } from "./features";

export interface PlayoutLevel {
  engine: "playout";
  playouts: number;
  budgetMs: number;
  /** Chance of a careless move instead of the best one found. */
  blunder: number;
}

export interface NetLevel {
  engine: "net";
  visits: number;
  budgetMs: number;
  /** 0 = always the strongest move; higher picks more freely among good ones. */
  temperature: number;
  fallback: PlayoutLevel;
}

export type GoLevel = PlayoutLevel | NetLevel;

/** What the network says about one position, for the side to move. */
export interface Judgement {
  /** Chance of each point, over legal and illegal alike. */
  policy: Float32Array;
  pass: number;
  /** Winning chance, 0..1. */
  win: number;
  /** Points ahead. */
  lead: number;
  /** Who will hold each point: 1 the mover, -1 the other side. */
  ownership: Float32Array;
}

export type Judge = (positions: NetPosition[]) => Promise<Judgement[]>;

const codeOf = (side: "w" | "b"): number => (side === "b" ? BLACK : WHITE);

/** Points nobody would sensibly play: one's own one-point eyes. */
function ownEye(cells: Int8Array, size: number, point: number, color: number): boolean {
  for (const near of neighbours(size)[point]) if (cells[near] !== color) return false;
  const column = point % size;
  const row = Math.floor(point / size);
  let bad = 0;
  let corners = 0;
  for (const [dc, dr] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const c = column + dc;
    const r = row + dr;
    if (c < 0 || c >= size || r < 0 || r >= size) continue;
    corners += 1;
    if (cells[r * size + c] === 3 - color) bad += 1;
  }
  return corners === 4 ? bad < 2 : bad < 1;
}

/**
 * Is there nothing left to play for? True when the area as it stands, dead
 * stones lifted, has no neutral point and the mover wins it.
 */
function settledWin(game: Go, color: number): boolean {
  const dead = suggestDead(game.cells, game.size, 80);
  const board = new Go(game.fen());
  board.dead = dead;
  const { b, w, owner } = board.score();
  if (owner.some((side: number) => side === EMPTY)) return false;
  return color === BLACK ? b > w : w > b;
}

/** Should the mover pass? Only once the other side has, or when the board is finished. */
function mayStop(game: Go, color: number): boolean {
  const last = game.moves[game.moves.length - 1];
  return last?.type === "pass" && settledWin(game, color);
}

// ------------------------------------------------------------ random playouts

interface Leaf {
  move: number;
  visits: number;
  wins: number;
  children: Leaf[] | null;
}

/** A stone on the first or second line with nobody near it: a beginner soon learns it is worth nothing. */
export function idleEdge(cells: ArrayLike<number>, size: number, point: number): boolean {
  const column = point % size;
  const row = Math.floor(point / size);
  const line = Math.min(column, row, size - 1 - column, size - 1 - row);
  if (line > 1) return false;
  for (let r = Math.max(0, row - 2); r <= Math.min(size - 1, row + 2); r += 1)
    for (let c = Math.max(0, column - 2); c <= Math.min(size - 1, column + 2); c += 1) if (cells[r * size + c] !== EMPTY) return false;
  return true;
}

export function playoutSearch(game: Go, level: PlayoutLevel, random: () => number = Math.random): Suggestion | null {
  const { size, komi } = game;
  const color = codeOf(game.turn());
  const root: Leaf = { move: PASS, visits: 0, wins: 0, children: [] };
  for (let point = 0; point < size * size; point += 1) {
    if (game.cells[point] === EMPTY && !ownEye(game.cells, size, point, color) && game.probe(point).ok) root.children!.push({ move: point, visits: 0, wins: 0, children: null });
  }
  const pass: Suggestion = { action: "pass", chance: 0.5, lead: 0, depth: 0 };
  if (root.children!.length === 0) return pass;
  const useful = root.children!.filter((child) => !idleEdge(game.cells, size, child.move));
  if (useful.length > 0) root.children = useful;

  const deadline = performance.now() + level.budgetMs;
  const start = new FastBoard(size).load(game.cells);
  const board = new FastBoard(size);
  const held = new Float64Array(size * size);
  let margin = 0;
  let done = 0;
  while (done < level.playouts && performance.now() < deadline) {
    board.copy(start);
    let side = color;
    let node = root;
    const path = [root];
    while (node.children && node.children.length > 0) {
      let pick = node.children[0];
      let top = -1;
      for (const child of node.children) {
        const value = child.visits === 0 ? 10 + random() : child.wins / child.visits + 0.7 * Math.sqrt(Math.log(node.visits + 1) / child.visits);
        if (value > top) {
          top = value;
          pick = child;
        }
      }
      if (!board.legal(pick.move, side)) {
        // Only legal on other paths (a ko): forget it here.
        node.children = node.children.filter((child) => child !== pick);
        continue;
      }
      board.play(pick.move, side);
      side = 3 - side;
      node = pick;
      path.push(node);
    }
    if (node.children === null && node.visits >= 6) {
      node.children = [];
      for (let point = 0; point < size * size; point += 1) if (board.legal(point, side) && !board.eye(point, side)) node.children.push({ move: point, visits: 0, wins: 0, children: null });
    }
    board.playout(side, random);
    let black = 0;
    for (let point = 0; point < size * size; point += 1) {
      const owner = board.owner(point);
      if (owner === BLACK) {
        black += 1;
        held[point] += 1;
      } else if (owner === WHITE) {
        black -= 1;
        held[point] -= 1;
      }
    }
    const blackWins = black - komi > 0;
    margin += color === BLACK ? black - komi : komi - black;
    // Each node counts the wins of whoever moved INTO it.
    let mover = 3 - color;
    for (const step of path) {
      step.visits += 1;
      if (blackWins === (mover === BLACK)) step.wins += 1;
      mover = 3 - mover;
    }
    done += 1;
  }

  const ranked = root.children!.slice().sort((x, y) => y.visits - x.visits);
  let choice = ranked[0];
  const chance = choice.visits ? choice.wins / choice.visits : 0.5;
  const lead = done ? margin / done : 0;
  // Every point is decided and nothing is in doubt: time to stop.
  const decided = done > 20 && Array.from(held).every((value) => Math.abs(value) > done * 0.9);
  // The other side has passed and the game is lost: agree rather than play on to no purpose.
  const lost = game.moves[game.moves.length - 1]?.type === "pass" && done > 20 && chance < 0.04;
  if (mayStop(game, color) || lost || (decided && settledWin(game, color))) return { ...pass, chance, lead, depth: done };
  if (level.blunder > 0 && random() < level.blunder) {
    // Careless, not suicidal: somewhere near the stones already there.
    const near = root.children!.filter((child) => neighbours(size)[child.move].some((point) => game.cells[point] !== EMPTY));
    const pool = near.length ? near : ranked.slice(0, 20);
    choice = pool[Math.floor(random() * pool.length)];
  }
  return { action: pointName(choice.move, size), chance, lead, depth: done };
}

// ---------------------------------------------------------------- network tree

interface Node {
  color: number;
  cells: Int8Array;
  seen: Seen;
  parent: Node | null;
  /** The move that led here. */
  move: number;
  passes: number;
  ko: number;
  prior: number;
  visits: number;
  /** Sum of the mover-into-this-node's winning chance over its visits. */
  value: number;
  children: Node[] | null;
  judged: Judgement | null;
}

const EXPLORE = 1.35;

export class NetSearch {
  constructor(private judge: Judge) {}

  private epoch = 0;

  cancel(): void {
    this.epoch += 1;
  }

  async search(game: Go, level: Pick<NetLevel, "visits" | "budgetMs" | "temperature">, random: () => number = Math.random): Promise<Suggestion | null> {
    const epoch = ++this.epoch;
    const { size, komi } = game;
    const count = size * size;
    const color = codeOf(game.turn());

    // The last few boards and moves of the real game, oldest first.
    const boards: Int8Array[] = [];
    const moves: number[] = [];
    const replay = new Go(game.start);
    const keep = Math.max(0, game.moves.length - 6);
    game.moves.forEach((record, index) => {
      if (index >= keep) boards.push(Int8Array.from(replay.cells));
      replay.play(record.action, record.type === "accept" || record.type === "resume" ? record.color : undefined);
      if (index >= keep && (record.type === "place" || record.type === "pass")) moves.push(record.type === "pass" ? PASS : pointIndex(record.action, size));
    });
    let above: Node | null = null;
    for (const cells of boards) above = { color: 0, cells, seen: { cells }, parent: above, move: PASS, passes: 0, ko: -1, prior: 1, visits: 0, value: 0, children: null, judged: null };
    const cells = Int8Array.from(game.cells);
    const root: Node = { color, cells, seen: { cells }, parent: above, move: moves[moves.length - 1] ?? PASS, passes: moves[moves.length - 1] === PASS && moves.length ? 1 : 0, ko: -1, prior: 1, visits: 0, value: 0, children: null, judged: null };

    const describe = (node: Node): NetPosition => {
      const line: Seen[] = [];
      for (let at: Node | null = node; at && line.length < 3; at = at.parent) line.unshift(at.seen);
      const trail: number[] = [];
      let at: Node | null = node;
      while (at && at !== root && trail.length < 5) {
        trail.unshift(at.move);
        at = at.parent;
      }
      const recent = [...moves, ...trail].slice(-5);
      const banned: number[] = [];
      if (node === root) {
        for (let point = 0; point < count; point += 1) {
          if (node.cells[point] !== EMPTY) continue;
          const probe = game.probe(point);
          if (probe.ok === false && probe.why === "ko") banned.push(point);
        }
      } else if (node.ko >= 0) banned.push(node.ko);
      return { size, color: node.color, komi, boards: line, moves: recent, banned };
    };

    const expand = (node: Node, judged: Judgement): void => {
      node.judged = judged;
      const options: { move: number; prior: number }[] = [];
      let total = 0;
      for (let point = 0; point < count; point += 1) {
        if (node.cells[point] !== EMPTY || point === node.ko) continue;
        if (node === root ? !game.probe(point).ok : !breathes(node.cells, size, point, node.color)) continue;
        if (ownEye(node.cells, size, point, node.color) && node !== root) continue;
        options.push({ move: point, prior: judged.policy[point] });
        total += judged.policy[point];
      }
      options.push({ move: PASS, prior: judged.pass });
      total += judged.pass;
      node.children = options.map(({ move, prior }) => ({ color: 3 - node.color, cells: node.cells, seen: node.seen, parent: node, move, passes: 0, ko: -1, prior: prior / (total || 1), visits: 0, value: 0, children: null, judged: null }));
    };

    /** Puts the board of a child together the first time it is visited. */
    const arrive = (node: Node): void => {
      const from = node.parent!;
      if (node.move === PASS) {
        node.passes = from.passes + 1;
        return;
      }
      const next = Int8Array.from(from.cells);
      const taken = placeStone(next, size, node.move, from.color)!;
      node.cells = next;
      node.seen = { cells: next };
      if (taken.length === 1) {
        const chain = chainAt(next, size, node.move);
        if (chain.stones.length === 1 && chain.liberties.length === 1) node.ko = taken[0];
      }
    };

    const [first] = await this.judge([describe(root)]);
    if (epoch !== this.epoch) return null;
    expand(root, first);
    root.visits = 1;
    const deadline = performance.now() + level.budgetMs;
    while (root.visits < level.visits && performance.now() < deadline) {
      let node = root;
      while (node.children) {
        const scale = EXPLORE * Math.sqrt(node.visits);
        const parentChance = node === root ? first.win : 1 - node.value / node.visits;
        let tried = 0;
        for (const child of node.children) if (child.visits > 0) tried += child.prior;
        const unseen = Math.max(0, parentChance - 0.2 * Math.sqrt(tried));
        let pick = node.children[0];
        let top = -Infinity;
        for (const child of node.children) {
          const value = (child.visits ? child.value / child.visits : unseen) + (scale * child.prior) / (1 + child.visits);
          if (value > top) {
            top = value;
            pick = child;
          }
        }
        node = pick;
        if (node.visits === 0) break;
        if (node.passes >= 2) break;
      }
      if (node.visits === 0) arrive(node);
      let chance: number;
      if (node.passes >= 2) {
        // Both sides passed: what counts is who holds the board, as the network saw it.
        const held = node.parent!.judged ?? first;
        const lead = held.lead;
        // `lead` is for the side that just passed, i.e. the mover into this node.
        chance = lead > 0 ? 1 : 0;
      } else {
        const [judged] = await this.judge([describe(node)]);
        if (epoch !== this.epoch) return null;
        expand(node, judged);
        // A little weight on the margin keeps it from playing nonsense once the game is decided.
        chance = 1 - (0.9 * judged.win + 0.1 * (0.5 + 0.5 * Math.tanh(judged.lead / 12)));
      }
      for (let at: Node | null = node; at; at = at === root ? null : at.parent) {
        at.visits += 1;
        at.value += chance;
        chance = 1 - chance;
      }
    }

    const options = root.children!;
    const weight = (child: Node): number => (root.visits > 1 ? child.visits + child.prior : child.prior);
    let choice = options.reduce((best, child) => (weight(child) > weight(best) ? child : best));
    if (level.temperature > 0) {
      // Freely among the moves that are not much worse than the best one.
      const floor = weight(choice) * 0.12;
      const pool = options.filter((child) => weight(child) >= floor && child.move !== PASS);
      const shares = pool.map((child) => Math.pow(weight(child), 1 / level.temperature));
      let roll = random() * shares.reduce((sum, share) => sum + share, 0);
      if (choice.move !== PASS) {
        for (let i = 0; i < pool.length; i += 1) {
          roll -= shares[i];
          if (roll <= 0) {
            choice = pool[i];
            break;
          }
        }
      }
    }
    if (mayStop(game, color)) choice = options.find((child) => child.move === PASS) ?? choice;
    const best = options.reduce((top, child) => (child.visits > top.visits ? child : top));
    return {
      action: choice.move === PASS ? "pass" : pointName(choice.move, size),
      chance: best.visits > 0 ? best.value / best.visits : first.win,
      lead: first.lead,
      depth: root.visits,
    };
  }
}

/** Would a stone here have a liberty (or make one by capturing)? */
function breathes(cells: Int8Array, size: number, point: number, color: number): boolean {
  for (const near of neighbours(size)[point]) if (cells[near] === EMPTY) return true;
  const next = Int8Array.from(cells);
  return placeStone(next, size, point, color) !== null;
}

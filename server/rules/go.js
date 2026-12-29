// The rules of Go (co vay), in plain JavaScript so the relay server and the
// game run the very same file. Sides: "b" is Black (moves first), "w" White.
//
// Chinese rules: area scoring, komi 7.5, no suicide, and no move may bring back
// any earlier position of the whole board (positional superko, which includes
// the ordinary ko). Two passes in a row open the scoring phase, where stones
// can be marked dead before both sides accept the count.
//
// The board is size * size cells, index = row * size + column, row 0 at the
// bottom. Points are written the usual way: letters skip I, rows count from 1.

export const SIZES = [9, 13, 19];
export const KOMI = 7.5;
const LETTERS = "ABCDEFGHJKLMNOPQRST";

export const EMPTY = 0;
export const BLACK = 1;
export const WHITE = 2;

export const other = (side) => (side === "w" ? "b" : "w");
const codeOf = (side) => (side === "b" ? BLACK : WHITE);
const sideOf = (code) => (code === BLACK ? "b" : "w");

export function pointName(index, size) {
  return LETTERS[index % size] + (Math.floor(index / size) + 1);
}

export function pointIndex(name, size) {
  const match = /^([A-HJ-T])([1-9]|1[0-9])$/.exec(name);
  if (!match) return -1;
  const column = LETTERS.indexOf(match[1]);
  const row = Number(match[2]) - 1;
  return column < size && row < size ? row * size + column : -1;
}

// ------------------------------------------------------------- board helpers

const NEIGHBOURS = new Map();
/** For each point, the points beside it. */
export function neighbours(size) {
  let table = NEIGHBOURS.get(size);
  if (!table) {
    table = [];
    for (let i = 0; i < size * size; i += 1) {
      const column = i % size;
      const list = [];
      if (column > 0) list.push(i - 1);
      if (column < size - 1) list.push(i + 1);
      if (i >= size) list.push(i - size);
      if (i < size * (size - 1)) list.push(i + size);
      table.push(list);
    }
    NEIGHBOURS.set(size, table);
  }
  return table;
}

const DIAGONALS = new Map();
function diagonals(size) {
  let table = DIAGONALS.get(size);
  if (!table) {
    table = [];
    for (let i = 0; i < size * size; i += 1) {
      const column = i % size;
      const row = Math.floor(i / size);
      table.push(
        [[1, 1], [-1, 1], [1, -1], [-1, -1]]
          .filter(([dc, dr]) => column + dc >= 0 && column + dc < size && row + dr >= 0 && row + dr < size)
          .map(([dc, dr]) => i + dc + dr * size),
      );
    }
    DIAGONALS.set(size, table);
  }
  return table;
}

/** The chain a stone belongs to and the empty points around it. */
export function chainAt(cells, size, index) {
  const around = neighbours(size);
  const color = cells[index];
  const stones = [index];
  const seen = new Uint8Array(cells.length);
  seen[index] = 1;
  const liberties = [];
  for (let at = 0; at < stones.length; at += 1) {
    for (const next of around[stones[at]]) {
      if (seen[next]) continue;
      if (cells[next] === EMPTY) {
        seen[next] = 1;
        liberties.push(next);
      } else if (cells[next] === color) {
        seen[next] = 1;
        stones.push(next);
      }
    }
  }
  return { stones, liberties };
}

/**
 * Puts a stone on the board, in place, and lifts whatever it captures. Returns
 * the captured points, or null (board untouched) for a taken point or suicide.
 */
export function placeStone(cells, size, index, color) {
  if (cells[index] !== EMPTY) return null;
  const around = neighbours(size);
  const foe = 3 - color;
  cells[index] = color;
  const captured = [];
  for (const next of around[index]) {
    if (cells[next] !== foe) continue;
    const chain = chainAt(cells, size, next);
    if (chain.liberties.length > 0) continue;
    for (const stone of chain.stones) {
      cells[stone] = EMPTY;
      captured.push(stone);
    }
  }
  if (captured.length === 0 && chainAt(cells, size, index).liberties.length === 0) {
    cells[index] = EMPTY;
    return null;
  }
  return captured;
}

/** Who owns each point once the dead stones are lifted: BLACK, WHITE or EMPTY (shared). */
export function areaOf(cells, size, dead = new Set()) {
  const board = Int8Array.from(cells, (code, index) => (dead.has(index) ? EMPTY : code));
  const owner = Int8Array.from(board);
  const around = neighbours(size);
  const seen = new Uint8Array(board.length);
  for (let i = 0; i < board.length; i += 1) {
    if (board[i] !== EMPTY || seen[i]) continue;
    const region = [i];
    seen[i] = 1;
    let touches = 0;
    for (let at = 0; at < region.length; at += 1) {
      for (const next of around[region[at]]) {
        if (board[next] !== EMPTY) touches |= board[next];
        else if (!seen[next]) {
          seen[next] = 1;
          region.push(next);
        }
      }
    }
    if (touches === BLACK || touches === WHITE) for (const point of region) owner[point] = touches;
  }
  return owner;
}

// --------------------------------------------------------------- dead stones

/**
 * A board for playing very many random games quickly. Chains are linked lists
 * with a count of (stone, empty neighbour) pairs, so a capture is noticed
 * without walking the chain. Ordinary ko only; superko is left to the rules.
 */
export class FastBoard {
  constructor(size) {
    const count = size * size;
    this.size = size;
    this.count = count;
    this.cells = new Int8Array(count);
    this.head = new Int16Array(count);
    this.next = new Int16Array(count);
    this.tail = new Int16Array(count);
    this.open = new Int16Array(count);
    this.empties = new Int16Array(count);
    this.slot = new Int16Array(count);
    this.free = 0;
    this.ko = -1;
    this.around = neighbours(size);
    this.corners = diagonals(size);
  }

  copy(other) {
    this.cells.set(other.cells);
    this.head.set(other.head);
    this.next.set(other.next);
    this.tail.set(other.tail);
    this.open.set(other.open);
    this.empties.set(other.empties);
    this.slot.set(other.slot);
    this.free = other.free;
    this.ko = other.ko;
    return this;
  }

  load(cells) {
    this.cells.fill(EMPTY);
    this.free = 0;
    this.ko = -1;
    for (let i = 0; i < this.count; i += 1) {
      this.slot[i] = this.free;
      this.empties[this.free] = i;
      this.free += 1;
    }
    for (let i = 0; i < this.count; i += 1) if (cells[i] !== EMPTY) this.put(i, cells[i]);
    return this;
  }

  put(point, color) {
    const { cells, head, next, tail, open, around } = this;
    // Take the point off the list of empties.
    this.free -= 1;
    const moved = this.empties[this.free];
    this.empties[this.slot[point]] = moved;
    this.slot[moved] = this.slot[point];
    cells[point] = color;
    head[point] = point;
    tail[point] = point;
    next[point] = -1;
    let free = 0;
    for (const near of around[point]) {
      if (cells[near] === EMPTY) free += 1;
      else open[head[near]] -= 1;
    }
    open[point] = free;
    for (const near of around[point]) {
      if (cells[near] !== color) continue;
      const a = head[point];
      const b = head[near];
      if (a === b) continue;
      open[b] += open[a];
      next[tail[b]] = a;
      tail[b] = tail[a];
      for (let stone = a; stone !== -1; stone = next[stone]) head[stone] = b;
    }
  }

  /** Lifts a chain; returns how many stones it had. */
  lift(chain) {
    const { cells, head, next, open, around } = this;
    let lifted = 0;
    for (let stone = chain; stone !== -1; stone = next[stone]) {
      cells[stone] = EMPTY;
      this.slot[stone] = this.free;
      this.empties[this.free] = stone;
      this.free += 1;
      lifted += 1;
    }
    for (let stone = chain; stone !== -1; ) {
      const after = next[stone];
      for (const near of around[stone]) if (cells[near] !== EMPTY) open[head[near]] += 1;
      stone = after;
    }
    return lifted;
  }

  /** Is this move allowed (ordinary ko, no suicide)? */
  legal(point, color) {
    if (this.cells[point] !== EMPTY || point === this.ko) return false;
    const near = this.around[point];
    for (const cell of near) if (this.cells[cell] === EMPTY) return true;
    for (const cell of near) {
      const chain = this.head[cell];
      let touching = 0;
      for (const again of near) if (this.head[again] === chain) touching += 1;
      const last = this.open[chain] === touching;
      // It lives by joining a chain with room to spare, or by taking one that has none.
      if (this.cells[cell] === color ? !last : last) return true;
    }
    return false;
  }

  /** Plays a move already known to be legal; returns the number of stones taken. */
  play(point, color) {
    let walled = true;
    for (const near of this.around[point]) if (this.cells[near] !== 3 - color) walled = false;
    this.put(point, color);
    this.ko = -1;
    let taken = 0;
    let last = -1;
    for (const near of this.around[point]) {
      if (this.cells[near] !== 3 - color || this.open[this.head[near]] !== 0) continue;
      last = near;
      taken += this.lift(this.head[near]);
    }
    if (taken === 1 && walled) this.ko = last;
    return taken;
  }

  /** A real one-point eye of this colour: never worth filling. */
  eye(point, color) {
    for (const near of this.around[point]) if (this.cells[near] !== color) return false;
    const corners = this.corners[point];
    let bad = 0;
    for (const corner of corners) if (this.cells[corner] === 3 - color) bad += 1;
    return corners.length === 4 ? bad < 2 : bad < 1;
  }

  /** A random sensible move, or -1 to pass. */
  random(color, random) {
    const start = Math.floor(random() * this.free);
    for (let n = 0; n < this.free; n += 1) {
      const point = this.empties[(start + n) % this.free];
      if (!this.eye(point, color) && this.legal(point, color)) return point;
    }
    return -1;
  }

  /** Plays random moves until both sides pass. */
  playout(color, random) {
    let passes = 0;
    for (let turn = 0; turn < this.count * 3 && passes < 2; turn += 1) {
      const point = this.random(color, random);
      if (point < 0) {
        passes += 1;
        this.ko = -1;
      } else {
        passes = 0;
        this.play(point, color);
      }
      color = 3 - color;
    }
  }

  /** Who holds a point at the end of a playout (every empty point left is an eye). */
  owner(point) {
    if (this.cells[point] !== EMPTY) return this.cells[point];
    let seen = 0;
    for (const near of this.around[point]) seen |= this.cells[near];
    return seen === 3 ? EMPTY : seen;
  }
}

/**
 * Which stones look dead, judged by playing the position out at random many
 * times: a chain is dead when its points mostly end up the other side's. The
 * random numbers are seeded, so every machine reaches the same suggestion.
 */
export function suggestDead(cells, size, rounds = 200) {
  let seed = 20261229;
  const random = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x80000000;
  };
  const count = new Int32Array(cells.length);
  const start = new FastBoard(size).load(cells);
  const board = new FastBoard(size);
  for (let round = 0; round < rounds; round += 1) {
    board.copy(start).playout(round % 2 ? BLACK : WHITE, random);
    for (let i = 0; i < cells.length; i += 1) {
      const owner = board.owner(i);
      count[i] += owner === BLACK ? 1 : owner === WHITE ? -1 : 0;
    }
  }
  const dead = new Set();
  const seen = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i += 1) {
    if (cells[i] === EMPTY || seen[i]) continue;
    const { stones } = chainAt(cells, size, i);
    let sum = 0;
    for (const stone of stones) {
      seen[stone] = 1;
      sum += count[stone];
    }
    const held = (cells[i] === BLACK ? sum : -sum) / (stones.length * rounds);
    if (held < -0.3) for (const stone of stones) dead.add(stone);
  }
  return dead;
}

// --------------------------------------------------------------------- game

/** An empty board: "9 9/9/9/9/9/9/9/9/9 b 7.5". */
export function emptyBoard(size, komi = KOMI) {
  return `${size} ${Array(size).fill(size).join("/")} b ${komi}`;
}

const POINT = "[A-HJ-T](?:1[0-9]|[1-9])";
const ACTION = new RegExp(`^(?:${POINT}|pass|accept|resume|mark(?: ${POINT}){0,361})$`);

export class Go {
  static id = "go";
  /** The side that opens the game. */
  static first = "b";
  static isAction(value) {
    return typeof value === "string" && value.length < 1600 && ACTION.test(value);
  }

  constructor(code = emptyBoard(9)) {
    if (!this.load(code)) throw new Error("not a Go position");
  }

  /** Sets up a position. False, with nothing changed, when it is not a legal one. */
  load(code) {
    if (typeof code !== "string") return false;
    const [sizeText, rows = "", side = "b", komiText = String(KOMI)] = code.trim().split(/\s+/);
    const size = Number(sizeText);
    const komi = Number(komiText);
    const lines = rows.split("/");
    if (!SIZES.includes(size) || lines.length !== size || (side !== "w" && side !== "b") || !Number.isFinite(komi)) return false;
    const cells = new Int8Array(size * size);
    for (let line = 0; line < size; line += 1) {
      let column = 0;
      for (const token of lines[line].match(/\d+|./g) ?? []) {
        if (/^\d+$/.test(token)) {
          column += Number(token);
          continue;
        }
        if ((token !== "X" && token !== "O") || column >= size) return false;
        cells[(size - 1 - line) * size + column] = token === "X" ? BLACK : WHITE;
        column += 1;
      }
      if (column !== size) return false;
    }
    // Nothing on the board may be standing without a liberty.
    for (let i = 0; i < cells.length; i += 1) if (cells[i] !== EMPTY && chainAt(cells, size, i).liberties.length === 0) return false;
    this.size = size;
    this.komi = komi;
    this.cells = cells;
    this.side = side;
    this.passes = 0;
    this.stage = "play";
    this.dead = new Set();
    this.accepted = { w: false, b: false };
    this.prisoners = { w: 0, b: 0 };
    this.start = this.fen();
    this.moves = [];
    this.stack = [];
    this.seen = new Map([[this.key(), 1]]);
    this.cache = null;
    return true;
  }

  key(cells = this.cells) {
    return String.fromCharCode(...cells);
  }

  turn() {
    return this.side;
  }

  phase() {
    return this.stage;
  }

  fen() {
    const lines = [];
    for (let row = this.size - 1; row >= 0; row -= 1) {
      let line = "";
      let gap = 0;
      for (let column = 0; column < this.size; column += 1) {
        const code = this.cells[row * this.size + column];
        if (code === EMPTY) {
          gap += 1;
          continue;
        }
        if (gap) line += gap;
        gap = 0;
        line += code === BLACK ? "X" : "O";
      }
      lines.push(line + (gap || ""));
    }
    return `${this.size} ${lines.join("/")} ${this.side} ${this.komi}`;
  }

  get(square) {
    const code = this.cells[pointIndex(square, this.size)] ?? EMPTY;
    return code ? { kind: "s", color: sideOf(code) } : null;
  }

  pieces() {
    const list = [];
    this.cells.forEach((code, index) => {
      if (code) list.push({ square: pointName(index, this.size), kind: "s", color: sideOf(code) });
    });
    return list;
  }

  /** Go has no check; kept so both games answer the same questions. */
  inCheck() {
    return false;
  }

  /** What playing here would capture (indexes), or why it is not allowed. */
  probe(index, color = codeOf(this.side)) {
    if (!(index >= 0 && index < this.cells.length) || this.cells[index] !== EMPTY) return { ok: false, why: "taken" };
    const cells = Int8Array.from(this.cells);
    const captured = placeStone(cells, this.size, index, color);
    if (!captured) return { ok: false, why: "suicide" };
    // Only a capture can bring an old position back.
    if (captured.length > 0 && this.seen.has(this.key(cells))) return { ok: false, why: "ko" };
    return { ok: true, captured, cells };
  }

  /** Legal actions as text; "pass" is one of them while the game is being played. */
  legal(from) {
    if (from) return this.legal().filter((action) => action === from);
    if (this.stage !== "play" || this.outcome()) return [];
    if (!this.cache) {
      this.cache = [];
      for (let i = 0; i < this.cells.length; i += 1) if (this.probe(i).ok) this.cache.push(pointName(i, this.size));
      this.cache.push("pass");
    }
    return this.cache.slice();
  }

  /** Carries out an action. Null when it is not allowed now, for that side. */
  play(action, side) {
    if (!Go.isAction(action) || this.outcome()) return null;
    const scoring = action === "accept" || action === "resume" || action.startsWith("mark");
    if (scoring !== (this.stage === "scoring")) return null;
    if (!scoring && side !== undefined && side !== this.side) return null;
    if (scoring && side !== undefined && side !== "w" && side !== "b") return null;
    const before = {
      cells: this.cells,
      side: this.side,
      passes: this.passes,
      stage: this.stage,
      dead: this.dead,
      accepted: this.accepted,
      prisoners: this.prisoners,
      counted: null,
    };
    const record = { action, color: side ?? this.side, kind: "s", type: "place", from: null, to: null, captured: [], check: false, text: { vi: action, en: action } };

    if (action === "pass") {
      record.type = "pass";
      record.text = { vi: "bỏ lượt", en: "pass" };
      this.passes += 1;
      this.side = other(this.side);
      if (this.passes === 2) {
        this.stage = "scoring";
        this.dead = suggestDead(this.cells, this.size);
        this.accepted = { w: false, b: false };
      }
    } else if (action === "accept") {
      record.type = "accept";
      this.accepted = side === undefined ? { w: true, b: true } : { ...this.accepted, [side]: true };
    } else if (action === "resume") {
      record.type = "resume";
      this.stage = "play";
      this.passes = 0;
      this.dead = new Set();
      this.accepted = { w: false, b: false };
      // The one who disputes the count lets the other side move first.
      if (side !== undefined) this.side = other(side);
    } else if (action.startsWith("mark")) {
      record.type = "mark";
      const dead = new Set();
      for (const name of action.split(" ").slice(1)) {
        const index = pointIndex(name, this.size);
        if (index < 0 || this.cells[index] === EMPTY) return null;
        for (const stone of chainAt(this.cells, this.size, index).stones) dead.add(stone);
      }
      this.dead = dead;
      this.accepted = { w: false, b: false };
    } else {
      const index = pointIndex(action, this.size);
      const result = this.probe(index);
      if (!result.ok) return null;
      const foe = other(this.side);
      record.from = action;
      record.to = action;
      record.captured = result.captured.map((stone) => ({ square: pointName(stone, this.size), kind: "s", color: foe }));
      this.cells = result.cells;
      this.prisoners = { ...this.prisoners, [this.side]: this.prisoners[this.side] + result.captured.length };
      this.passes = 0;
      this.side = foe;
      const key = this.key();
      this.seen.set(key, (this.seen.get(key) ?? 0) + 1);
      before.counted = key;
    }
    this.stack.push(before);
    this.moves.push(record);
    this.cache = null;
    return record;
  }

  undo() {
    const before = this.stack.pop();
    if (!before) return null;
    if (before.counted) {
      const left = this.seen.get(before.counted) - 1;
      if (left > 0) this.seen.set(before.counted, left);
      else this.seen.delete(before.counted);
    }
    this.cells = before.cells;
    this.side = before.side;
    this.passes = before.passes;
    this.stage = before.stage;
    this.dead = before.dead;
    this.accepted = before.accepted;
    this.prisoners = before.prisoners;
    this.cache = null;
    return this.moves.pop();
  }

  /** The count as it stands: area (stones and surrounded points), komi included for White. */
  score() {
    const owner = areaOf(this.cells, this.size, this.dead);
    let black = 0;
    let white = 0;
    for (const code of owner) {
      if (code === BLACK) black += 1;
      else if (code === WHITE) white += 1;
    }
    return { b: black, w: white + this.komi, komi: this.komi, owner };
  }

  /** null while the game goes on. */
  outcome() {
    if (this.stage !== "scoring" || !this.accepted.w || !this.accepted.b) return null;
    const { b, w } = this.score();
    return { winner: b === w ? null : b > w ? "b" : "w", reason: "score", score: { b, w } };
  }
}

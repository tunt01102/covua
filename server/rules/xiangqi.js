// The rules of xiangqi (co tuong), in plain JavaScript so the relay server and
// the game run the very same file. Sides: "w" is Red (moves first), "b" Black.
//
// The board is 90 cells, index = rank * 9 + file, rank 0 being Red's back rank.
// Squares are written file a-i, rank 1-10, the same way Fairy-Stockfish does.

export const START_FEN = "rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1";

/** Half moves without a capture after which the game is drawn (60 each). */
export const QUIET_LIMIT = 120;

// Piece codes: 1-7 Red, 9-15 Black (bit 8 is the side).
export const KING = 1;
export const ADVISOR = 2;
export const ELEPHANT = 3;
export const HORSE = 4;
export const ROOK = 5;
export const CANNON = 6;
export const PAWN = 7;
const LETTERS = " kabnrcp";

const FILE = new Int8Array(90);
const RANK = new Int8Array(90);
for (let i = 0; i < 90; i += 1) {
  FILE[i] = i % 9;
  RANK[i] = (i / 9) | 0;
}

export const other = (side) => (side === "w" ? "b" : "w");
export const kindOf = (code) => LETTERS[code & 7];
export const sideOf = (code) => (code & 8 ? "b" : "w");
export const squareName = (index) => "abcdefghi"[FILE[index]] + (RANK[index] + 1);

export function squareIndex(name) {
  const match = /^([a-i])(10|[1-9])$/.exec(name);
  return match ? (Number(match[2]) - 1) * 9 + "abcdefghi".indexOf(match[1]) : -1;
}

const inPalace = (index, black) => FILE[index] >= 3 && FILE[index] <= 5 && (black ? RANK[index] >= 7 : RANK[index] <= 2);

// ------------------------------------------------------------- move tables

const inside = (file, rank) => file >= 0 && file < 9 && rank >= 0 && rank < 10;
const at = (file, rank) => rank * 9 + file;

/** For each cell: the cells along each of the four directions, nearest first. */
export const RAYS = [];
/** Horse jumps as [leg, target] pairs, and the same seen from the target. */
const HORSE_JUMPS = [];
const HORSE_THREATS = [];
/** Elephant moves as [eye, target] pairs. */
const ELEPHANT_JUMPS = [];
const ADVISOR_STEPS = [[], []];
const KING_STEPS = [[], []];
const PAWN_STEPS = [[], []];

for (let i = 0; i < 90; i += 1) {
  const f = FILE[i];
  const r = RANK[i];
  RAYS.push(
    [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([df, dr]) => {
      const ray = [];
      for (let n = 1; inside(f + df * n, r + dr * n); n += 1) ray.push(at(f + df * n, r + dr * n));
      return ray;
    }),
  );
  const jumps = [];
  const threats = [];
  for (const [df, dr] of [[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [2, -1], [-2, 1], [-2, -1]]) {
    if (!inside(f + df, r + dr)) continue;
    const longFile = Math.abs(df) === 2;
    jumps.push([longFile ? at(f + df / 2, r) : at(f, r + dr / 2), at(f + df, r + dr)]);
    // A horse standing on the far cell hits this one through the leg beside IT.
    threats.push([longFile ? at(f + df / 2, r + dr) : at(f + df, r + dr / 2), at(f + df, r + dr)]);
  }
  HORSE_JUMPS.push(jumps);
  HORSE_THREATS.push(threats);
  const elephants = [];
  for (const [df, dr] of [[2, 2], [-2, 2], [2, -2], [-2, -2]]) {
    if (!inside(f + df, r + dr)) continue;
    // An elephant never crosses the river.
    if (r <= 4 !== r + dr <= 4) continue;
    elephants.push([at(f + df / 2, r + dr / 2), at(f + df, r + dr)]);
  }
  ELEPHANT_JUMPS.push(elephants);
  for (const black of [0, 1]) {
    ADVISOR_STEPS[black].push(
      [[1, 1], [-1, 1], [1, -1], [-1, -1]].filter(([df, dr]) => inside(f + df, r + dr) && inPalace(at(f + df, r + dr), black)).map(([df, dr]) => at(f + df, r + dr)),
    );
    KING_STEPS[black].push(
      [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([df, dr]) => inside(f + df, r + dr) && inPalace(at(f + df, r + dr), black)).map(([df, dr]) => at(f + df, r + dr)),
    );
    const ahead = black ? -1 : 1;
    const crossed = black ? r <= 4 : r >= 5;
    const steps = [];
    if (inside(f, r + ahead)) steps.push(at(f, r + ahead));
    if (crossed) for (const df of [1, -1]) if (inside(f + df, r)) steps.push(at(f + df, r));
    PAWN_STEPS[black].push(steps);
  }
}

// -------------------------------------------------- fast board (used by the AI)

/** Every move of `black` (0 or 1) before checking king safety, as from * 90 + to. */
export function pseudoMoves(cells, black, out = [], capturesOnly = false) {
  const own = black ? 8 : 0;
  const push = (from, to) => {
    const target = cells[to];
    if (target === 0 ? !capturesOnly : (target & 8) !== own) out.push(from * 90 + to);
  };
  for (let from = 0; from < 90; from += 1) {
    const code = cells[from];
    if (code === 0 || (code & 8) !== own) continue;
    switch (code & 7) {
      case KING:
        for (const to of KING_STEPS[black][from]) push(from, to);
        break;
      case ADVISOR:
        for (const to of ADVISOR_STEPS[black][from]) push(from, to);
        break;
      case ELEPHANT:
        for (const [eye, to] of ELEPHANT_JUMPS[from]) if (cells[eye] === 0) push(from, to);
        break;
      case HORSE:
        for (const [leg, to] of HORSE_JUMPS[from]) if (cells[leg] === 0) push(from, to);
        break;
      case ROOK:
        for (const ray of RAYS[from]) {
          for (const to of ray) {
            push(from, to);
            if (cells[to] !== 0) break;
          }
        }
        break;
      case CANNON:
        for (const ray of RAYS[from]) {
          let screened = false;
          for (const to of ray) {
            if (cells[to] === 0) {
              if (!screened && !capturesOnly) out.push(from * 90 + to);
              continue;
            }
            if (screened) {
              push(from, to);
              break;
            }
            screened = true;
          }
        }
        break;
      default:
        for (const to of PAWN_STEPS[black][from]) push(from, to);
    }
  }
  return out;
}

export function findKing(cells, black) {
  const code = KING | (black ? 8 : 0);
  for (let i = black ? 63 : 0, end = black ? 90 : 27; i < end; i += 1) if (cells[i] === code) return i;
  return -1;
}

/** True when the king of `black` is attacked, the two generals facing included. */
export function kingInDanger(cells, black, king = findKing(cells, black)) {
  if (king < 0) return true;
  const foe = black ? 0 : 8;
  for (const ray of RAYS[king]) {
    let screens = 0;
    for (const cell of ray) {
      const code = cells[cell];
      if (code === 0) continue;
      if ((code & 8) === foe) {
        const kind = code & 7;
        if (screens === 0 && kind === ROOK) return true;
        // On an open file the generals "see" each other. Sideways cannot happen.
        if (screens === 0 && kind === KING) return true;
        if (screens === 1 && kind === CANNON) return true;
      }
      screens += 1;
      if (screens === 2) break;
    }
  }
  for (const [leg, from] of HORSE_THREATS[king]) if (cells[from] === (HORSE | foe) && cells[leg] === 0) return true;
  // A pawn attacks from in front of the king (from its own side of it) or beside it.
  const pawn = PAWN | foe;
  const f = FILE[king];
  const front = black ? king - 9 : king + 9;
  if (front >= 0 && front < 90 && cells[front] === pawn) return true;
  if (f > 0 && cells[king - 1] === pawn) return true;
  if (f < 8 && cells[king + 1] === pawn) return true;
  return false;
}

/** Every legal move as from * 90 + to. */
export function legalMoveCodes(cells, black) {
  const king = findKing(cells, black);
  return pseudoMoves(cells, black).filter((move) => {
    const from = (move / 90) | 0;
    const to = move % 90;
    const taken = cells[to];
    cells[to] = cells[from];
    cells[from] = 0;
    const safe = !kingInDanger(cells, black, from === king ? to : king);
    cells[from] = cells[to];
    cells[to] = taken;
    return safe;
  });
}

// ----------------------------------------------------------------- notation

const VI = { k: "Tg", a: "S", b: "T", n: "M", r: "X", c: "P", p: "B" };
const WXF = { k: "K", a: "A", b: "E", n: "H", r: "R", c: "C", p: "P" };
/** Files are counted 1-9 from the mover's own right hand. */
const column = (index, black) => (black ? FILE[index] + 1 : 9 - FILE[index]);

/** The move in Vietnamese ("P2-5", "M8.7") and WXF ("C2=5", "H8+7") notation. */
function notate(cells, from, to) {
  const code = cells[from];
  const black = code & 8 ? 1 : 0;
  const kind = code & 7;
  const letter = LETTERS[kind];
  const ahead = (RANK[to] - RANK[from]) * (black ? -1 : 1);
  const steps = Math.abs(ahead);
  const jumper = kind === ADVISOR || kind === ELEPHANT || kind === HORSE;
  const value = ahead === 0 || jumper ? column(to, black) : steps;
  const viSign = ahead === 0 ? "-" : ahead > 0 ? "." : "/";
  const enSign = ahead === 0 ? "=" : ahead > 0 ? "+" : "-";

  // Two of a kind on one file are told apart by who is in front. Advisors and
  // elephants need no help: the way they move already says which one it is.
  const twins = [];
  if (kind !== ADVISOR && kind !== ELEPHANT && kind !== KING) {
    for (let r = 0; r < 10; r += 1) if (cells[at(FILE[from], r)] === code) twins.push(at(FILE[from], r));
  }
  if (twins.length < 2) return { vi: `${VI[letter]}${column(from, black)}${viSign}${value}`, en: `${WXF[letter]}${column(from, black)}${enSign}${value}` };
  if (!black) twins.reverse();
  const place = twins.indexOf(from);
  const front = place === 0;
  const rear = place === twins.length - 1;
  // Pawns doubled on two files at once also name the file.
  let crowded = false;
  if (kind === PAWN) {
    for (let f = 0; f < 9; f += 1) {
      if (f === FILE[from]) continue;
      let count = 0;
      for (let r = 0; r < 10; r += 1) if (cells[at(f, r)] === code) count += 1;
      if (count > 1) crowded = true;
    }
  }
  const file = crowded ? column(from, black) : "";
  const viPlace = front ? "t" : rear ? "s" : twins.length === 3 ? "g" : String(place + 1);
  const enPlace = front ? "+" : rear ? "-" : twins.length === 3 ? "." : String(place + 1);
  return { vi: `${VI[letter]}${viPlace}${file}${viSign}${value}`, en: `${enPlace}${WXF[letter]}${file}${enSign}${value}` };
}

// --------------------------------------------------------------------- game

const ACTION = /^([a-i](?:10|[1-9]))([a-i](?:10|[1-9]))$/;

export class Xiangqi {
  static id = "xiangqi";
  /** The side that opens the game. */
  static first = "w";
  /** Is this the shape of a move at all? Checked by the relay before anything else. */
  static isAction(value) {
    return typeof value === "string" && ACTION.test(value);
  }

  constructor(code = START_FEN) {
    if (!this.load(code)) throw new Error("not a xiangqi position");
  }

  /** Sets up a position. False, with nothing changed, when it is not a legal one. */
  load(code) {
    if (typeof code !== "string") return false;
    const [rows, side = "w", , , quiet = "0", full = "1"] = code.trim().split(/\s+/);
    const lines = rows.split("/");
    if (lines.length !== 10 || (side !== "w" && side !== "b")) return false;
    const cells = new Int8Array(90);
    for (let line = 0; line < 10; line += 1) {
      let file = 0;
      for (const char of lines[line]) {
        if (char >= "1" && char <= "9") {
          file += Number(char);
          continue;
        }
        const kind = LETTERS.indexOf(char.toLowerCase());
        if (kind < 1 || file > 8) return false;
        cells[at(file, 9 - line)] = kind | (char === char.toLowerCase() ? 8 : 0);
        file += 1;
      }
      if (file !== 9) return false;
    }
    let kings = 0;
    for (let i = 0; i < 90; i += 1) if ((cells[i] & 7) === KING) kings += 1;
    if (kings !== 2 || findKing(cells, 0) < 0 || findKing(cells, 1) < 0) return false;
    for (const black of [0, 1]) if (!inPalace(findKing(cells, black), black)) return false;
    // The side that has just moved cannot have left its general in danger.
    if (kingInDanger(cells, side === "w" ? 1 : 0)) return false;
    this.cells = cells;
    this.side = side;
    this.quiet = Math.max(0, Number(quiet) || 0);
    this.full = Math.max(1, Number(full) || 1);
    this.start = this.fen();
    this.moves = [];
    this.stack = [];
    this.keys = [this.key()];
    this.cache = null;
    return true;
  }

  key() {
    return `${String.fromCharCode(...this.cells.map((code) => code + 48))}${this.side}`;
  }

  turn() {
    return this.side;
  }

  phase() {
    return "play";
  }

  fen() {
    const lines = [];
    for (let rank = 9; rank >= 0; rank -= 1) {
      let line = "";
      let gap = 0;
      for (let file = 0; file < 9; file += 1) {
        const code = this.cells[at(file, rank)];
        if (code === 0) {
          gap += 1;
          continue;
        }
        if (gap) line += gap;
        gap = 0;
        line += code & 8 ? kindOf(code) : kindOf(code).toUpperCase();
      }
      lines.push(line + (gap || ""));
    }
    return `${lines.join("/")} ${this.side} - - ${this.quiet} ${this.full}`;
  }

  /** The piece on a square, or null. */
  get(square) {
    const code = this.cells[squareIndex(square)] ?? 0;
    return code ? { kind: kindOf(code), color: sideOf(code) } : null;
  }

  pieces() {
    const list = [];
    for (let i = 0; i < 90; i += 1) if (this.cells[i]) list.push({ square: squareName(i), kind: kindOf(this.cells[i]), color: sideOf(this.cells[i]) });
    return list;
  }

  inCheck() {
    return kingInDanger(this.cells, this.side === "b" ? 1 : 0);
  }

  legalCodes() {
    this.cache ??= legalMoveCodes(this.cells, this.side === "b" ? 1 : 0);
    return this.cache;
  }

  /** Legal moves as text ("h3e3"), all of them or those of one square. */
  legal(from) {
    const start = from ? squareIndex(from) : -1;
    return this.legalCodes()
      .filter((move) => start < 0 || ((move / 90) | 0) === start)
      .map((move) => squareName((move / 90) | 0) + squareName(move % 90));
  }

  /** Plays a move. Null when it is not legal, or not that side's turn, or the game is over. */
  play(action, side = this.side) {
    const match = typeof action === "string" ? ACTION.exec(action) : null;
    if (!match || side !== this.side || this.outcome()) return null;
    const from = squareIndex(match[1]);
    const to = squareIndex(match[2]);
    if (!this.legalCodes().includes(from * 90 + to)) return null;
    const code = this.cells[from];
    const taken = this.cells[to];
    const text = notate(this.cells, from, to);
    this.stack.push({ from, to, taken, quiet: this.quiet, full: this.full });
    this.cells[to] = code;
    this.cells[from] = 0;
    this.quiet = taken ? 0 : this.quiet + 1;
    if (this.side === "b") this.full += 1;
    this.side = other(this.side);
    this.cache = null;
    this.keys.push(this.key());
    const record = {
      action: match[0],
      color: side,
      kind: kindOf(code),
      from: match[1],
      to: match[2],
      captured: taken ? [{ square: match[2], kind: kindOf(taken), color: sideOf(taken) }] : [],
      check: this.inCheck(),
      text,
    };
    this.moves.push(record);
    return record;
  }

  undo() {
    const last = this.stack.pop();
    if (!last) return null;
    this.cells[last.from] = this.cells[last.to];
    this.cells[last.to] = last.taken;
    this.quiet = last.quiet;
    this.full = last.full;
    this.side = other(this.side);
    this.cache = null;
    this.keys.pop();
    return this.moves.pop();
  }

  /** Has `side` anything left that can cross the river and give check? */
  canWin(side) {
    const own = side === "b" ? 8 : 0;
    return this.cells.some((code) => code !== 0 && (code & 8) === own && (code & 7) >= HORSE);
  }

  /** null while the game goes on. */
  outcome() {
    if (this.legalCodes().length === 0) {
      // Having no move loses, in check or not: there is no stalemate draw here.
      return { winner: other(this.side), reason: this.inCheck() ? "checkmate" : "stalemate" };
    }
    if (!this.canWin("w") && !this.canWin("b")) return { winner: null, reason: "material" };
    const key = this.keys[this.keys.length - 1];
    let seen = 0;
    let since = -1;
    for (let i = this.keys.length - 1; i >= 0; i -= 1) {
      if (this.keys[i] !== key) continue;
      seen += 1;
      since = i;
      if (seen === 3) break;
    }
    if (seen === 3) {
      // Whoever did nothing but give check the whole time has to break off, and loses.
      const cycle = this.moves.slice(since);
      const always = (side) => cycle.filter((move) => move.color === side).every((move) => move.check);
      if (always("w") !== always("b")) return { winner: always("w") ? "b" : "w", reason: "perpetual" };
      return { winner: null, reason: "repetition" };
    }
    if (this.quiet >= QUIET_LIMIT) return { winner: null, reason: "quiet" };
    return null;
  }
}

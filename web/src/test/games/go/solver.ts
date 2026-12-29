/** Exact little solvers that prove what the Go lessons claim: who can be captured, who can live. */
import { BLACK, EMPTY, Go, WHITE, chainAt, neighbours, placeStone, pointIndex, pointName } from "../../../../../server/rules/go.js";

type Cells = Int8Array;
const keyOf = (cells: Cells): string => String.fromCharCode(...cells);

/** Tries a stone: the board after it, or null when it is not allowed. `before` is the board a ko may not bring back. */
function put(cells: Cells, size: number, point: number, color: number, before: string): Cells | null {
  if (cells[point] !== EMPTY) return null;
  const next = Int8Array.from(cells);
  if (!placeStone(next, size, point, color)) return null;
  return keyOf(next) === before ? null : next;
}

/** Can the group at `target` be taken by force, by atari after atari or a net? `attack`: the attacker moves first. */
export function capturable(cells: Cells, size: number, target: number, attack: boolean, depth: number, before = ""): boolean {
  if (cells[target] === EMPTY) return true;
  const side = cells[target];
  const foe = side === BLACK ? WHITE : BLACK;
  const chain = chainAt(cells, size, target);
  const near = neighbours(size);
  const here = keyOf(cells);
  if (attack) {
    if (chain.liberties.length === 1 && put(cells, size, chain.liberties[0], foe, before)) return true;
    if (depth === 0 || chain.liberties.length > 3) return false;
    const tries = new Set<number>(chain.liberties);
    if (chain.liberties.length === 2) for (const liberty of chain.liberties) for (const next of near[liberty]) if (cells[next] === EMPTY) tries.add(next);
    for (const point of tries) {
      const next = put(cells, size, point, foe, before);
      if (next && capturable(next, size, target, false, depth - 1, here)) return true;
    }
    return false;
  }
  if (chain.liberties.length > 3 || depth === 0) return false;
  const tries = new Set<number>(chain.liberties);
  for (const liberty of chain.liberties) for (const next of near[liberty]) if (cells[next] === EMPTY) tries.add(next);
  // Taking one of the attackers is a way out too.
  for (const stone of chain.stones) for (const next of near[stone]) if (cells[next] === foe) {
    const other = chainAt(cells, size, next);
    if (other.liberties.length === 1) tries.add(other.liberties[0]);
  }
  for (const point of tries) {
    const next = put(cells, size, point, side, before);
    if (next && !capturable(next, size, target, true, depth - 1, here)) return false;
  }
  // Doing nothing: if even then it cannot be taken, it is safe.
  return capturable(cells, size, target, true, depth - 1, here);
}

/**
 * Can the group at `target` be killed, with every move played inside `region`? Both sides may pass; two passes mean
 * it lives. A position that comes round again (a ko) counts as `loop`: false when a kill is claimed, true when life
 * is, so that neither claim rests on winning a ko.
 */
export function killable(cells: Cells, size: number, target: number, region: readonly number[], attack: boolean, loop = false): boolean {
  const side = cells[target];
  const foe = side === BLACK ? WHITE : BLACK;
  const memo = new Map<string, boolean>();
  const path = new Map<string, number>();
  // The highest place on the path that an answer leaned on through a repetition: such an answer holds only below it.
  let leaned = Infinity;
  const solve = (board: Cells, attacking: boolean, passed: boolean, before: string): boolean => {
    if (board[target] === EMPTY) return true;
    const here = keyOf(board);
    const key = `${here}${attacking ? 1 : 0}${passed ? 1 : 0}${before && neighbourKo(before, board) ? before : ""}`;
    const known = memo.get(key);
    if (known !== undefined) return known;
    const earlier = path.get(key);
    if (earlier !== undefined) {
      leaned = Math.min(leaned, earlier);
      return loop;
    }
    const depth = path.size;
    path.set(key, depth);
    const outer = leaned;
    leaned = Infinity;
    let result = !attacking;
    for (const point of region) {
      const next = put(board, size, point, attacking ? foe : side, before);
      if (next && solve(next, !attacking, false, here) === attacking) {
        result = attacking;
        break;
      }
    }
    if (result !== attacking && (passed ? false : solve(board, !attacking, true, "")) === attacking) result = attacking;
    path.delete(key);
    if (leaned >= depth) {
      memo.set(key, result);
      leaned = Infinity;
    }
    leaned = Math.min(leaned, outer);
    return result;
  };
  return solve(Int8Array.from(cells), attack, false, "");
}

/** Only a board one capture away can be a ko: everything else need not remember where it came from. */
function neighbourKo(before: string, board: Cells): boolean {
  let differ = 0;
  for (let i = 0; i < board.length; i += 1) if (before.charCodeAt(i) !== board[i]) differ += 1;
  return differ === 2;
}

/** The points for which `test` holds once Black has played there. */
export function answers(fen: string, tries: readonly string[] | null, test: (cells: Cells, game: Go) => boolean): string[] {
  const start = new Go(fen);
  return (tries ?? start.legal().filter((action) => action !== "pass")).filter((action) => {
    const game = new Go(fen);
    return game.play(action) !== null && test(game.cells as Cells, game);
  });
}

export const at = (name: string, size: number): number => pointIndex(name, size);
export const name = (index: number, size: number): string => pointName(index, size);
export const points = (names: string, size: number): number[] => names.split(" ").map((entry) => pointIndex(entry, size));

/** Black's area minus White's with best play from here, every move inside `region`. The rest of the board is settled. */
export function areaAfter(cells: Cells, size: number, region: readonly number[], color: number): number {
  const memo = new Map<string, number>();
  const solve = (board: Cells, mover: number, passed: boolean, before: string, depth: number): number => {
    const here = keyOf(board);
    const key = `${here}${mover}${passed ? 1 : 0}${before && neighbourKo(before, board) ? before : ""}`;
    const known = memo.get(key);
    if (known !== undefined) return known;
    const foe = mover === BLACK ? WHITE : BLACK;
    const better = mover === BLACK ? Math.max : Math.min;
    let best = passed || depth > 24 ? areaOf(board, size) : solve(board, foe, true, "", depth + 1);
    for (const point of region) {
      const next = depth > 24 ? null : put(board, size, point, mover, before);
      if (next) best = better(best, solve(next, foe, false, here, depth + 1));
    }
    memo.set(key, best);
    return best;
  };
  return solve(Int8Array.from(cells), color, false, "", 0);
}

function areaOf(cells: Cells, size: number): number {
  const near = neighbours(size);
  const seen = new Uint8Array(cells.length);
  let total = 0;
  for (let start = 0; start < cells.length; start += 1) {
    if (cells[start] !== EMPTY) total += cells[start] === BLACK ? 1 : -1;
    if (cells[start] !== EMPTY || seen[start]) continue;
    const room = [start];
    seen[start] = 1;
    let touches = 0;
    for (let i = 0; i < room.length; i += 1)
      for (const next of near[room[i]]) {
        if (cells[next] !== EMPTY) touches |= cells[next] === BLACK ? 1 : 2;
        else if (!seen[next]) {
          seen[next] = 1;
          room.push(next);
        }
      }
    if (touches === 1) total += room.length;
    if (touches === 2) total -= room.length;
  }
  return total;
}

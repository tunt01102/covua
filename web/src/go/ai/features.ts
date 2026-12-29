/**
 * What the KataGo network is shown: 22 planes over the board and 19 numbers,
 * laid out exactly as its version 7 inputs were in training (area scoring,
 * positional superko, no suicide). The network file itself is converted by
 * tools/go-net/convert.mjs.
 */

import { BLACK, EMPTY, chainAt, neighbours, placeStone } from "../../../../server/rules/go.js";

export const PLANES = 22;
export const GLOBALS = 19;
export const PASS = -1;

/** One position on the way to the one being judged. */
export interface Seen {
  cells: Int8Array;
  /** Stones caught in a ladder here; worked out on demand and kept. */
  laddered?: Uint8Array;
  working?: Uint8Array;
}

export interface NetPosition {
  size: number;
  /** The mover: BLACK or WHITE. */
  color: number;
  komi: number;
  /** Newest last; the last one is the position itself. */
  boards: Seen[];
  /** Newest last: a point, or PASS. */
  moves: number[];
  /** Points the mover may not take because of ko. */
  banned: number[];
}

// ------------------------------------------------------------------ ladders

const READ_LIMIT = 600;

interface Reader {
  nodes: number;
}

/** `point`'s chain has one liberty and its owner is to play. Is it caught all the same? */
function defenderCaught(cells: Int8Array, size: number, point: number, depth: number, reader: Reader): boolean {
  reader.nodes += 1;
  if (reader.nodes > READ_LIMIT || depth > 120) return false;
  const color = cells[point];
  const { stones, liberties } = chainAt(cells, size, point);
  const tries = new Set<number>();
  // Taking an attacker that is itself in atari, or running out.
  const looked = new Set<number>();
  for (const stone of stones) {
    for (const near of neighbours(size)[stone]) {
      if (cells[near] !== 3 - color || looked.has(near)) continue;
      const chain = chainAt(cells, size, near);
      for (const other of chain.stones) looked.add(other);
      if (chain.liberties.length === 1) tries.add(chain.liberties[0]);
    }
  }
  for (const liberty of liberties) tries.add(liberty);
  for (const move of tries) {
    const next = Int8Array.from(cells);
    if (placeStone(next, size, move, color) === null) continue;
    const left = chainAt(next, size, point).liberties.length;
    if (left >= 3) return false;
    if (left === 2 && !attackerCatches(next, size, point, depth + 1, reader)) return false;
  }
  return reader.nodes <= READ_LIMIT;
}

/** `point`'s chain has two liberties and the other side is to play. */
function attackerCatches(cells: Int8Array, size: number, point: number, depth: number, reader: Reader, winners?: number[]): boolean {
  reader.nodes += 1;
  if (reader.nodes > READ_LIMIT) return false;
  const color = cells[point];
  let caught = false;
  for (const move of chainAt(cells, size, point).liberties) {
    const next = Int8Array.from(cells);
    if (placeStone(next, size, move, 3 - color) === null) continue;
    if (chainAt(next, size, point).liberties.length !== 1) continue;
    if (!defenderCaught(next, size, point, depth + 1, reader)) continue;
    caught = true;
    if (!winners) return true;
    winners.push(move);
  }
  return caught;
}

/** Marks every stone that a ladder takes, and the attacker's moves that start one. */
export function readLadders(cells: Int8Array, size: number): { laddered: Uint8Array; working: Uint8Array } {
  const laddered = new Uint8Array(cells.length);
  const working = new Uint8Array(cells.length);
  const done = new Uint8Array(cells.length);
  for (let point = 0; point < cells.length; point += 1) {
    if (cells[point] === EMPTY || done[point]) continue;
    const { stones, liberties } = chainAt(cells, size, point);
    for (const stone of stones) done[stone] = 1;
    if (liberties.length > 2) continue;
    const winners: number[] = [];
    const caught = liberties.length === 1 ? defenderCaught(cells, size, point, 0, { nodes: 0 }) : attackerCatches(cells, size, point, 0, { nodes: 0 }, winners);
    if (!caught) continue;
    for (const stone of stones) laddered[stone] = 1;
    // Bit by colour of the chain under attack.
    for (const move of winners) working[move] |= cells[point];
  }
  return { laddered, working };
}

function withLadders(seen: Seen, size: number): Required<Seen> {
  if (!seen.laddered || !seen.working) Object.assign(seen, readLadders(seen.cells, size));
  return seen as Required<Seen>;
}

// --------------------------------------------------------------------- area

/**
 * Area as the network was shown it: stones that cannot be captured, the empty
 * points they enclose, and otherwise every stone for its own side with the
 * empty regions only one side touches.
 */
function areaPlanes(cells: Int8Array, size: number): Int8Array {
  const owner = Int8Array.from(cells);
  const around = neighbours(size);
  const seen = new Uint8Array(cells.length);
  for (let i = 0; i < cells.length; i += 1) {
    if (cells[i] !== EMPTY || seen[i]) continue;
    const region = [i];
    seen[i] = 1;
    let touches = 0;
    for (let at = 0; at < region.length; at += 1) {
      for (const next of around[region[at]]) {
        if (cells[next] !== EMPTY) touches |= cells[next];
        else if (!seen[next]) {
          seen[next] = 1;
          region.push(next);
        }
      }
    }
    if (touches === 1 || touches === 2) for (const point of region) owner[point] = touches;
  }
  return owner;
}

// ------------------------------------------------------------------- encode

export function encode(position: NetPosition, spatial: Float32Array, global: Float32Array, offset = 0, globalOffset = 0): void {
  const { size, color, komi, boards, moves, banned } = position;
  const count = size * size;
  const now = withLadders(boards[boards.length - 1], size);
  const { cells } = now;
  spatial.fill(0, offset, offset + PLANES * count);
  global.fill(0, globalOffset, globalOffset + GLOBALS);
  const set = (plane: number, point: number, value = 1): void => {
    spatial[offset + plane * count + point] = value;
  };

  const done = new Uint8Array(count);
  for (let point = 0; point < count; point += 1) {
    set(0, point);
    if (cells[point] === EMPTY) continue;
    set(cells[point] === color ? 1 : 2, point);
    if (done[point]) continue;
    const chain = chainAt(cells, size, point);
    for (const stone of chain.stones) {
      done[stone] = 1;
      if (chain.liberties.length <= 3) set(2 + chain.liberties.length, stone);
    }
  }
  for (const point of banned) set(6, point);

  // The last five moves: a point each, or a flag for a pass.
  for (let back = 0; back < 5; back += 1) {
    const move = moves[moves.length - 1 - back];
    if (move === undefined) break;
    if (move === PASS) global[globalOffset + back] = 1;
    else set(9 + back, move);
  }

  const before = withLadders(boards[Math.max(0, boards.length - 2)], size);
  const earlier = withLadders(boards[Math.max(0, boards.length - 3)], size);
  const owner = areaPlanes(cells, size);
  for (let point = 0; point < count; point += 1) {
    if (now.laddered[point]) set(14, point);
    if (before.laddered[point]) set(15, point);
    if (earlier.laddered[point]) set(16, point);
    // Moves that would start a working ladder against the other side.
    if (now.working[point] & (3 - color)) set(17, point);
    if (owner[point] !== EMPTY) set(owner[point] === color ? 18 : 19, point);
  }

  // Komi from the mover's side, White receiving it.
  const own = color === BLACK ? -komi : komi;
  global[globalOffset + 5] = own / 20;
  global[globalOffset + 6] = 1;
  global[globalOffset + 7] = 0.5;
  if (moves[moves.length - 1] === PASS) global[globalOffset + 14] = 1;
  // A wave that tells the network how the last half point falls for this board's parity.
  const floor = count % 2 === 0 ? Math.floor(own / 2) * 2 : Math.floor((own - 1) / 2) * 2 + 1;
  const delta = own - floor;
  global[globalOffset + 18] = delta < 0.5 ? delta : delta < 1.5 ? 1 - delta : delta - 2;
}

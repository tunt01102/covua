/** Positions for the Go lessons, written as lists of stones. */
import { Go, KOMI } from "../../../server/rules/go.js";
import { LETTERS } from "./scene/board";

/** A board with these stones on it and Black to play. */
export function stones(black: string, white: string, size: 9 | 13 | 19 = 9): string {
  const rows = Array.from({ length: size }, () => Array<string>(size).fill("."));
  for (const [list, mark] of [[black, "X"], [white, "O"]] as const) {
    for (const name of list.split(" ").filter(Boolean)) rows[size - Number(name.slice(1))][LETTERS.indexOf(name[0])] = mark;
  }
  const text = rows.map((row) => row.join("").replace(/\.+/g, (gap) => String(gap.length))).join("/");
  return `${size} ${text} b ${KOMI}`;
}

/** The position after a line of play from an empty board ("E5 G3"). */
export function after(line: string, size: 9 | 13 | 19 = 9): string {
  const game = new Go(stones("", "", size));
  for (const action of line.split(" ")) if (!game.play(action)) throw new Error(`${action} cannot be played`);
  return game.fen();
}

/** A straight wall: "D2 D3 D4". */
export const column = (letter: string, from: number, to: number): string => Array.from({ length: to - from + 1 }, (_, i) => `${letter}${from + i}`).join(" ");

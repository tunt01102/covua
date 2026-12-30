/**
 * The pads of buttons under a cube: which layers each one turns, and which pad a written turn belongs to.
 * Kept apart from the screen so that the tests can ask, of every turn in every lesson, "is there a button for it?".
 */

/**
 * Which layers the buttons turn. A small cube has the outer layer, two together ("w"), the second alone (4x4) or the
 * middle (3x3). A big cube has more of each: three together ("3Rw"), the third or fourth alone ("3R"), and the inner
 * ones without the outer ("2-3R"). Every turn a lesson asks for has to be on one of these pads.
 */
export type Depth = "outer" | "wide" | "inner" | "middle" | `wide${number}` | `inner${number}` | `range${number}`;

/** The pads a cube of this size has. */
export function depthsOf(size: number): Depth[] {
  if (size <= 2) return ["outer"];
  if (size === 3) return ["outer", "wide", "middle"];
  const half = Math.floor(size / 2);
  const depths: Depth[] = ["outer", "wide"];
  for (let count = 3; count <= half; count += 1) depths.push(`wide${count}`);
  depths.push("inner");
  for (let layer = 3; layer <= Math.ceil(size / 2); layer += 1) depths.push(`inner${layer}`);
  for (let last = 3; last <= half; last += 1) depths.push(`range${last}`);
  return depths;
}

/** The pad a written turn is on. */
export function depthOf(move: string): Depth {
  const range = /^\d-(\d)/.exec(move);
  if (range) return `range${Number(range[1])}`;
  if (/^[MES]/.test(move)) return "middle";
  const [, digit, wide] = /^(\d)?[A-Za-z](w)?/.exec(move) ?? [];
  if (wide || /^[a-w]/.test(move)) return !digit || digit === "2" ? "wide" : `wide${Number(digit)}`;
  if (digit) return digit === "2" ? "inner" : `inner${Number(digit)}`;
  return "outer";
}
/** A turn as the buttons write it: "r" is "Rw". */
export const onPad = (move: string | null): string | null => (move && /^[urfdlb]/.test(move) ? `${move[0].toUpperCase()}w${move.slice(1)}` : move);
/** The turn of one side as a pad writes it. */
export function written(side: string, depth: Depth, prime: boolean): string {
  const mark = prime ? "'" : "";
  const count = depth.replace(/\D/g, "");
  if (depth === "wide") return `${side}w${mark}`;
  if (depth === "inner") return `2${side}${mark}`;
  if (depth.startsWith("wide")) return `${count}${side}w${mark}`;
  if (depth.startsWith("inner")) return `${count}${side}${mark}`;
  if (depth.startsWith("range")) return `2-${count}${side}${mark}`;
  return `${side}${mark}`;
}

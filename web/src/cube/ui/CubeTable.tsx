/**
 * The cube and the ways of turning it: dragging a layer, the buttons under it,
 * and the keyboard. Every way ends in the same call, `onInput(move)`, with a
 * quarter turn; the screen that owns the table decides what the turn means.
 */
import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";

import { pick } from "../../i18n";
import { Board } from "../board";
import { exoticOf } from "../exotic/registry";
import { depthOf, depthsOf, onPad, written, type Depth } from "../pads";
import { solution } from "../coach";
import { quarters } from "../play";
import { describe, isSolved, type Cube } from "../model";
import type { CubeSkin } from "../view3d";

export interface TableHandle {
  board: Board;
}

interface CubeTableProps {
  /** The cube to begin with. A new object puts a new cube on the table. */
  start: Cube;
  /** A quarter turn the player asked for. */
  onInput: (move: string) => void;
  /** The turn that should glow, on the cube and on its button. */
  lit: string | null;
  /** No input: the teacher is showing something. */
  locked?: boolean;
  onReady: (handle: TableHandle) => void;
  /** Draws the 3x3 as another puzzle of the same mechanism. The table must be made anew (a new `key`) when this changes. */
  skin?: CubeSkin;
}

const SLICES = ["M", "E", "S"] as const;
const SLICE_NAME: Record<string, { vi: string; en: string }> = {
  M: { vi: "Giữa, như mặt trái", en: "Middle, as the left" },
  E: { vi: "Giữa, như mặt dưới", en: "Middle, as the bottom" },
  S: { vi: "Giữa, như mặt trước", en: "Middle, as the front" },
};
const SIDES = ["U", "D", "L", "R", "F", "B"] as const;
const SIDE_NAME: Record<string, { vi: string; en: string }> = {
  U: { vi: "Trên", en: "Up" },
  D: { vi: "Dưới", en: "Down" },
  L: { vi: "Trái", en: "Left" },
  R: { vi: "Phải", en: "Right" },
  F: { vi: "Trước", en: "Front" },
  B: { vi: "Sau", en: "Back" },
};
const SPINS = ["x", "y", "z"] as const;
const FIXED_NAME: Record<string, { vi: string; en: string }> = {
  outer: { vi: "Một lớp", en: "One layer" },
  wide: { vi: "Hai lớp (w)", en: "Two layers (w)" },
  inner: { vi: "Lớp trong (2)", en: "Inner layer (2)" },
  middle: { vi: "Lớp giữa (M E S)", en: "Middle layer (M E S)" },
};
const COUNT_VI = ["", "", "Hai", "Ba", "Bốn"];
const COUNT_EN = ["", "", "Two", "Three", "Four"];
const depthName = (depth: Depth): { vi: string; en: string } => {
  if (FIXED_NAME[depth]) return FIXED_NAME[depth];
  const count = Number(depth.replace(/\D/g, ""));
  if (depth.startsWith("wide")) return { vi: `${COUNT_VI[count]} lớp (${count}w)`, en: `${COUNT_EN[count]} layers (${count}w)` };
  if (depth.startsWith("inner")) return { vi: `Lớp thứ ${count} (${count})`, en: `Layer ${count} alone (${count})` };
  return { vi: `Lớp 2 đến ${count} (2-${count})`, en: `Layers 2 to ${count} (2-${count})` };
};

export function CubeTable({ start, onInput, lit: asked, locked = false, onReady, skin }: CubeTableProps) {
  const lit = onPad(asked);
  const canvas = useRef<HTMLCanvasElement>(null);
  const board = useRef<Board | null>(null);
  const input = useRef(onInput);
  input.current = onInput;
  const lockedNow = useRef(locked);
  lockedNow.current = locked;
  const [depth, setDepth] = useState<Depth>("outer");
  const size = start.n;
  // The buttons follow the turn that is lit: a turn of two layers shows the two-layer buttons.
  // A puzzle that is not a cube brings its own pads of buttons.
  const other = exoticOf(size);
  const [padId, setPadId] = useState<string | null>(null);
  const pad = other ? ((asked ? other.pads.find((entry) => entry.keys.some((key) => key.move === asked)) : undefined) ?? other.pads.find((entry) => entry.id === padId) ?? other.pads[0]) : null;
  const otherSpins = other ? ["y", "y'"].filter((move) => other.isMove(move)) : [];
  const choices: readonly Depth[] = other ? [] : depthsOf(size);
  const wanted = lit && !"xyz".includes(lit[0]) ? depthOf(lit) : depth;
  const shown: Depth = choices.includes(wanted) ? wanted : "outer";

  useEffect(() => {
    if (!canvas.current) return;
    const made = new Board(canvas.current, start, { skin });
    board.current = made;
    made.view.onDrag = (move) => !lockedNow.current && input.current(move);
    onReady({ board: made });
    if (new URLSearchParams(window.location.search).has("probe")) {
      (window as unknown as { __cube: unknown }).__cube = {
        board: made,
        input: (move: string) => input.current(move),
        // A cube as letters; a puzzle that is not a cube as the numbers it keeps.
        state: () => (exoticOf(made.cube.n) ? Array.from(made.cube.s).join(".") : describe(made.cube)),
        solved: () => isSolved(made.cube),
        size: () => made.cube.n,
        // The coach's own way from here, for a machine that plays as a learner who needs no hints.
        plan: () => quarters(solution(made.cube).join(" "), made.cube.n),
        screenOf: (sticker: number) => ("screenOf" in made.view ? made.view.screenOf(sticker) : null),
      };
    }
    return () => {
      made.dispose();
      board.current = null;
    };
    // The board is made once; a new starting cube is put on it by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    board.current?.setCube(start);
  }, [start]);

  useEffect(() => {
    board.current?.view.highlight(lit);
  }, [lit, start]);

  useEffect(() => {
    board.current?.view.setInteractive(!locked);
  }, [locked]);

  const depthNow = useRef(shown);
  depthNow.current = shown;
  const sizeNow = useRef(size);
  sizeNow.current = size;
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.metaKey || event.ctrlKey || event.altKey || lockedNow.current) return;
      if (event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
      // The letter keys are the six sides of a cube; the other puzzles are turned with their buttons.
      if (exoticOf(sizeNow.current)) return;
      const key = event.key.toUpperCase();
      if ((SLICES as readonly string[]).includes(key) && sizeNow.current === 3) input.current(key + (event.shiftKey ? "'" : ""));
      else if ((SIDES as readonly string[]).includes(key)) input.current(written(key, depthNow.current === "middle" ? "outer" : depthNow.current, event.shiftKey));
      else if ((SPINS as readonly string[]).includes(key.toLowerCase())) input.current(key.toLowerCase() + (event.shiftKey ? "'" : ""));
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const press = (move: string): void => {
    if (!locked) onInput(move);
  };

  return (
    <div className="flex h-full min-h-0 flex-col" data-testid="cube-table">
      <div className="cw-stage relative min-h-0 flex-1">
        <canvas ref={canvas} className="block touch-none" data-testid="cube-canvas" />
        <button type="button" className="mc-icon-btn absolute right-3 top-3" title={pick({ vi: "Nhìn lại từ góc ban đầu", en: "Back to the first view" })} onClick={() => canvas.current?.dispatchEvent(new MouseEvent("dblclick"))}>
          <RotateCcw size={15} />
        </button>
      </div>

      <div className="cw-pad shrink-0 px-3 pb-3 pt-2" data-testid="cube-pad" data-locked={locked || undefined}>
        {other && pad ? (
          <>
            {other.pads.length > 1 ? (
              <div className="mb-2 flex flex-wrap justify-center gap-1.5">
                {other.pads.map((entry) => (
                  <button key={entry.id} type="button" className="mc-chip px-3 py-1 text-[0.72rem]" data-active={pad.id === entry.id} data-depth={entry.id} onClick={() => setPadId(entry.id)}>
                    {pick(entry.name)}
                  </button>
                ))}
              </div>
            ) : null}
            <div className="mx-auto flex max-w-[46rem] flex-wrap justify-center gap-1.5">
              {pad.keys.map((key) => (
                <button key={key.move} type="button" className="cw-key cw-key-wide" data-move={key.move} data-lit={lit === key.move || undefined} disabled={locked} onClick={() => press(key.move)} title={pick(key.hint)}>
                  <b>{key.label}</b>
                  <small>{pick(key.hint)}</small>
                </button>
              ))}
            </div>
            {otherSpins.length > 0 ? (
              <div className="mx-auto mt-1.5 flex max-w-[44rem] items-center justify-center gap-1.5">
                <span className="mc-display mr-1 text-[0.6rem] uppercase tracking-[0.22em] text-[#8d7d60]">{pick({ vi: "Xoay cả khối", en: "Whole puzzle" })}</span>
                {otherSpins.map((move) => (
                  <button key={move} type="button" className="cw-key cw-key-spin" data-move={move} data-lit={lit === move || undefined} disabled={locked} onClick={() => press(move)}>
                    <b>{move}</b>
                  </button>
                ))}
              </div>
            ) : null}
          </>
        ) : (
          <>
        {choices.length > 1 ? (
          <div className="mb-2 flex flex-wrap justify-center gap-1.5">
            {choices.map((id) => (
              <button key={id} type="button" className="mc-chip px-3 py-1 text-[0.72rem]" data-active={shown === id} data-depth={id} onClick={() => setDepth(id)}>
                {pick(depthName(id))}
              </button>
            ))}
          </div>
        ) : null}
        {shown === "middle" ? (
          <div className="mx-auto grid max-w-[22rem] grid-cols-3 gap-1.5">
            {SLICES.map((slice) => (
              <div key={slice} className="flex flex-col gap-1.5">
                {["", "'"].map((mark) => (
                  <button key={slice + mark} type="button" className="cw-key" data-move={slice + mark} data-lit={lit === slice + mark || undefined} disabled={locked} onClick={() => press(slice + mark)} title={pick(SLICE_NAME[slice])}>
                    <b>{slice + mark}</b>
                    <small>{pick(SLICE_NAME[slice])}</small>
                  </button>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <div className="mx-auto grid max-w-[44rem] grid-cols-6 gap-1.5">
            {SIDES.map((side) => (
              <div key={side} className="flex flex-col gap-1.5">
                {[false, true].map((prime) => {
                  const move = written(side, shown, prime);
                  return (
                    <button key={move} type="button" className="cw-key" data-move={move} data-lit={lit === move || undefined} disabled={locked} onClick={() => press(move)} title={`${pick(SIDE_NAME[side])}${prime ? pick({ vi: ", ngược chiều kim đồng hồ", en: ", anticlockwise" }) : pick({ vi: ", theo chiều kim đồng hồ", en: ", clockwise" })}`}>
                      <b>{move}</b>
                      <small>{pick(SIDE_NAME[side])}</small>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
        <div className="mx-auto mt-1.5 flex max-w-[44rem] items-center justify-center gap-1.5">
          <span className="mc-display mr-1 text-[0.6rem] uppercase tracking-[0.22em] text-[#8d7d60]">{pick({ vi: "Xoay cả khối", en: "Whole cube" })}</span>
          {SPINS.flatMap((spin) => [spin, `${spin}'`]).map((move) => (
            <button key={move} type="button" className="cw-key cw-key-spin" data-move={move} data-lit={lit === move || undefined} disabled={locked} onClick={() => press(move)}>
              <b>{move}</b>
            </button>
          ))}
        </div>
          </>
        )}
      </div>
    </div>
  );
}

/** An algorithm written out, with the turns already made dimmed and the next one marked. */
export function AlgLine({ moves, at, hidden = false, n }: { moves: readonly string[]; at: number; hidden?: boolean; /** The puzzle the moves are of: one that is not a cube may write them its own way. */ n?: number }) {
  if (moves.length === 0) return null;
  const other = n === undefined ? undefined : exoticOf(n);
  return (
    <div className="cw-alg" data-testid="cube-alg">
      {moves.map((move, index) => (
        <span key={`${index}-${move}`} data-done={index < at || undefined} data-next={index === at || undefined}>
          {hidden && index >= at ? "?" : other ? other.written(move) : move}
        </span>
      ))}
    </div>
  );
}

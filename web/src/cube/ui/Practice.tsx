/** The practice room: mix a cube, solve it against the clock, ask the coach when stuck. */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, Lightbulb, RotateCcw, Shuffle } from "lucide-react";

import { audio } from "../../audio/audioManager";
import { useActiveProfile } from "../../core/profileStore";
import type { Reward } from "../../core/progress";
import { pick, useT } from "../../i18n";
import { RewardCard } from "../../ui/RewardCard";
import { finishSolve } from "../awards";
import { hint as coachHint, type CoachStage } from "../coach";
import { centresBuilt, edgesPaired, progress, reduced, type Stage } from "../facts";
import { exoticOf } from "../exotic/registry";
import { apply, isSolved, isSpin, scramble, solvedCube, type Cube } from "../model";
import { PUZZLES, type Puzzle } from "../puzzles";
import { finished, follower, nextQuarter, take, type Follower } from "../play";
import { averageOfFive, clock, sizeRecord, useRecord } from "../store";
import { AlgLine, CubeTable, type TableHandle } from "./CubeTable";

const STAGE_NAME: Record<Stage, { vi: string; en: string }> = {
  start: { vi: "Bắt đầu: tầng trắng", en: "The start: the white layer" },
  cross: { vi: "Đã có chữ thập trắng", en: "White cross done" },
  layer1: { vi: "Đã xong tầng một", en: "First layer done" },
  layer2: { vi: "Đã xong hai tầng", en: "Two layers done" },
  topCross: { vi: "Đã có chữ thập vàng", en: "Yellow cross done" },
  topEdges: { vi: "Cạnh vàng đã khớp", en: "Yellow edges matched" },
  placed: { vi: "Góc vàng đã đúng chỗ", en: "Yellow corners placed" },
  solved: { vi: "Hoàn thành!", en: "Solved!" },
};

export const COACH_NAME: Record<CoachStage, { vi: string; en: string }> = {
  hold: { vi: "Cầm khối cho đúng hướng", en: "Hold the cube the right way" },
  cross: { vi: "Chữ thập trắng", en: "The white cross" },
  flip: { vi: "Lật úp khối: trắng xuống dưới", en: "Turn the cube over: white underneath" },
  corners: { vi: "Góc trắng: bộ tứ thần kỳ", en: "White corners: the magic four" },
  edges: { vi: "Cạnh tầng giữa", en: "Middle-layer edges" },
  topCross: { vi: "Chữ thập vàng", en: "The yellow cross" },
  topEdges: { vi: "Khớp cạnh vàng", en: "Match the yellow edges" },
  place: { vi: "Đặt góc vàng đúng chỗ", en: "Place the yellow corners" },
  twist: { vi: "Xoay góc vàng", en: "Turn the yellow corners" },
  flipParity: { vi: "Lỗi lật cạnh của khối chẵn (4x4, 6x6)", en: "The flipped edge of an even cube (4x4, 6x6)" },
  swapParity: { vi: "Lỗi đổi chỗ hai cạnh của khối chẵn (4x4, 6x6)", en: "The two swapped edges of an even cube (4x4, 6x6)" },
  build: { vi: "Ghép tâm rồi ghép cạnh", en: "Build the centres, then the edges" },
};

/** Where a cube stands, in words: for the practice room and the examinations. */
export function standing(cube: Cube): string {
  const other = exoticOf(cube.n);
  if (other) return pick(other.standing(cube));
  if (isSolved(cube)) return pick(STAGE_NAME.solved);
  if (cube.n >= 4 && !reduced(cube)) {
    return pick({ vi: `Tâm đã ghép: ${centresBuilt(cube)}/6 · Cạnh đã ghép: ${edgesPaired(cube)}/12`, en: `Centres built: ${centresBuilt(cube)}/6 · Edges paired: ${edgesPaired(cube)}/12` });
  }
  return pick(STAGE_NAME[progress(cube).stage]);
}

export function PracticeRoom({ onExit }: { onExit: () => void }) {
  useT();
  const profile = useActiveProfile();
  const record = useRecord(profile.id);
  const [puzzle, setPuzzle] = useState<Puzzle>(() => PUZZLES.find((entry) => entry.id === "3")!);
  const size = puzzle.n;
  const [start, setStart] = useState<Cube>(() => solvedCube(3));
  const [status, setStatus] = useState<"free" | "ready" | "running" | "done">("free");
  const [ms, setMs] = useState(0);
  const [lit, setLit] = useState<string | null>(null);
  const [tip, setTip] = useState<{ stage: CoachStage; moves: readonly string[]; at: number } | null>(null);
  const [where, setWhere] = useState(() => standing(solvedCube(3)));
  const [reward, setReward] = useState<Reward | null>(null);
  const table = useRef<TableHandle | null>(null);
  const run = useRef({ began: 0, hints: 0, path: null as Follower | null, status: "free" as "free" | "ready" | "running" | "done", record: 3 });

  const put = (cube: Cube, next: "free" | "ready"): void => {
    run.current = { ...run.current, began: 0, hints: 0, path: null, status: next };
    setStart(cube);
    setStatus(next);
    setMs(0);
    setLit(null);
    setTip(null);
    setReward(null);
    setWhere(standing(cube));
  };

  const pickPuzzle = (next: Puzzle): void => {
    setPuzzle(next);
    run.current.record = next.record;
    put(solvedCube(next.n), "free");
  };
  const mix = (): void => put(apply(solvedCube(size), scramble(size)), "ready");

  useEffect(() => {
    if (status !== "running") return;
    const timer = window.setInterval(() => setMs(performance.now() - run.current.began), 100);
    return () => window.clearInterval(timer);
  }, [status]);

  const onInput = useCallback((move: string): void => {
    const state = run.current;
    const board = table.current?.board;
    if (!board || state.status === "done" || !board.turn(move)) return;
    if (state.status === "ready" && !isSpin(move)) {
      state.status = "running";
      state.began = performance.now();
      setStatus("running");
    }
    if (state.path) {
      if (!take(state.path, move) || finished(state.path)) {
        state.path = null;
        setTip(null);
        setLit(null);
      } else {
        setLit(nextQuarter(state.path));
        setTip((old) => (old ? { ...old, at: state.path!.at } : old));
      }
    }
    setWhere(standing(board.cube));
    if (state.status === "running" && isSolved(board.cube)) {
      const took = performance.now() - state.began;
      state.status = "done";
      setStatus("done");
      setMs(took);
      audio.play("fanfare", 0.5);
      setReward(finishSolve(state.record, took, state.hints));
    }
  }, []);

  const giveHint = (): void => {
    const state = run.current;
    const board = table.current?.board;
    if (!board || state.status === "done") return;
    const next = coachHint(board.cube);
    if (!next) return;
    state.hints += 1;
    if (next.moves.length === 0) {
      setTip({ stage: next.stage, moves: [], at: 0 });
      return;
    }
    state.path = follower(next.moves.join(" "), board.cube.n);
    setTip({ stage: next.stage, moves: next.moves, at: 0 });
    setLit(nextQuarter(state.path));
  };

  const mine = sizeRecord(record, puzzle.record);
  // The coach knows the cubes (the Mirror cube is one); the other puzzles have their lessons.
  const coached = !exoticOf(size);
  const average = averageOfFive(mine);

  return (
    <div className="flex h-full min-h-0 gap-4 p-4" data-testid="cube-practice" data-status={status}>
      <aside className="mc-slate mc-goldleaf flex w-[23rem] max-w-[40vw] shrink-0 flex-col p-5">
        <button type="button" className="mc-btn mb-3 flex items-center gap-1.5 self-start px-3 py-1.5 text-[0.8rem]" data-testid="practice-exit" onClick={onExit}>
          <ArrowLeft size={14} /> {pick({ vi: "Về sảnh", en: "Back" })}
        </button>
        <h2 className="mc-display text-2xl font-bold text-[#f4e3bd]">{pick({ vi: "Phòng luyện tập", en: "Practice Room" })}</h2>
        <div className="mc-rule my-3" />

        <div className="mb-3 grid grid-cols-3 gap-2" data-testid="practice-sizes">
          {PUZZLES.map((option) => (
            <button key={option.id} type="button" className="mc-chip mc-tab" data-active={puzzle.id === option.id} data-size={option.id} onClick={() => pickPuzzle(option)}>
              {pick(option.name)}
            </button>
          ))}
        </div>

        <div className="mb-3 text-center">
          <div className="cw-clock" data-testid="practice-clock">
            {clock(ms)}
          </div>
          <p className="text-[0.82rem] italic text-[#9c8b6c]" data-testid="practice-where">
            {status === "free" ? pick({ vi: "Xoay thử tự do, hoặc bấm Xáo trộn để tính giờ.", en: "Turn it freely, or press Mix to be timed." }) : status === "ready" ? pick({ vi: "Đồng hồ chạy khi bạn xoay lượt đầu tiên.", en: "The clock starts with your first turn." }) : where}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="mc-btn mc-btn-primary flex items-center justify-center gap-1.5" data-testid="practice-mix" onClick={mix}>
            <Shuffle size={15} /> {pick({ vi: "Xáo trộn", en: "Mix" })}
          </button>
          <button type="button" className="mc-btn flex items-center justify-center gap-1.5" data-testid="practice-hint" disabled={status === "done" || status === "free" || !coached} title={coached ? undefined : pick({ vi: "Khối này học qua các bài trong Trường Rubik", en: "This puzzle is taught by its lessons in the Cube School" })} onClick={giveHint}>
            <Lightbulb size={15} /> {pick({ vi: "Gợi ý", en: "Hint" })}
          </button>
          <button type="button" className="mc-btn col-span-2 flex items-center justify-center gap-1.5 text-[0.8rem]" onClick={() => put(solvedCube(size), "free")} data-testid="practice-fresh">
            <RotateCcw size={14} /> {pick({ vi: "Khối mới chưa xáo", en: "A fresh, solved cube" })}
          </button>
        </div>

        <div className="mc-scroll mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
          {tip ? (
            <div className="mb-3" data-testid="practice-tip" data-stage={tip.stage}>
              <p className="mc-display mb-1.5 text-[0.6rem] uppercase tracking-[0.24em] text-[#a89268]">{pick(COACH_NAME[tip.stage])}</p>
              {puzzle.skin === "mirror" ? (
                <p className="mb-1.5 text-[0.78rem] italic leading-snug text-[#9c8b6c]" data-testid="practice-mirror-note">
                  {pick({ vi: "Ở khối Gương, \"trắng\" là lớp mỏng nhất và \"vàng\" là lớp dày nhất.", en: "On the Mirror cube, \"white\" is the thinnest layer and \"yellow\" the thickest." })}
                </p>
              ) : null}
              {tip.moves.length > 0 ? (
                <AlgLine moves={tip.moves} at={tip.at} />
              ) : (
                <p className="text-[0.9rem] italic leading-snug text-[#c5b28d]">{pick({ vi: "Ở chặng này cô không chỉ từng lượt được. Hãy xem lại các bài Ghép tâm và Ghép cạnh của khối này.", en: "I cannot show single turns at this stage. Look again at the lessons of this cube on building centres and edges." })}</p>
              )}
            </div>
          ) : null}
          {reward ? (
            <div data-testid="practice-done">
              <p className="mb-2 text-center text-[#f4e3bd]">
                {pick({ vi: "Giải xong trong", en: "Solved in" })} <b>{clock(ms)}</b>
                {run.current.hints > 0 ? ` · ${run.current.hints} ${pick({ vi: "gợi ý", en: "hints" })}` : ""}
              </p>
              <RewardCard reward={reward} dark />
            </div>
          ) : null}
          <div className="mt-3 text-[0.86rem] leading-relaxed text-[#c5b28d]" data-testid="practice-record">
            <p className="mc-display mb-1 text-[0.6rem] uppercase tracking-[0.24em] text-[#a89268]">
              {pick({ vi: "Thành tích", en: "Record" })} {pick(puzzle.name)}
            </p>
            <p>
              {pick({ vi: "Số lần giải", en: "Solves" })}: {mine.solves} · {pick({ vi: "không gợi ý", en: "without hints" })}: {mine.clean}
            </p>
            <p>
              {pick({ vi: "Nhanh nhất", en: "Best" })}: {mine.best ? clock(mine.best) : "—"} · {pick({ vi: "Trung bình 5 lần", en: "Average of 5" })}: {average ? clock(average) : "—"}
            </p>
            <p className="mt-1 text-[0.78rem] italic text-[#9c8b6c]">{pick({ vi: "Lần giải có gợi ý vẫn được tính, nhưng không lập kỷ lục.", en: "A solve with hints counts, but sets no record." })}</p>
          </div>
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <CubeTable key={`${puzzle.skin ?? "plain"}-${coached ? "cube" : size}`} skin={puzzle.skin} start={start} onInput={onInput} lit={lit} locked={status === "done"} onReady={(handle) => (table.current = handle)} />
      </main>
    </div>
  );
}

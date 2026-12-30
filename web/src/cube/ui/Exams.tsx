/** The examinations: tasks without hints, then a solve against the clock, and a certificate for those who pass. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Flag, ScrollText } from "lucide-react";

import { audio } from "../../audio/audioManager";
import { speakableName } from "../../core/narration";
import { getActiveProfile, renameProfile, useActiveProfile } from "../../core/profileStore";
import type { Reward } from "../../core/progress";
import { pick, useT } from "../../i18n";
import { RewardCard } from "../../ui/RewardCard";
import { finishExam } from "../awards";
import { EXAMS, gradeFor, sitting, type Exam, type Task } from "../exams";
import { goalMet } from "../lessonKit";
import { apply, isSolved, isSpin, solvedCube, tokens, type Cube } from "../model";
import { finished, follower, take, type Follower } from "../play";
import { clock, useRecord, type Certificate } from "../store";
import { AlgLine, CubeTable, type TableHandle } from "./CubeTable";
import { CertificateCard, GRADE_NAME, GRADE_TINT } from "./Certificate";
import { standing } from "./Practice";

const minutes = (seconds: number): string => (seconds % 60 === 0 ? `${seconds / 60}` : (seconds / 60).toFixed(1));

export function ExamHall({ onOpen, onExit }: { onOpen: (examId: string) => void; onExit: () => void }) {
  useT();
  const profile = useActiveProfile();
  const record = useRecord(profile.id);
  return (
    <div className="flex h-full min-h-0 flex-col items-center p-5" data-testid="cube-exams">
      <div className="mc-slate mc-goldleaf flex min-h-0 w-full max-w-[52rem] flex-1 flex-col p-6">
        <div className="mb-4 flex items-center justify-between">
          <button type="button" className="mc-btn flex items-center gap-1.5 px-3 py-1.5 text-[0.8rem]" data-testid="exams-exit" onClick={onExit}>
            <ArrowLeft size={14} /> {pick({ vi: "Về sảnh", en: "Back" })}
          </button>
          <h1 className="mc-display text-3xl font-bold uppercase tracking-[0.08em] text-[#f4e3bd]">{pick({ vi: "Phòng thi", en: "Examination Hall" })}</h1>
          <span className="w-20" />
        </div>
        <p className="mb-4 text-center text-sm italic text-[#c5b28d]">
          {pick({ vi: "Mỗi kỳ thi gồm vài bài nhỏ, rồi một lần giải tính giờ. Không có gợi ý. Giải càng nhanh, hạng càng cao.", en: "Each examination is a few short tasks, then a timed solve. There are no hints. The faster the solve, the higher the grade." })}
        </p>
        <div className="mc-scroll min-h-0 flex-1 space-y-2 overflow-y-auto pr-2">
          {EXAMS.map((exam) => {
            const held = record.certificates[exam.id];
            return (
              <button key={exam.id} type="button" className="cw-lesson-row" data-exam={exam.id} data-held={held?.grade} onClick={() => onOpen(exam.id)}>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border" style={{ borderColor: held ? GRADE_TINT[held.grade] : "rgba(200,171,116,0.4)", color: held ? GRADE_TINT[held.grade] : "#e8d8b2" }}>
                  <ScrollText size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[1.08rem] text-[#f4e3bd]">{pick(exam.title)}</span>
                  <span className="block text-[0.82rem] italic text-[#9c8b6c]">{pick(exam.about)}</span>
                  <span className="block text-[0.78rem] text-[#b7a88a]">
                    {pick({ vi: "Đồng", en: "Bronze" })} ≤ {minutes(exam.seconds.bronze)}′ · {pick({ vi: "Bạc", en: "Silver" })} ≤ {minutes(exam.seconds.silver)}′ · {pick({ vi: "Vàng", en: "Gold" })} ≤ {minutes(exam.seconds.gold)}′
                  </span>
                </span>
                <span className="shrink-0 text-right text-[0.82rem]" style={{ color: held ? GRADE_TINT[held.grade] : "#7d6f57" }}>
                  {held ? `${pick(GRADE_NAME[held.grade])} · ${clock(held.ms)}` : pick({ vi: "Chưa thi đỗ", en: "Not passed yet" })}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

type Phase = { kind: "brief" } | { kind: "task"; at: number } | { kind: "solve" } | { kind: "result"; certificate: Certificate | null; reward: Reward; why: "passed" | "slips" | "slow" | "left" };

export function ExamRoom({ exam, onExit }: { exam: Exam; onExit: () => void }) {
  useT();
  const paper = useMemo(() => sitting(exam), [exam]);
  const candidate = useActiveProfile();
  // A certificate should carry a name, not the word every new player starts with.
  const [name, setName] = useState(() => (speakableName(candidate.name) ? candidate.name : ""));
  const [phase, setPhase] = useState<Phase>({ kind: "brief" });
  const [start, setStart] = useState<Cube>(() => solvedCube(exam.size));
  const [slips, setSlips] = useState(0);
  const [at, setAt] = useState(0);
  const [used, setUsed] = useState(0);
  const [ms, setMs] = useState(0);
  const [where, setWhere] = useState("");
  const [running, setRunning] = useState(false);
  const table = useRef<TableHandle | null>(null);
  const run = useRef({ phase: { kind: "brief" } as Phase, follow: null as Follower | null, begin: solvedCube(exam.size), target: solvedCube(exam.size), used: 0, slips: 0, began: 0, over: false });

  const finish = useCallback(
    (why: "passed" | "slips" | "slow" | "left", took = 0): void => {
      const state = run.current;
      if (state.over) return;
      state.over = true;
      setRunning(false);
      const grade = why === "passed" ? gradeFor(exam, took) : null;
      const certificate: Certificate | null = grade ? { exam: exam.id, grade, ms: took, date: new Date().toISOString(), name: getActiveProfile().name } : null;
      const reward = finishExam(certificate);
      audio.play(certificate ? "fanfare" : "check", 0.5);
      const next: Phase = { kind: "result", certificate, reward, why: certificate ? "passed" : why === "passed" ? "slow" : why };
      state.phase = next;
      setPhase(next);
    },
    [exam],
  );

  const open = useCallback(
    (next: Phase): void => {
      const state = run.current;
      state.phase = next;
      state.used = 0;
      setUsed(0);
      setAt(0);
      if (next.kind === "task") {
        const task = paper.tasks[next.at] as Exclude<Task, { kind: "solve" }>;
        state.begin = apply(solvedCube(exam.size), task.setup);
        state.target = apply(state.begin, task.alg);
        state.follow = task.kind === "perform" ? follower(task.alg, exam.size) : null;
        setStart(state.begin);
      } else if (next.kind === "solve") {
        state.begin = apply(solvedCube(exam.size), paper.mix);
        state.follow = null;
        state.began = 0;
        setMs(0);
        setStart(state.begin);
        setWhere(standing(state.begin));
      }
      setPhase(next);
    },
    [exam, paper],
  );

  /** A wrong attempt: the task starts again, and too many of them end the examination. */
  const slip = useCallback((): void => {
    const state = run.current;
    state.slips += 1;
    setSlips(state.slips);
    audio.blip("deny");
    if (state.slips > exam.slips) return finish("slips");
    if (state.phase.kind === "task") {
      const task = paper.tasks[state.phase.at];
      state.used = 0;
      setUsed(0);
      setAt(0);
      if (task.kind === "perform") state.follow = follower(task.alg, exam.size);
      table.current?.board.setCube(state.begin);
    }
  }, [exam, paper, finish]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      const took = performance.now() - run.current.began;
      setMs(took);
      // Past the pass mark there is nothing left to win.
      if (took > exam.seconds.bronze * 1000) finish("slow", took);
    }, 100);
    return () => window.clearInterval(timer);
  }, [running, exam, finish]);

  const onInput = useCallback(
    (move: string): void => {
      const state = run.current;
      const board = table.current?.board;
      const now = state.phase;
      if (!board || state.over) return;
      const next = (): void => {
        audio.play("check", 0.35);
        const following = now.kind === "task" && now.at + 1 < paper.tasks.length ? ({ kind: "task", at: now.at + 1 } as Phase) : ({ kind: "solve" } as Phase);
        void board.settled().then(() => window.setTimeout(() => !state.over && open(following), 700));
      };
      if (now.kind === "task") {
        const task = paper.tasks[now.at];
        if (task.kind === "perform" && state.follow) {
          if (!take(state.follow, move)) {
            board.refuse(move);
            return slip();
          }
          board.turn(move);
          setAt(state.follow.at);
          if (finished(state.follow)) {
            state.follow = null;
            next();
          }
          return;
        }
        if (task.kind !== "case" || state.used < 0 || !board.turn(move)) return;
        if (!isSpin(move)) state.used += 1;
        setUsed(state.used);
        if (goalMet(task.goal, board.cube, state.target)) {
          state.used = -1; // done: further turns are ignored until the next task is on the table
          return next();
        }
        // Counted in quarter turns: a half turn written in the task's own way is two of them.
        if (state.used >= task.within * 2) slip();
        return;
      }
      if (now.kind !== "solve" || !board.turn(move)) return;
      if (state.began === 0 && !isSpin(move)) {
        state.began = performance.now();
        setRunning(true);
      }
      setWhere(standing(board.cube));
      if (state.began > 0 && isSolved(board.cube)) finish("passed", performance.now() - state.began);
    },
    [paper, open, slip, finish],
  );

  const task = phase.kind === "task" ? paper.tasks[phase.at] : phase.kind === "solve" ? exam.solve : null;
  const total = paper.tasks.length + 1;
  const number = phase.kind === "task" ? phase.at + 1 : total;

  return (
    <div className="flex h-full min-h-0 gap-4 p-4" data-testid="cube-exam" data-exam={exam.id} data-phase={phase.kind} data-task={phase.kind === "task" ? phase.at + 1 : undefined}>
      <aside className="mc-slate mc-goldleaf flex w-[25rem] max-w-[42vw] shrink-0 flex-col p-5">
        <div className="mb-3 flex items-center justify-between">
          <button type="button" className="mc-btn flex items-center gap-1.5 px-3 py-1.5 text-[0.8rem]" data-testid="exam-exit" onClick={() => (phase.kind === "brief" || phase.kind === "result" ? onExit() : finish("left"))}>
            {phase.kind === "brief" || phase.kind === "result" ? <ArrowLeft size={14} /> : <Flag size={14} />}
            {phase.kind === "brief" || phase.kind === "result" ? pick({ vi: "Về phòng thi", en: "Back" }) : pick({ vi: "Bỏ thi", en: "Give up" })}
          </button>
          {phase.kind === "task" || phase.kind === "solve" ? (
            <span className="text-[0.82rem] text-[#b7a88a]" data-testid="exam-slips">
              {pick({ vi: "Lỗi", en: "Slips" })}: {slips}/{exam.slips}
            </span>
          ) : null}
        </div>
        <h2 className="mc-display text-2xl font-bold text-[#f4e3bd]">{pick(exam.title)}</h2>
        <div className="mc-rule my-3" />

        <div className="mc-scroll min-h-0 flex-1 overflow-y-auto pr-1">
          {phase.kind === "brief" ? (
            <div className="space-y-3 text-[1rem] leading-relaxed text-[#e8d8b2]">
              <p>{pick(exam.about)}.</p>
              <ul className="list-disc space-y-1.5 pl-5 text-[0.95rem] text-[#c5b28d]">
                <li>{pick({ vi: `${paper.tasks.length} bài nhỏ, rồi một lần giải tính giờ.`, en: `${paper.tasks.length} short tasks, then one timed solve.` })}</li>
                <li>{pick({ vi: "Không có gợi ý, không có lượt nào sáng lên.", en: "No hints, and no turn lights up." })}</li>
                <li>{pick({ vi: `Được làm sai tối đa ${exam.slips} lần ở các bài nhỏ.`, en: `Up to ${exam.slips} wrong attempts are allowed in the tasks.` })}</li>
                <li>
                  {pick({ vi: "Hạng theo thời gian giải", en: "The grade goes by the time of the solve" })}: {pick({ vi: "Vàng", en: "gold" })} ≤ {minutes(exam.seconds.gold)}′, {pick({ vi: "Bạc", en: "silver" })} ≤ {minutes(exam.seconds.silver)}′, {pick({ vi: "Đồng", en: "bronze" })} ≤ {minutes(exam.seconds.bronze)}′.
                </li>
              </ul>
              <label className="block text-[0.9rem] text-[#c5b28d]">
                {pick({ vi: "Tên ghi trên chứng chỉ", en: "The name to write on the certificate" })}
                <input className="mc-input mt-1 w-full" maxLength={20} value={name} data-testid="exam-name" onChange={(event) => setName(event.target.value)} />
              </label>
              <button
                type="button"
                className="mc-btn mc-btn-primary mt-2 w-full"
                data-testid="exam-begin"
                onClick={() => {
                  if (name.trim() && name.trim() !== candidate.name) renameProfile(candidate.id, name);
                  open(paper.tasks.length > 0 ? { kind: "task", at: 0 } : { kind: "solve" });
                }}
              >
                {pick({ vi: "Bắt đầu thi", en: "Begin" })}
              </button>
            </div>
          ) : null}

          {task && phase.kind !== "result" ? (
            <div>
              <p className="mc-display text-[0.62rem] uppercase tracking-[0.28em] text-[#a89268]">
                {pick({ vi: "Bài", en: "Task" })} {number}/{total}
              </p>
              <p className="mt-2 text-[1.08rem] leading-relaxed text-[#f1e4c6]" data-testid="exam-say">
                {pick(task.say)}
              </p>
              {task.kind === "perform" ? (
                <div className="mt-4">
                  <AlgLine moves={tokens(task.alg)} at={at} n={exam.size} />
                </div>
              ) : null}
              {task.kind === "case" ? (
                <p className="mt-4 text-[0.9rem] text-[#c5b28d]" data-testid="exam-turns">
                  {pick({ vi: "Số lượt xoay đã dùng", en: "Turns used" })}: {Math.max(0, used)}/{task.within * 2}
                </p>
              ) : null}
              {task.kind === "solve" ? (
                <div className="mt-4 text-center">
                  <div className="cw-clock" data-testid="exam-clock">
                    {clock(ms)}
                  </div>
                  <p className="text-[0.82rem] italic text-[#9c8b6c]">{where}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {phase.kind === "result" ? (
            <div data-testid="exam-result" data-passed={phase.certificate ? "yes" : "no"} data-why={phase.why}>
              {phase.certificate ? (
                <>
                  <p className="mb-3 text-center text-lg text-[#f4e3bd]">
                    {pick({ vi: "Chúc mừng! Bạn đã thi đỗ", en: "Congratulations! You passed with" })} <b style={{ color: GRADE_TINT[phase.certificate.grade] }}>{pick(GRADE_NAME[phase.certificate.grade])}</b>.
                  </p>
                  <CertificateCard certificate={phase.certificate} />
                </>
              ) : (
                <p className="mb-3 text-[1.02rem] leading-relaxed text-[#e8d8b2]">
                  {phase.why === "slips"
                    ? pick({ vi: "Lần này có hơi nhiều lỗi ở các bài nhỏ. Hãy ôn lại bài học rồi thi lại nhé!", en: "There were a few too many slips in the tasks this time. Go over the lessons and try again!" })
                    : phase.why === "slow"
                      ? pick({ vi: "Hết giờ mất rồi. Luyện thêm trong phòng luyện tập rồi quay lại nhé!", en: "Time ran out. Practise a little more and come back!" })
                      : pick({ vi: "Bạn đã dừng bài thi. Khi nào sẵn sàng thì thi lại nhé!", en: "You stopped the examination. Come back when you are ready!" })}
                </p>
              )}
              <div className="mt-3">
                <RewardCard reward={phase.reward} dark />
              </div>
            </div>
          ) : null}
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <CubeTable start={start} onInput={onInput} lit={null} locked={phase.kind === "brief" || phase.kind === "result"} onReady={(handle) => (table.current = handle)} />
      </main>
    </div>
  );
}

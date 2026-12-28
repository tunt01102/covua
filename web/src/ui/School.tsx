import { useCallback, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { ArrowLeft, Check, ChevronRight, Lightbulb, RotateCcw, Star, X } from "lucide-react";
import { audio } from "../audio/audioManager";
import type { GameController } from "../core/gameController";
import { CHAPTERS, LESSONS, LESSON_IDS, lessonsIn, meetsGoal, stepPositions, type Lesson } from "../core/lessons";
import { getActiveProfile, saveProfile, useActiveProfile } from "../core/profileStore";
import { recordLesson, starsFor, type Reward } from "../core/progress";
import type { GameSnapshot, PieceKind, SquareId } from "../core/types";
import { getLang, pick, useT } from "../i18n";
import type { SceneEngine } from "../scene/sceneEngine";
import { RewardCard } from "./RewardCard";

const L = (en: string, vi: string): string => (getLang() === "vi" ? vi : en);

function Stars({ count, size = 14 }: { count: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" aria-label={`${count}/3`}>
      {[1, 2, 3].map((n) => (
        <Star key={n} size={size} fill={n <= count ? "#f0d36a" : "none"} color={n <= count ? "#f0d36a" : "#7d725f"} />
      ))}
    </span>
  );
}

/** The school hall: every chapter and lesson, with the stars earned so far. */
export function SchoolPicker({ onPick, onClose }: { onPick: (lesson: Lesson) => void; onClose: () => void }) {
  useT();
  const profile = useActiveProfile();
  const done = LESSON_IDS.filter((id) => (profile.lessons[id] ?? 0) > 0).length;
  // The first lesson not yet finished is the one to do next.
  const upNext = LESSONS.find((lesson) => !(profile.lessons[lesson.id] > 0))?.id ?? null;
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/60 px-4 py-6 backdrop-blur-[2px]" data-testid="school">
      <div className="mc-slate mc-goldleaf mc-rise flex max-h-full w-full max-w-3xl flex-col p-5 sm:p-6">
        <div className="mb-1 flex shrink-0 items-center justify-between">
          <h2 className="mc-display text-lg tracking-[0.14em] text-[#f2e2bd]">{L("CHESS SCHOOL", "TRƯỜNG CỜ")}</h2>
          <button type="button" className="mc-chip px-2 py-1.5" onClick={onClose} aria-label={L("Close", "Đóng")} data-testid="school-close">
            <X size={14} />
          </button>
        </div>
        <p className="mb-4 shrink-0 text-sm italic text-[#b7a88a]">
          {L(
            `Learn chess step by step, from how each piece moves to your first checkmates. ${profile.name} has finished ${done} of ${LESSON_IDS.length} lessons.`,
            `Tự học cờ vua từng bước, từ cách đi của mỗi quân tới những nước chiếu hết đầu tiên. ${profile.name} đã học xong ${done}/${LESSON_IDS.length} bài.`,
          )}
        </p>
        <div className="mc-scroll -mr-2 min-h-0 flex-auto space-y-5 overflow-y-auto pr-2">
          {CHAPTERS.map((chapter, index) => (
            <section key={chapter.id}>
              <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">
                {L("CHAPTER", "CHƯƠNG")} {index + 1} · {pick(chapter.title).toUpperCase()}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {lessonsIn(chapter.id).map((lesson) => {
                  const stars = profile.lessons[lesson.id] ?? 0;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      className="mc-chip flex items-center justify-between gap-3 px-3 py-2.5 text-left normal-case tracking-normal"
                      data-active={lesson.id === upNext}
                      data-testid={`lesson-${lesson.id}`}
                      onClick={() => onPick(lesson)}
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold">{pick(lesson.title)}</span>
                        <span className="block text-xs italic opacity-80">{pick(lesson.about)}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {stars > 0 ? <Stars count={stars} /> : lesson.id === upNext ? <span className="text-[0.65rem]">{L("START HERE", "HỌC TIẾP")}</span> : null}
                        <ChevronRight size={14} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

type Stage = "playing" | "correct" | "wrong" | "done";

/** True when replaying `moves` from `fen` is legal and lands exactly on `endFen`. */
export function playedFrom(fen: string, moves: readonly { from: string; to: string; promotion: string | null }[], endFen: string): boolean {
  try {
    const chess = new Chess(fen);
    for (const move of moves) chess.move({ from: move.from, to: move.to, promotion: move.promotion ?? undefined });
    return chess.fen() === endFen;
  } catch {
    return false;
  }
}

interface LessonRunnerProps {
  lesson: Lesson;
  controller: GameController;
  engine: SceneEngine | null;
  snapshot: GameSnapshot;
  /** A capture cutscene is on stage: hold the panel still until it ends. */
  duelOn: boolean;
  onExit: () => void;
  onPick: (lesson: Lesson) => void;
}

/**
 * Runs one lesson on the real 3D board. Each step sets a position; the learner
 * (always White) moves; the move is checked against the step's goal. A wrong
 * move just resets the step - nothing is lost but a star.
 */
export function LessonRunner({ lesson, controller, engine, snapshot, duelOn, onExit, onPick }: LessonRunnerProps) {
  useT();
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>("playing");
  const [reward, setReward] = useState<Reward | null>(null);
  const [stars, setStars] = useState(0);
  const slips = useRef({ mistakes: 0, hints: 0, hintedStep: -1 });
  /** Position the current step started from, and how many moves were on the ledger then. */
  const stepFen = useRef("");
  const baseline = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const step = lesson.steps[index];

  const later = useCallback((task: () => void, ms: number) => {
    timers.current.push(setTimeout(task, ms));
  }, []);

  const setUp = useCallback(
    (stepIndex: number, restart: boolean) => {
      // Where this step is meant to start, worked out from the lesson itself -
      // never from whatever happens to be on the board.
      const fen = stepPositions(lesson)[stepIndex];
      const live = controller.getSnapshot();
      stepFen.current = fen;
      if (!restart && live.fen === fen) {
        // Carries straight on from the scripted reply: leave the board alone.
        baseline.current = live.moves.length;
      } else {
        baseline.current = 0;
        controller.start({ mode: "hotseat", difficulty: "medium", playerColor: "w", clockMinutes: null, fen });
      }
      engine?.setInteractive(true);
      engine?.showHint([]);
      setStage("playing");
    },
    [controller, engine, lesson],
  );

  // Start (or restart) the lesson whenever a different one is picked.
  useEffect(() => {
    slips.current = { mistakes: 0, hints: 0, hintedStep: -1 };
    setIndex(0);
    setReward(null);
    engine?.setRotateBoard(false);
    engine?.setCameraPreset("white");
    setUp(0, true);
    const pending = timers.current;
    return () => {
      for (const timer of pending) clearTimeout(timer);
      pending.length = 0;
    };
  }, [lesson, engine, setUp]);

  // The board only takes clicks while a move is being asked for. A lesson is a
  // two-sided board underneath, so without this a child could move a black
  // piece while the scripted reply is on its way.
  useEffect(() => {
    engine?.setInteractive(stage === "playing");
  }, [engine, stage]);

  const finish = useCallback(() => {
    const earned = starsFor(slips.current.mistakes, slips.current.hints);
    const result = recordLesson(getActiveProfile(), lesson.id, earned, LESSON_IDS);
    saveProfile(result.profile);
    setStars(earned);
    setReward(result);
    setStage("done");
    audio.play("fanfare", 0.5);
  }, [lesson.id]);

  // Judge the learner's move once the board has come to rest.
  useEffect(() => {
    if (stage !== "playing" || snapshot.busy || duelOn) return;
    if (snapshot.moves.length <= baseline.current) return;
    const last = snapshot.moves[snapshot.moves.length - 1];
    if (last.color !== "w") return;
    // Only judge moves that really were played from this step's position. The
    // snapshot can still be the previous lesson's for a render after a new
    // step is set up, and judging that would charge a mistake nobody made.
    if (!playedFrom(stepFen.current, snapshot.moves.slice(baseline.current), snapshot.fen)) return;
    baseline.current = snapshot.moves.length;
    const right = meetsGoal(stepFen.current, step.goal, last.from, last.to, last.promotion);
    engine?.showHint([]);
    if (!right) {
      slips.current.mistakes += 1;
      setStage("wrong");
      audio.blip("deny");
      later(() => setUp(index, true), 1500);
      return;
    }
    setStage("correct");
    audio.play("check", 0.35);
    const reply = step.reply;
    if (reply) {
      later(() => {
        void controller.applyRemoteMove(reply.slice(0, 2) as SquareId, reply.slice(2, 4) as SquareId, (reply[4] as PieceKind) ?? undefined);
      }, 700);
    }
  }, [snapshot.moves, snapshot.busy, duelOn, stage, step, index, engine, controller, later, setUp]);

  const advance = useCallback(() => {
    if (index + 1 >= lesson.steps.length) {
      finish();
      return;
    }
    setIndex(index + 1);
    setUp(index + 1, false);
  }, [index, lesson.steps.length, finish, setUp]);

  const showHint = (): void => {
    if (slips.current.hintedStep !== index) {
      slips.current.hintedStep = index;
      slips.current.hints += 1;
    }
    engine?.showHint(step.hint.slice(0, 2) as SquareId[]);
    audio.blip("press");
  };

  const lessonAt = LESSONS.findIndex((entry) => entry.id === lesson.id);
  const nextLesson = LESSONS[lessonAt + 1] ?? null;
  const chapter = CHAPTERS.find((entry) => entry.id === lesson.chapter);
  // Wait for the scripted reply to finish before offering "Continue".
  const replyPending = stage === "correct" && Boolean(step.reply) && (snapshot.busy || snapshot.moves.length <= baseline.current);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-start p-3 sm:p-4" data-testid="lesson-panel" data-stage={stage}>
      <div className="mc-slate mc-goldleaf mc-rise pointer-events-auto w-full max-w-sm p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="mc-display text-[0.6rem] tracking-[0.28em] text-[#a89268]">{chapter ? pick(chapter.title).toUpperCase() : ""}</p>
            <h2 className="mc-display text-base tracking-[0.08em] text-[#f2e2bd]">{pick(lesson.title)}</h2>
          </div>
          <button type="button" className="mc-chip px-2 py-1.5" onClick={onExit} aria-label={L("Leave the lesson", "Thoát bài học")} data-testid="lesson-exit">
            <ArrowLeft size={14} />
          </button>
        </div>

        {stage === "done" && reward ? (
          <div className="mt-3 space-y-3 text-center" data-testid="lesson-done">
            <p className="mc-display text-sm tracking-[0.12em] text-[#f0d36a]">{L("LESSON COMPLETE!", "HOÀN THÀNH BÀI HỌC!")}</p>
            <Stars count={stars} size={30} />
            <p className="text-xs italic text-[#b7a88a]">
              {stars === 3
                ? L("Perfect: no mistakes and no hints.", "Tuyệt vời: không sai và không cần gợi ý.")
                : L("Play it again without mistakes or hints to earn all three stars.", "Học lại mà không sai, không dùng gợi ý để đạt đủ ba sao.")}
            </p>
            <RewardCard reward={reward} dark />
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="mc-btn" onClick={onExit} data-testid="lesson-back">
                {L("All lessons", "Danh sách bài")}
              </button>
              {nextLesson ? (
                <button type="button" className="mc-btn mc-btn-primary" onClick={() => onPick(nextLesson)} data-testid="lesson-next">
                  {L("Next lesson", "Bài tiếp theo")}
                </button>
              ) : (
                <button type="button" className="mc-btn mc-btn-primary" onClick={() => onPick(lesson)}>
                  {L("Play again", "Học lại")}
                </button>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="mt-2 flex gap-1.5" aria-hidden="true">
              {lesson.steps.map((_, i) => (
                <span key={i} className="h-1.5 flex-1 rounded-full" style={{ background: i < index ? "#c9983a" : i === index ? "#f0d36a" : "rgba(255,255,255,0.14)" }} />
              ))}
            </div>
            <p className="mt-3 text-[0.95rem] leading-relaxed text-[#eadbb8]" data-testid="lesson-text">
              {pick(step.say)}
            </p>
            <p
              className="mt-2 min-h-[1.5rem] text-sm font-semibold"
              style={{ color: stage === "correct" ? "#8fd6a0" : stage === "wrong" ? "#f09a7a" : "#b7a88a" }}
              data-testid="lesson-status"
            >
              {stage === "correct" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check size={15} /> {L("Correct! Well done.", "Đúng rồi! Giỏi lắm.")}
                </span>
              ) : stage === "wrong" ? (
                L("Not quite. Let's put it back and try again.", "Chưa đúng. Xếp lại quân rồi thử lại nhé.")
              ) : (
                L("Your move: click a piece, then the square to move it to.", "Đến lượt bạn: bấm vào quân cờ, rồi bấm vào ô muốn đi.")
              )}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {stage === "correct" ? (
                <button type="button" className="mc-btn mc-btn-primary col-span-2 flex items-center justify-center gap-2" disabled={replyPending} onClick={advance} data-testid="lesson-continue">
                  {index + 1 >= lesson.steps.length ? L("Finish", "Hoàn thành") : L("Continue", "Tiếp tục")} <ChevronRight size={15} />
                </button>
              ) : (
                <>
                  <button type="button" className="mc-btn flex items-center justify-center gap-2" disabled={stage !== "playing"} onClick={showHint} data-testid="lesson-hint">
                    <Lightbulb size={15} /> {L("Hint", "Gợi ý")}
                  </button>
                  <button type="button" className="mc-btn flex items-center justify-center gap-2" disabled={stage !== "playing"} onClick={() => setUp(index, true)} data-testid="lesson-reset">
                    <RotateCcw size={15} /> {L("Reset", "Xếp lại")}
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

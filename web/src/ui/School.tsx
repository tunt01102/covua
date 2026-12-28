import { useCallback, useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { ArrowLeft, Check, ChevronRight, Lightbulb, RotateCcw, Star, Volume2, VolumeX, X } from "lucide-react";
import { audio } from "../audio/audioManager";
import { narrator, useNarrator, warmNameVoice } from "../audio/narrator";
import type { GameController } from "../core/gameController";
import { CHAPTERS, LESSONS, LESSON_IDS, LEVELS, lessonsIn, meetsGoal, stepPositions, type Lesson } from "../core/lessons";
import { PRAISES, RETRIES, introId, reactionText, rotate, speakableName, stepId, type ReactionId } from "../core/narration";
import { getActiveProfile, renameProfile, saveProfile, useActiveProfile } from "../core/profileStore";
import { recordLesson, starsFor, type Reward } from "../core/progress";
import type { GameSnapshot, PieceKind, SquareId } from "../core/types";
import { getLang, pick, useLang, useT } from "../i18n";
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

/** Switches the teacher's voice on and off. */
function VoiceToggle() {
  const { enabled } = useNarrator();
  return (
    <button
      type="button"
      className="mc-chip px-2 py-1.5"
      role="switch"
      aria-checked={enabled}
      aria-label={L("Teacher's voice", "Giọng cô giáo")}
      title={enabled ? L("Teacher's voice: on", "Giọng cô giáo: bật") : L("Teacher's voice: off", "Giọng cô giáo: tắt")}
      onClick={() => narrator.setEnabled(!enabled)}
      data-testid="voice-toggle"
    >
      {enabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
    </button>
  );
}

/** Profiles the hall has already welcomed since the app started: one greeting each, not one per visit. */
const welcomed = new Set<string>();

/** Asks a learner who still has the placeholder name what to call them, so the teacher can say it. */
function NamePrompt({ profileId }: { profileId: string }) {
  const [draft, setDraft] = useState("");
  return (
    <form
      className="mb-4 flex shrink-0 flex-wrap items-center gap-2 text-sm text-[#eadbb8]"
      onSubmit={(event) => {
        event.preventDefault();
        if (!speakableName(draft)) return;
        renameProfile(profileId, draft);
      }}
      data-testid="school-name-form"
    >
      <label htmlFor="school-name">{L("What is your name? The teacher will call you by it.", "Bạn tên là gì? Cô giáo sẽ gọi tên bạn khi dạy.")}</label>
      <input
        id="school-name"
        className="mc-chip min-w-0 flex-1 px-3 py-1.5 normal-case tracking-normal"
        maxLength={20}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        placeholder={L("Your name", "Tên của bạn")}
        data-testid="school-name-input"
      />
      <button type="submit" className="mc-chip px-3 py-1.5" disabled={!speakableName(draft)} data-testid="school-name-save">
        {L("Save", "Lưu")}
      </button>
    </form>
  );
}

/** The school hall: every chapter and lesson, with the stars earned so far. */
export function SchoolPicker({ onPick, onClose }: { onPick: (lesson: Lesson) => void; onClose: () => void }) {
  useT();
  const [lang] = useLang();
  const profile = useActiveProfile();
  // Welcome the learner by name, and get the lines with their name in them
  // ready while they choose a lesson.
  useEffect(() => {
    warmNameVoice();
    const key = `${profile.id}:${profile.name}:${lang}`;
    if (welcomed.has(key)) return;
    welcomed.add(key);
    void narrator.say([{ reaction: "hall" }]);
  }, [profile.id, profile.name, lang]);
  const done = LESSON_IDS.filter((id) => (profile.lessons[id] ?? 0) > 0).length;
  // The first lesson not yet finished is the one to do next.
  const upNext = LESSONS.find((lesson) => !(profile.lessons[lesson.id] > 0))?.id ?? null;
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/60 px-4 py-6 backdrop-blur-[2px]" data-testid="school">
      <div className="mc-slate mc-goldleaf mc-rise flex max-h-full w-full max-w-3xl flex-col p-5 sm:p-6">
        <div className="mb-1 flex shrink-0 items-center justify-between">
          <h2 className="mc-display text-lg tracking-[0.14em] text-[#f2e2bd]">{L("CHESS SCHOOL", "TRƯỜNG CỜ")}</h2>
          <span className="flex items-center gap-2">
            <VoiceToggle />
            <button
              type="button"
              className="mc-chip px-2 py-1.5"
              onClick={() => {
                narrator.stop();
                onClose();
              }}
              aria-label={L("Close", "Đóng")}
              data-testid="school-close"
            >
              <X size={14} />
            </button>
          </span>
        </div>
        <p className="mb-4 shrink-0 text-sm italic text-[#b7a88a]">
          {L(
            `Learn chess step by step, from how each piece moves to openings, attack, defence and endgames. ${profile.name} has finished ${done} of ${LESSON_IDS.length} lessons.`,
            `Tự học cờ vua từng bước, từ cách đi của mỗi quân tới khai cuộc, tấn công, phòng thủ và tàn cuộc. ${profile.name} đã học xong ${done}/${LESSON_IDS.length} bài.`,
          )}
        </p>
        {speakableName(profile.name) ? null : <NamePrompt profileId={profile.id} />}
        <div className="mc-scroll -mr-2 min-h-0 flex-auto space-y-5 overflow-y-auto pr-2">
          {LEVELS.map((level) => {
            const ids = LESSONS.filter((lesson) => CHAPTERS.find((chapter) => chapter.id === lesson.chapter)?.level === level.id).map((lesson) => lesson.id);
            const finished = ids.filter((id) => (profile.lessons[id] ?? 0) > 0).length;
            return (
              <div key={level.id} className="space-y-4" data-testid={`level-${level.id}`}>
                <div className="flex items-baseline justify-between gap-3 border-b border-[#8a652255] pb-1.5">
                  <span>
                    <span className="mc-display text-sm tracking-[0.2em] text-[#f2e2bd]">{pick(level.title).toUpperCase()}</span>
                    <span className="ml-2 text-xs italic text-[#9c8b6c]">{pick(level.about)}</span>
                  </span>
                  <span className="mc-display shrink-0 text-[0.65rem] tracking-[0.14em] text-[#c8ab74]" data-testid={`level-${level.id}-count`}>
                    {finished}/{ids.length}
                  </span>
                </div>
              {CHAPTERS.filter((chapter) => chapter.level === level.id).map((chapter) => (
            <section key={chapter.id}>
              <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">
                {L("CHAPTER", "CHƯƠNG")} {CHAPTERS.indexOf(chapter) + 1} · {pick(chapter.title).toUpperCase()}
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
            );
          })}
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
  const [lang] = useLang();
  const profile = useActiveProfile();
  const voice = useNarrator();
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState<Stage>("playing");
  /** Which praise or "try again" line the teacher is on: shown and spoken, and never the same twice running. */
  const [remark, setRemark] = useState<ReactionId>("praise1");
  const remarks = useRef({ praise: 0, retry: 0 });
  const [reward, setReward] = useState<Reward | null>(null);
  const [stars, setStars] = useState(0);
  const slips = useRef({ mistakes: 0, hints: 0, hintedStep: -1 });
  /** Position the current step started from, and how many moves were on the ledger then. */
  const stepFen = useRef("");
  const baseline = useRef(0);
  /**
   * The board shown has been seen at the step's starting point. Until then the
   * snapshot may still be the previous lesson's, and when two lessons start
   * from the same position (the openings all do) its moves replay perfectly
   * from this step's position - so replaying them is not proof enough.
   */
  const armed = useRef(false);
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
      armed.current = false;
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
    warmNameVoice();
    const pending = timers.current;
    return () => {
      for (const timer of pending) clearTimeout(timer);
      pending.length = 0;
      narrator.stop();
    };
  }, [lesson, engine, setUp]);

  // The teacher greets the learner by name, introduces the lesson and reads
  // the first task. Said again from the top if the language is switched.
  const spokenFor = useRef<Lesson | null>(null);
  const position = useRef({ index: 0, stage: "playing" as Stage });
  position.current = { index, stage };
  useEffect(() => {
    if (spokenFor.current !== lesson) {
      spokenFor.current = lesson;
      void narrator.say([{ reaction: "hello" }, { clip: introId(lesson.id) }, { clip: stepId(lesson.id, 0) }]);
      return;
    }
    // Same lesson, new language: read the task in hand again.
    const at = position.current;
    if (at.stage === "done") narrator.stop();
    else void narrator.say([{ clip: stepId(lesson.id, at.index) }]);
  }, [lesson, lang]);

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
    const last = LESSON_IDS[LESSON_IDS.length - 1] === lesson.id;
    // Let the fanfare ring first, then congratulate and say goodbye by name.
    void narrator.say([{ reaction: "done" }, { reaction: earned === 3 ? "stars3" : "starsLess" }, { reaction: last ? "byeLast" : "bye" }], { delayMs: 1100 });
  }, [lesson.id]);

  // Judge the learner's move once the board has come to rest.
  useEffect(() => {
    if (stage !== "playing" || snapshot.busy || duelOn) return;
    if (snapshot.moves.length <= baseline.current) {
      armed.current = true;
      return;
    }
    if (!armed.current) return;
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
      const retry = rotate(RETRIES, remarks.current.retry++);
      setRemark(retry);
      setStage("wrong");
      audio.blip("deny");
      void narrator.say([{ reaction: retry }]);
      later(() => setUp(index, true), 1500);
      return;
    }
    const praise = rotate(PRAISES, remarks.current.praise++);
    setRemark(praise);
    setStage("correct");
    audio.play("check", 0.35);
    void narrator.say([{ reaction: praise }]);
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
    void narrator.say([{ clip: stepId(lesson.id, index + 1) }]);
  }, [index, lesson.id, lesson.steps.length, finish, setUp]);

  const showHint = (): void => {
    if (slips.current.hintedStep !== index) {
      slips.current.hintedStep = index;
      slips.current.hints += 1;
    }
    engine?.showHint(step.hint.slice(0, 2) as SquareId[]);
    audio.blip("press");
    void narrator.say([{ reaction: "hint" }]);
  };

  /** Reads the current task again (with the lesson's opening words on the first step). */
  const sayAgain = (): void => {
    void narrator.say(index === 0 ? [{ clip: introId(lesson.id) }, { clip: stepId(lesson.id, 0) }] : [{ clip: stepId(lesson.id, index) }]);
  };

  const lessonAt = LESSONS.findIndex((entry) => entry.id === lesson.id);
  const nextLesson = LESSONS[lessonAt + 1] ?? null;
  const chapter = CHAPTERS.find((entry) => entry.id === lesson.chapter);
  // Wait for the scripted reply to finish before offering "Continue".
  const replyPending = stage === "correct" && Boolean(step.reply) && (snapshot.busy || snapshot.moves.length <= baseline.current);

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex justify-start p-3 sm:p-4" data-testid="lesson-panel" data-stage={stage} data-speaking={voice.speaking ?? ""}>
      <div className="mc-slate mc-goldleaf mc-rise pointer-events-auto w-full max-w-sm p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="mc-display text-[0.6rem] tracking-[0.28em] text-[#a89268]">{chapter ? pick(chapter.title).toUpperCase() : ""}</p>
            <h2 className="mc-display text-base tracking-[0.08em] text-[#f2e2bd]">{pick(lesson.title)}</h2>
          </div>
          <span className="flex shrink-0 items-center gap-2">
            <VoiceToggle />
            <button type="button" className="mc-chip px-2 py-1.5" onClick={onExit} aria-label={L("Leave the lesson", "Thoát bài học")} data-testid="lesson-exit">
              <ArrowLeft size={14} />
            </button>
          </span>
        </div>

        {stage === "done" && reward ? (
          <div className="mt-3 space-y-3 text-center" data-testid="lesson-done">
            <p className="mc-display text-sm tracking-[0.12em] text-[#f0d36a]">{L("LESSON COMPLETE!", "HOÀN THÀNH BÀI HỌC!")}</p>
            <p className="text-sm font-semibold text-[#eadbb8]" data-testid="lesson-congrats">
              {reactionText("done", lang, profile.name)}
            </p>
            <Stars count={stars} size={30} />
            <p className="text-xs italic text-[#b7a88a]">
              {stars === 3
                ? L("Perfect: no mistakes and no hints.", "Tuyệt vời: không sai và không cần gợi ý.")
                : L("Play it again without mistakes or hints to earn all three stars.", "Học lại mà không sai, không dùng gợi ý để đạt đủ ba sao.")}
            </p>
            <RewardCard reward={reward} dark />
            <p className="text-xs italic text-[#b7a88a]" data-testid="lesson-bye">
              {reactionText(nextLesson ? "bye" : "byeLast", lang, profile.name)}
            </p>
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
            {index === 0 ? (
              <p className="mt-3 text-sm italic leading-relaxed text-[#b7a88a]" data-testid="lesson-intro">
                {reactionText("hello", lang, profile.name)} {pick(lesson.intro)}
              </p>
            ) : null}
            <div className="mt-3 flex items-start gap-2">
              <p className="min-w-0 flex-1 text-[0.95rem] leading-relaxed text-[#eadbb8]" data-testid="lesson-text">
                {pick(step.say)}
              </p>
              <button
                type="button"
                className="mc-chip shrink-0 px-2 py-1.5"
                onClick={sayAgain}
                disabled={!voice.enabled}
                aria-label={L("Say it again", "Nghe lại")}
                title={L("Say it again", "Nghe lại")}
                data-testid="lesson-say-again"
              >
                <Volume2 size={14} />
              </button>
            </div>
            <p
              className="mt-2 min-h-[1.5rem] text-sm font-semibold"
              style={{ color: stage === "correct" ? "#8fd6a0" : stage === "wrong" ? "#f09a7a" : "#b7a88a" }}
              data-testid="lesson-status"
            >
              {stage === "correct" ? (
                <span className="inline-flex items-center gap-1.5">
                  <Check size={15} /> {reactionText(remark, lang, profile.name)}
                </span>
              ) : stage === "wrong" ? (
                reactionText(remark, lang, profile.name)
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

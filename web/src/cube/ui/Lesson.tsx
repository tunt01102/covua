/** One lesson, step by step: the teacher speaks, the learner turns the cube, the cube is judged. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Eye, Lightbulb, RotateCcw, Star, Volume2, VolumeX } from "lucide-react";

import { audio } from "../../audio/audioManager";
import { narrator, useNarrator, warmNameVoice } from "../../audio/narrator";
import { PRAISES, RETRIES, introId, rotate, stepId } from "../../core/narration";
import { starsFor, type Reward } from "../../core/progress";
import { pick, useT } from "../../i18n";
import { RewardCard } from "../../ui/RewardCard";
import { finishLesson } from "../awards";
import { SHOW_MS } from "../board";
import { hint as coachHint } from "../coach";
import { reduced } from "../facts";
import { goalMet, stepPositions, type Lesson } from "../lessonKit";
import { LESSONS } from "../lessons";
import { apply, sameCube, tokens, type Cube } from "../model";
import { puzzleOf } from "../puzzles";
import { finished, follower, nextQuarter, take, type Follower } from "../play";
import { AlgLine, CubeTable, type TableHandle } from "./CubeTable";

interface LessonRoomProps {
  lesson: Lesson;
  onExit: () => void;
  /** Opens the lesson after this one, when there is one. */
  onNext: ((lesson: Lesson) => void) | null;
}

export function VoiceButton() {
  const { enabled } = useNarrator();
  return (
    <button type="button" className="mc-icon-btn" data-testid="cube-voice" title={pick(enabled ? { vi: "Tắt giọng cô giáo", en: "Turn the teacher's voice off" } : { vi: "Bật giọng cô giáo", en: "Turn the teacher's voice on" })} onClick={() => narrator.setEnabled(!enabled)}>
      {enabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
    </button>
  );
}

export function Stars({ count, size = 16 }: { count: number; size?: number }) {
  return (
    <span className="inline-flex gap-0.5" data-stars={count}>
      {[1, 2, 3].map((star) => (
        <Star key={star} size={size} className="cw-star" data-on={star <= count || undefined} fill="currentColor" strokeWidth={1.2} />
      ))}
    </span>
  );
}

export function LessonRoom({ lesson, onExit, onNext }: LessonRoomProps) {
  useT();
  const positions = useMemo(() => stepPositions(lesson), [lesson]);
  const [index, setIndex] = useState(0);
  const [start, setStart] = useState<Cube>(() => positions[0].start);
  const [lit, setLit] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const [locked, setLocked] = useState(false);
  const [shown, setShown] = useState<readonly string[] | null>(null);
  const [reward, setReward] = useState<{ reward: Reward; stars: number } | null>(null);

  const table = useRef<TableHandle | null>(null);
  const step = lesson.steps[index];
  /** Everything about the step in hand that changes with each turn: kept out of React's way. */
  const run = useRef({ index: 0, begin: positions[0].start, target: positions[0].target, follow: follower(lesson.steps[0].alg, lesson.size) as Follower, path: null as Follower | null, mistakes: 0, hints: 0, praise: 0, retry: 0, over: false, alive: true });

  const light = useCallback((): void => {
    const state = run.current;
    const now = lesson.steps[state.index];
    if (now.kind === "follow") {
      setLit(nextQuarter(state.follow));
      setAt(state.follow.at);
    } else {
      setLit(state.path ? nextQuarter(state.path) : null);
      setAt(state.path ? state.path.at : 0);
    }
  }, [lesson]);

  /** Sets a step up. A step with a position of its own puts that cube on the table; one without carries on with the cube as it is. */
  const begin = useCallback(
    (next: number, speak: boolean): void => {
      const state = run.current;
      const nextStep = lesson.steps[next];
      const own = nextStep.setup !== undefined || next === 0;
      const from = own ? positions[next].start : (table.current?.board.cube ?? positions[next].start);
      state.index = next;
      state.begin = from;
      state.target = apply(from, nextStep.alg);
      state.follow = follower(nextStep.alg, lesson.size);
      state.path = null;
      state.over = false;
      setIndex(next);
      setShown(null);
      if (own) setStart(from);
      setLocked(false);
      light();
      if (speak) void narrator.say(next === 0 ? [{ reaction: "hello" }, { clip: introId(lesson.id) }, { clip: stepId(lesson.id, 0) }] : [{ clip: stepId(lesson.id, next) }]);
    },
    [lesson, positions, light],
  );

  useEffect(() => {
    const state = run.current;
    state.alive = true;
    state.mistakes = 0;
    state.hints = 0;
    setReward(null);
    warmNameVoice();
    begin(0, true);
    return () => {
      state.alive = false;
      narrator.stop();
    };
  }, [lesson, begin]);

  const complete = useCallback((): void => {
    const state = run.current;
    if (state.over) return;
    state.over = true;
    setLocked(true);
    setLit(null);
    audio.play("check", 0.35);
    const last = state.index === lesson.steps.length - 1;
    if (!last) void narrator.say([{ reaction: rotate(PRAISES, state.praise++) }]);
    const board = table.current?.board;
    void (board ? board.settled() : Promise.resolve()).then(() => {
      window.setTimeout(
        () => {
          if (!state.alive) return;
          if (!last) return begin(state.index + 1, true);
          const stars = starsFor(state.mistakes, state.hints);
          const earned = finishLesson(lesson.id, stars);
          audio.play("fanfare", 0.5);
          setReward({ reward: earned, stars });
          const lastLesson = LESSONS[LESSONS.length - 1].id === lesson.id;
          void narrator.say([{ reaction: "done" }, { reaction: stars === 3 ? "stars3" : "starsLess" }, { reaction: lastLesson ? "byeLast" : "bye" }], { delayMs: 500 });
        },
        last ? 500 : 1100,
      );
    });
  }, [lesson, begin]);

  const onInput = useCallback(
    (move: string): void => {
      const state = run.current;
      const board = table.current?.board;
      const now = lesson.steps[state.index];
      if (!board || state.over) return;
      if (now.kind === "follow") {
        if (!take(state.follow, move)) {
          state.mistakes += 1;
          board.refuse(move);
          audio.blip("deny");
          void narrator.say([{ reaction: rotate(RETRIES, state.retry++) }]);
          return;
        }
        board.turn(move);
        light();
        if (finished(state.follow)) complete();
        return;
      }
      if (!board.turn(move)) return;
      // A hint lights the way only as long as it is followed.
      if (state.path && (!take(state.path, move) || finished(state.path))) state.path = null;
      light();
      if (goalMet(now.goal, board.cube, state.target)) complete();
    },
    [lesson, light, complete],
  );

  const restart = (): void => {
    const state = run.current;
    table.current?.board.setCube(state.begin);
    state.follow = follower(lesson.steps[state.index].alg, lesson.size);
    state.path = null;
    setShown(null);
    light();
  };

  /** Lights the next turns: the teacher's own way while the cube is still on it, else the coach's, else a fresh start. */
  const giveHint = (): void => {
    const state = run.current;
    const board = table.current?.board;
    const now = lesson.steps[state.index];
    if (!board || state.over || now.kind !== "reach") return;
    state.hints += 1;
    const own = tokens(now.alg);
    let left: string[] | null = null;
    for (let done = 0; done < own.length && !left; done += 1) {
      if (sameCube(board.cube, apply(state.begin, own.slice(0, done)))) left = own.slice(done);
    }
    if (!left && (board.cube.n < 4 || reduced(board.cube))) left = coachHint(board.cube)?.moves ?? null;
    if (!left || left.length === 0) {
      board.setCube(state.begin);
      left = own;
    }
    state.path = follower(left.join(" "), lesson.size);
    setShown(left);
    light();
    void narrator.say([{ reaction: "hint" }]);
  };

  /** The teacher does the step herself, slowly, and then hands the cube back as it was. */
  const demonstrate = (): void => {
    const state = run.current;
    const board = table.current?.board;
    const now = lesson.steps[state.index];
    if (!board || state.over || locked) return;
    if (now.kind === "reach") state.hints += 1;
    setLocked(true);
    setLit(null);
    setShown(tokens(now.alg));
    board.setCube(state.begin);
    void board.run(now.alg, SHOW_MS).then(() => {
      window.setTimeout(() => {
        if (!state.alive || state.over) return;
        board.setCube(state.begin);
        state.follow = follower(now.alg, lesson.size);
        state.path = null;
        setLocked(false);
        light();
      }, 900);
    });
  };

  const sayAgain = (): void => void narrator.say(index === 0 ? [{ clip: introId(lesson.id) }, { clip: stepId(lesson.id, 0) }] : [{ clip: stepId(lesson.id, index) }]);
  const following = step.kind === "follow";
  const line = following ? tokens(step.alg) : shown;
  const nextLesson = LESSONS[LESSONS.findIndex((entry) => entry.id === lesson.id) + 1] ?? null;

  return (
    <div className="flex h-full min-h-0 gap-4 p-4" data-testid="cube-lesson" data-lesson={lesson.id} data-step={index + 1} data-kind={step.kind}>
      <aside className="mc-slate mc-goldleaf flex w-[25rem] max-w-[42vw] shrink-0 flex-col p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button type="button" className="mc-btn flex items-center gap-1.5 px-3 py-1.5 text-[0.8rem]" data-testid="lesson-exit" onClick={onExit}>
            <ArrowLeft size={14} /> {pick({ vi: "Về trường", en: "Back to school" })}
          </button>
          <VoiceButton />
        </div>
        <p className="mc-display text-[0.62rem] uppercase tracking-[0.28em] text-[#a89268]">
          {pick({ vi: "Bước", en: "Step" })} {index + 1}/{lesson.steps.length} · {pick(puzzleOf(lesson).name)}
        </p>
        <h2 className="mc-display mt-1 text-2xl font-bold text-[#f4e3bd]">{pick(lesson.title)}</h2>
        <div className="mc-rule my-3" />

        {reward ? (
          <div className="mc-scroll min-h-0 flex-1 overflow-y-auto pr-1" data-testid="lesson-done">
            <p className="mb-2 text-center text-lg text-[#f4e3bd]">{pick({ vi: "Hoàn thành bài học!", en: "Lesson complete!" })}</p>
            <div className="mb-3 flex justify-center">
              <Stars count={reward.stars} size={34} />
            </div>
            <RewardCard reward={reward.reward} dark />
            <div className="mt-4 grid gap-2">
              {nextLesson && onNext ? (
                <button type="button" className="mc-btn mc-btn-primary flex items-center justify-center gap-2" data-testid="lesson-next" onClick={() => onNext(nextLesson)}>
                  {pick({ vi: "Bài tiếp theo", en: "Next lesson" })}: {pick(nextLesson.title)} <ArrowRight size={15} />
                </button>
              ) : null}
              <button type="button" className="mc-btn" onClick={() => begin(0, true)}>
                {pick({ vi: "Học lại bài này", en: "Do this lesson again" })}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mc-scroll min-h-0 flex-1 overflow-y-auto pr-1">
              {index === 0 ? <p className="mb-3 text-[0.98rem] italic leading-relaxed text-[#c5b28d]">{pick(lesson.intro)}</p> : null}
              <p className="text-[1.08rem] leading-relaxed text-[#f1e4c6]" data-testid="lesson-say">
                {pick(step.say)}
              </p>
              {line ? (
                <div className="mt-4">
                  <p className="mc-display mb-1.5 text-[0.6rem] uppercase tracking-[0.24em] text-[#a89268]">{following ? pick({ vi: "Các lượt xoay", en: "The turns" }) : pick({ vi: "Gợi ý", en: "Hint" })}</p>
                  <AlgLine moves={line} at={at} n={lesson.size} />
                </div>
              ) : null}
              <p className="mt-4 text-[0.82rem] italic leading-snug text-[#9c8b6c]">
                {following && (lesson.size > 7 || lesson.size < 2)
                  ? pick({ vi: "Làm theo lượt đang sáng: bấm nút đang sáng ở dưới. Kéo trên khối để xoay góc nhìn.", en: "Follow the turn that is lit: press the lit button below. Drag on the puzzle to look around." })
                  : following
                  ? pick({ vi: "Làm theo lượt đang sáng: kéo ngay trên khối, bấm nút, hoặc gõ chữ cái (giữ Shift để xoay ngược).", en: "Follow the turn that is lit: drag on the cube, press its button, or type its letter (hold Shift for the other way)." })
                  : pick({ vi: "Hãy tự tìm cách. Kéo ở khoảng trống để xoay góc nhìn.", en: "Find your own way. Drag on the empty space to look around." })}
              </p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button type="button" className="mc-btn flex items-center justify-center gap-1.5 text-[0.8rem]" data-testid="lesson-again" onClick={sayAgain}>
                <Volume2 size={14} /> {pick({ vi: "Nghe lại", en: "Say it again" })}
              </button>
              <button type="button" className="mc-btn flex items-center justify-center gap-1.5 text-[0.8rem]" data-testid="lesson-demo" disabled={locked} onClick={demonstrate}>
                <Eye size={14} /> {pick({ vi: "Xem cô làm", en: "Show me" })}
              </button>
              <button type="button" className="mc-btn flex items-center justify-center gap-1.5 text-[0.8rem]" data-testid="lesson-hint" disabled={locked || following} onClick={giveHint}>
                <Lightbulb size={14} /> {pick({ vi: "Gợi ý", en: "Hint" })}
              </button>
              <button type="button" className="mc-btn flex items-center justify-center gap-1.5 text-[0.8rem]" data-testid="lesson-reset" disabled={locked} onClick={restart}>
                <RotateCcw size={14} /> {pick({ vi: "Làm lại bước", en: "Start the step again" })}
              </button>
            </div>
          </>
        )}
      </aside>

      <main className="min-w-0 flex-1">
        <CubeTable key={`${lesson.skin ?? "plain"}-${lesson.size > 7 || lesson.size < 2 ? lesson.size : "cube"}`} skin={lesson.skin} start={start} onInput={onInput} lit={lit} locked={locked || Boolean(reward)} onReady={(handle) => (table.current = handle)} />
      </main>
    </div>
  );
}

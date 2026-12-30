/** The hall of the school: five levels, their chapters and lessons, and the way to each examination. */
import { useEffect, useState } from "react";
import { ArrowLeft, Check, ScrollText } from "lucide-react";

import { narrator, warmNameVoice } from "../../audio/narrator";
import { useActiveProfile } from "../../core/profileStore";
import { pick, useT } from "../../i18n";
import { EXAMS } from "../exams";
import type { Lesson, Level } from "../lessonKit";
import { CHAPTERS, LEVELS, lessonsIn, lessonsOf } from "../lessons";
import { puzzleOf } from "../puzzles";
import { Stars, VoiceButton } from "./Lesson";

interface SchoolHallProps {
  level: Level;
  onLevel: (level: Level) => void;
  onOpen: (lesson: Lesson) => void;
  onExam: (examId: string) => void;
  onExit: () => void;
}

export function SchoolHall({ level, onLevel, onOpen, onExam, onExit }: SchoolHallProps) {
  useT();
  const profile = useActiveProfile();
  const [greeted] = useState(() => ({ done: false }));
  useEffect(() => {
    if (greeted.done) return;
    greeted.done = true;
    warmNameVoice();
    void narrator.say([{ reaction: "hall" }]);
    return () => narrator.stop();
  }, [greeted]);

  const now = LEVELS.find((entry) => entry.id === level)!;
  const exam = EXAMS.find((entry) => entry.level === level)!;
  const doneIn = (id: Level): number => lessonsOf(id).filter((lesson) => (profile.lessons[lesson.id] ?? 0) > 0).length;

  return (
    <div className="flex h-full min-h-0 flex-col items-center p-5" data-testid="cube-school">
      <div className="mc-slate mc-goldleaf flex min-h-0 w-full max-w-[60rem] flex-1 flex-col p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <button type="button" className="mc-btn flex items-center gap-1.5 px-3 py-1.5 text-[0.8rem]" data-testid="school-exit" onClick={onExit}>
            <ArrowLeft size={14} /> {pick({ vi: "Về sảnh", en: "Back" })}
          </button>
          <h1 className="mc-display text-3xl font-bold uppercase tracking-[0.08em] text-[#f4e3bd]">{pick({ vi: "Trường Rubik", en: "Cube School" })}</h1>
          <VoiceButton />
        </div>

        <div className="cw-levels mb-4 grid gap-2" role="tablist" style={{ gridTemplateColumns: `repeat(${LEVELS.length}, minmax(0, 1fr))` }}>
          {LEVELS.map((entry) => (
            <button key={entry.id} type="button" role="tab" aria-selected={entry.id === level} className="mc-chip mc-tab flex-col py-2" data-active={entry.id === level} data-level={entry.id} onClick={() => onLevel(entry.id)}>
              <span>{pick(entry.title)}</span>
              <span className="text-[0.66rem] normal-case tracking-normal opacity-75">
                {doneIn(entry.id)}/{lessonsOf(entry.id).length}
              </span>
            </button>
          ))}
        </div>
        <p className="mb-3 text-center text-sm italic text-[#c5b28d]">{pick(now.about)}</p>

        <div className="mc-scroll min-h-0 flex-1 overflow-y-auto pr-2">
          {CHAPTERS.filter((chapter) => chapter.level === level).map((chapter) => (
            <section key={chapter.id} className="mb-5">
              <h2 className="mc-display mb-2 text-[0.7rem] uppercase tracking-[0.28em] text-[#a89268]">{pick(chapter.title)}</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {lessonsIn(chapter.id).map((lesson) => {
                  const stars = profile.lessons[lesson.id] ?? 0;
                  return (
                    <button key={lesson.id} type="button" className="cw-lesson-row" data-lesson={lesson.id} onClick={() => onOpen(lesson)}>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#c8ab74]/40 text-[#e8d8b2]">{stars > 0 ? <Check size={16} /> : puzzleOf(lesson).mark}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[1.02rem] text-[#f1e4c6]">{pick(lesson.title)}</span>
                        <span className="block truncate text-[0.8rem] italic text-[#9c8b6c]">{pick(lesson.about)}</span>
                      </span>
                      <Stars count={stars} size={14} />
                    </button>
                  );
                })}
              </div>
            </section>
          ))}

          <button type="button" className="cw-lesson-row mb-2" data-exam={exam.id} onClick={() => onExam(exam.id)}>
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#f0d36a]/60 text-[#f0d36a]">
              <ScrollText size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[1.02rem] text-[#f4e3bd]">
                {pick({ vi: "Thi lấy", en: "Sit the" })} {pick(exam.title)}
              </span>
              <span className="block text-[0.8rem] italic text-[#9c8b6c]">{pick(exam.about)}</span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

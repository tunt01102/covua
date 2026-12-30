/** The cube school: a front page and four rooms. No board game is played here, so it has its own small shell. */
import { useEffect, useState } from "react";

import { audio } from "../audio/audioManager";
import { t, useT } from "../i18n";
import { examOf } from "./exams";
import type { Lesson, Level } from "./lessonKit";
import { LESSONS, levelOf } from "./lessons";
import { ExamHall, ExamRoom } from "./ui/Exams";
import { Home, type Room } from "./ui/Home";
import { LessonRoom } from "./ui/Lesson";
import { PracticeRoom } from "./ui/Practice";
import { SchoolHall } from "./ui/School";
import { TrophyRoom } from "./ui/Trophies";

type Screen = { at: "home" } | { at: Room } | { at: "lesson"; lesson: Lesson } | { at: "exam"; id: string; sitting: number };

export default function CubeApp() {
  useT();
  const [screen, setScreen] = useState<Screen>({ at: "home" });
  const [level, setLevel] = useState<Level>("meet");

  useEffect(() => {
    document.title = t("app.docTitle");
    // Sound may only start after the player has touched the page.
    const unlock = (): void => void audio.unlock();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  useEffect(() => {
    if (!new URLSearchParams(window.location.search).has("probe")) return;
    (window as unknown as { __cubeApp: unknown }).__cubeApp = {
      lesson: (id: string) => setScreen({ at: "lesson", lesson: LESSONS.find((lesson) => lesson.id === id)! }),
      exam: (id: string) => setScreen({ at: "exam", id, sitting: Date.now() }),
      room: (room: Room | "home") => setScreen({ at: room }),
      lessons: LESSONS.map((lesson) => lesson.id),
    };
  }, []);

  const openLesson = (lesson: Lesson): void => {
    setLevel(levelOf(lesson));
    setScreen({ at: "lesson", lesson });
  };

  return (
    <div className="cw-root mc-root" data-screen={screen.at}>
      {screen.at === "home" ? <Home onOpen={(room) => setScreen({ at: room })} /> : null}
      {screen.at === "school" ? <SchoolHall level={level} onLevel={setLevel} onOpen={openLesson} onExam={(id) => setScreen({ at: "exam", id, sitting: Date.now() })} onExit={() => setScreen({ at: "home" })} /> : null}
      {screen.at === "lesson" ? <LessonRoom key={screen.lesson.id} lesson={screen.lesson} onExit={() => setScreen({ at: "school" })} onNext={openLesson} /> : null}
      {screen.at === "practice" ? <PracticeRoom onExit={() => setScreen({ at: "home" })} /> : null}
      {screen.at === "exams" ? <ExamHall onOpen={(id) => setScreen({ at: "exam", id, sitting: Date.now() })} onExit={() => setScreen({ at: "home" })} /> : null}
      {screen.at === "exam" ? <ExamRoom key={screen.sitting} exam={examOf(screen.id)} onExit={() => setScreen({ at: "exams" })} /> : null}
      {screen.at === "trophies" ? <TrophyRoom onExit={() => setScreen({ at: "home" })} /> : null}
    </div>
  );
}

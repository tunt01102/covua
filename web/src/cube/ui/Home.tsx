/** The front page of the cube school. */
import { shownName } from "../../core/profileStore";
import { useEffect, useRef } from "react";
import { Dumbbell, GraduationCap, Languages, ScrollText, Trophy } from "lucide-react";

import { useActiveProfile } from "../../core/profileStore";
import { rankFor } from "../../core/progress";
import { pick, useLang, useT } from "../../i18n";
import { OtherGames } from "../../ui/OtherGames";
import { Board } from "../board";
import { EXAMS } from "../exams";
import { LESSON_IDS } from "../lessons";
import { apply, solvedCube } from "../model";
import { useRecord } from "../store";
import { VoiceButton } from "./Lesson";

export type Room = "school" | "practice" | "exams" | "trophies";

export function Home({ onOpen }: { onOpen: (room: Room) => void }) {
  const t = useT();
  const [lang, setLang] = useLang();
  const profile = useActiveProfile();
  const record = useRecord(profile.id);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!canvas.current) return;
    // A cube in mid-solve: the checkerboard, which every cuber makes sooner or later.
    const board = new Board(canvas.current, apply(solvedCube(3), "M2 E2 S2"), { showpiece: true });
    return () => board.dispose();
  }, []);

  const done = LESSON_IDS.filter((id) => (profile.lessons[id] ?? 0) > 0).length;
  const rooms: { id: Room; icon: React.ReactNode; title: string; note: string }[] = [
    { id: "school", icon: <GraduationCap size={26} />, title: pick({ vi: "Học", en: "Learn" }), note: pick({ vi: `${done}/${LESSON_IDS.length} bài học`, en: `${done}/${LESSON_IDS.length} lessons` }) },
    { id: "practice", icon: <Dumbbell size={26} />, title: pick({ vi: "Luyện tập", en: "Practise" }), note: pick({ vi: "Xáo trộn, tính giờ, có gợi ý", en: "Mix, time yourself, ask for hints" }) },
    { id: "exams", icon: <ScrollText size={26} />, title: pick({ vi: "Thi lấy chứng chỉ", en: "Examinations" }), note: pick({ vi: `${Object.keys(record.certificates).length}/${EXAMS.length} chứng chỉ`, en: `${Object.keys(record.certificates).length}/${EXAMS.length} certificates` }) },
    { id: "trophies", icon: <Trophy size={26} />, title: pick({ vi: "Thành tích", en: "Achievements" }), note: pick({ vi: `${Object.keys(profile.badges).length} huy hiệu`, en: `${Object.keys(profile.badges).length} badges` }) },
  ];

  return (
    <div className="flex h-full min-h-0 flex-col items-center justify-center overflow-hidden px-5 py-5" data-testid="cube-home">
      <div className="absolute right-4 top-4 flex gap-2">
        <VoiceButton />
        <button type="button" className="mc-icon-btn" data-testid="cube-lang" title={pick({ vi: "English", en: "Tiếng Việt" })} onClick={() => setLang(lang === "vi" ? "en" : "vi")}>
          <Languages size={16} />
        </button>
      </div>

      <div className="mc-unfurl mb-2 shrink-0 text-center">
        <p className="mc-display text-[0.72rem] uppercase tracking-[0.5em] text-[#c8ab74]">{t("menu.kicker")}</p>
        <h1 className="mc-display mc-title mc-title-glow mt-2 text-5xl font-bold uppercase text-[#f4e3bd] sm:text-6xl">{t("app.title")}</h1>
        <div className="mc-rule mx-auto mt-3 w-64" />
        <p className="mt-3 text-sm italic text-[#c5b28d]">{t("menu.tagline")}</p>
      </div>

      <div className="cw-stage relative min-h-0 w-full max-w-[26rem] flex-1" style={{ minHeight: "9rem", maxHeight: "22rem" }}>
        <canvas ref={canvas} className="block" />
      </div>

      <div className="mc-rise grid w-full max-w-[52rem] shrink-0 grid-cols-2 gap-3 md:grid-cols-4">
        {rooms.map((room) => (
          <button key={room.id} type="button" className={`mc-btn cw-big ${room.id === "school" ? "mc-btn-primary" : ""}`} data-room={room.id} onClick={() => onOpen(room.id)}>
            {room.icon}
            <span className="mc-display text-[1.02rem] uppercase tracking-[0.1em]">{room.title}</span>
            <span className="text-[0.76rem] normal-case italic tracking-normal opacity-80">{room.note}</span>
          </button>
        ))}
      </div>

      <p className="mt-3 shrink-0 text-center text-[0.76rem] italic text-[#9c8b6c]" data-testid="cube-player">
        {shownName(profile.name)} · {pick(rankFor(profile.points).title)} · {profile.points} {pick({ vi: "điểm", en: "points" })}
      </p>
      <OtherGames />
    </div>
  );
}

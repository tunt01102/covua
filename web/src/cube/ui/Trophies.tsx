/** The trophy room: the player's title, records, certificates and badges, and who is playing. */
import { shownName } from "../../core/profileStore";
import { useState } from "react";
import { ArrowLeft, UserPlus } from "lucide-react";

import { MAX_PROFILES, addProfile, renameProfile, setActiveProfile, useActiveProfile, useProfileBook } from "../../core/profileStore";
import type { BadgeGroup } from "../../core/progress";
import { pick, useT } from "../../i18n";
import { BadgeMedal, RankBar } from "../../ui/RewardCard";
import { ALL_CUBE_BADGES } from "../badges";
import { EXAMS } from "../exams";
import { PUZZLES } from "../puzzles";
import { LESSON_IDS } from "../lessons";
import { averageOfFive, clock, sizeRecord, useRecord } from "../store";
import { CertificateCard, GRADE_NAME, GRADE_TINT } from "./Certificate";

const GROUPS: [BadgeGroup, { vi: string; en: string }][] = [
  ["school", { vi: "Trường Rubik", en: "Cube School" }],
  ["style", { vi: "Giải khối", en: "Solving" }],
  ["speed", { vi: "Tốc độ", en: "Speed" }],
  ["spirit", { vi: "Chăm chỉ", en: "Keeping At It" }],
  ["tournament", { vi: "Chứng chỉ", en: "Certificates" }],
];

export function TrophyRoom({ onExit }: { onExit: () => void }) {
  useT();
  const book = useProfileBook();
  const profile = useActiveProfile();
  const record = useRecord(profile.id);
  const [name, setName] = useState("");
  const [viewing, setViewing] = useState<string | null>(null);
  const done = LESSON_IDS.filter((id) => (profile.lessons[id] ?? 0) > 0).length;
  const stars = LESSON_IDS.reduce((sum, id) => sum + (profile.lessons[id] ?? 0), 0);
  const shown = viewing ? record.certificates[viewing] : null;

  return (
    <div className="flex h-full min-h-0 flex-col items-center p-5" data-testid="cube-trophies">
      <div className="mc-slate mc-goldleaf flex min-h-0 w-full max-w-[60rem] flex-1 flex-col p-6">
        <div className="mb-4 flex items-center justify-between">
          <button type="button" className="mc-btn flex items-center gap-1.5 px-3 py-1.5 text-[0.8rem]" data-testid="trophies-exit" onClick={onExit}>
            <ArrowLeft size={14} /> {pick({ vi: "Về sảnh", en: "Back" })}
          </button>
          <h1 className="mc-display text-3xl font-bold uppercase tracking-[0.08em] text-[#f4e3bd]">{pick({ vi: "Thành tích", en: "Achievements" })}</h1>
          <span className="w-20" />
        </div>

        <div className="mc-scroll min-h-0 flex-1 overflow-y-auto pr-2">
          <section className="mb-5 grid gap-4 md:grid-cols-2">
            <div>
              <p className="mc-display mb-1 text-xl text-[#f4e3bd]" data-testid="trophies-name">
                {shownName(profile.name)}
              </p>
              <RankBar points={profile.points} dark />
              <p className="mt-2 text-[0.88rem] text-[#c5b28d]">
                {pick({ vi: "Bài học đã xong", en: "Lessons done" })}: {done}/{LESSON_IDS.length} · {pick({ vi: "Sao", en: "Stars" })}: {stars}/{LESSON_IDS.length * 3}
              </p>
            </div>
            <table className="w-full text-[0.88rem] text-[#e8d8b2]" data-testid="trophies-records">
              <thead>
                <tr className="text-left text-[0.72rem] uppercase tracking-[0.14em] text-[#a89268]">
                  <th className="font-normal">{pick({ vi: "Khối", en: "Cube" })}</th>
                  <th className="font-normal">{pick({ vi: "Đã giải", en: "Solved" })}</th>
                  <th className="font-normal">{pick({ vi: "Nhanh nhất", en: "Best" })}</th>
                  <th className="font-normal">{pick({ vi: "TB 5 lần", en: "Avg of 5" })}</th>
                </tr>
              </thead>
              <tbody>
                {PUZZLES.map((puzzle) => {
                  const mine = sizeRecord(record, puzzle.record);
                  const average = averageOfFive(mine);
                  return (
                    <tr key={puzzle.id} className="border-t border-[#c8ab74]/15">
                      <td className="py-1">{pick(puzzle.name)}</td>
                      <td>{mine.solves}</td>
                      <td>{mine.best ? clock(mine.best) : "—"}</td>
                      <td>{average ? clock(average) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="mb-5">
            <h2 className="mc-display mb-2 text-[0.7rem] uppercase tracking-[0.28em] text-[#a89268]">{pick({ vi: "Chứng chỉ", en: "Certificates" })}</h2>
            <div className="flex flex-wrap gap-2">
              {EXAMS.map((exam) => {
                const held = record.certificates[exam.id];
                return (
                  <button key={exam.id} type="button" className="mc-chip px-3 py-1.5 text-[0.8rem]" data-certificate={exam.id} data-held={held?.grade} disabled={!held} data-active={viewing === exam.id} style={held ? { borderColor: GRADE_TINT[held.grade] } : { opacity: 0.5 }} onClick={() => setViewing(viewing === exam.id ? null : exam.id)}>
                    {pick(exam.title)}
                    {held ? ` · ${pick(GRADE_NAME[held.grade])}` : ""}
                  </button>
                );
              })}
            </div>
            {shown ? (
              <div className="mx-auto mt-3 max-w-[38rem]">
                <CertificateCard certificate={shown} />
              </div>
            ) : null}
          </section>

          {GROUPS.map(([group, title]) => {
            const badges = ALL_CUBE_BADGES.filter((badge) => badge.group === group);
            return (
              <section key={group} className="mb-5" data-badge-group={group}>
                <h2 className="mc-display mb-2 text-[0.7rem] uppercase tracking-[0.28em] text-[#a89268]">
                  {pick(title)} · {badges.filter((badge) => profile.badges[badge.id]).length}/{badges.length}
                </h2>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {badges.map((badge) => {
                    const earned = Boolean(profile.badges[badge.id]);
                    return (
                      <div key={badge.id} className="flex items-center gap-3 rounded-lg border border-[#c8ab74]/15 bg-black/20 p-2" data-badge={badge.id} data-earned={earned || undefined} style={{ opacity: earned ? 1 : 0.62 }}>
                        <BadgeMedal badge={badge} earned={earned} size={40} />
                        <span className="min-w-0">
                          <span className="block truncate text-[0.94rem] text-[#f1e4c6]">{pick(badge.title)}</span>
                          <span className="block text-[0.76rem] italic leading-tight text-[#9c8b6c]">{pick(badge.how)}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          <section className="mb-2" data-testid="trophies-players">
            <h2 className="mc-display mb-2 text-[0.7rem] uppercase tracking-[0.28em] text-[#a89268]">{pick({ vi: "Người chơi", en: "Players" })}</h2>
            <div className="mb-2 flex flex-wrap gap-2">
              {book.profiles.map((entry) => (
                <button key={entry.id} type="button" className="mc-chip px-3 py-1.5 text-[0.82rem]" data-active={entry.id === book.active} onClick={() => setActiveProfile(entry.id)}>
                  {shownName(entry.name)} · {entry.points}
                </button>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                setName("");
              }}
            >
              <input className="mc-input min-w-0 flex-1" maxLength={20} value={name} placeholder={pick({ vi: "Tên của bạn", en: "Your name" })} data-testid="trophies-name-input" onChange={(event) => setName(event.target.value)} />
              <button type="submit" className="mc-btn px-3 text-[0.8rem]" disabled={!name.trim()} data-testid="trophies-rename" onClick={() => renameProfile(profile.id, name)}>
                {pick({ vi: "Đổi tên", en: "Rename" })}
              </button>
              <button type="submit" className="mc-btn flex items-center gap-1 px-3 text-[0.8rem]" disabled={!name.trim() || book.profiles.length >= MAX_PROFILES} data-testid="trophies-add" onClick={() => addProfile(name)}>
                <UserPlus size={14} /> {pick({ vi: "Thêm người chơi", en: "Add a player" })}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}

import { shownName } from "../core/profileStore";
import { useState } from "react";
import { Check, Pencil, Trash2, UserPlus, X } from "lucide-react";
import { DIFFICULTIES } from "../ai/levels";
import { LESSON_IDS } from "@game/lessons";
import { ALL_BADGES, RANKS, rankFor, type BadgeGroup } from "../core/progress";
import {
  MAX_PROFILES,
  addProfile,
  removeProfile,
  renameProfile,
  setActiveProfile,
  useActiveProfile,
  useProfileBook,
} from "../core/profileStore";
import { getLang, pick, useT } from "../i18n";
import { GROUP_TITLE } from "./badgeIcons";
import { BadgeMedal, RankBar } from "./RewardCard";

const L = (en: string, vi: string): string => (getLang() === "vi" ? vi : en);
const GROUPS: BadgeGroup[] = ["tournament", "wins", "opponent", "speed", "style", "streak", "spirit", "school"];

/** The trophy room: who is playing, their title, their record and every badge. */
export function Achievements({ onClose }: { onClose: () => void }) {
  const t = useT();
  const book = useProfileBook();
  const profile = useActiveProfile();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [adding, setAdding] = useState(false);
  const earned = ALL_BADGES.filter((badge) => profile.badges[badge.id]).length;
  const lessonsDone = LESSON_IDS.filter((id) => (profile.lessons[id] ?? 0) > 0).length;
  const rank = rankFor(profile.points);

  const commitName = (): void => {
    if (adding) addProfile(draft);
    else renameProfile(profile.id, draft);
    setEditing(false);
    setAdding(false);
    setDraft("");
  };

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/60 px-4 py-6 backdrop-blur-[2px]" data-testid="achievements">
      <div className="mc-slate mc-goldleaf mc-rise flex max-h-full w-full max-w-3xl flex-col p-5 sm:p-6">
        <div className="mb-4 flex shrink-0 items-center justify-between">
          <h2 className="mc-display text-lg tracking-[0.14em] text-[#f2e2bd]">{L("ACHIEVEMENTS", "BẢNG THÀNH TÍCH")}</h2>
          <button type="button" className="mc-chip px-2 py-1.5" onClick={onClose} aria-label={L("Close", "Đóng")} data-testid="achievements-close">
            <X size={14} />
          </button>
        </div>

        <div className="mc-scroll -mr-2 min-h-0 flex-auto space-y-5 overflow-y-auto pr-2">
          {/* Who is playing */}
          <section>
            <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">{L("PLAYER", "NGƯỜI CHƠI")}</p>
            <div className="flex flex-wrap items-center gap-2">
              {book.profiles.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  className="mc-chip px-3 py-2"
                  data-active={entry.id === profile.id}
                  onClick={() => setActiveProfile(entry.id)}
                >
                  {shownName(entry.name)}
                </button>
              ))}
              {book.profiles.length < MAX_PROFILES ? (
                <button
                  type="button"
                  className="mc-chip flex items-center gap-1.5 px-3 py-2"
                  onClick={() => {
                    setAdding(true);
                    setEditing(true);
                    setDraft("");
                  }}
                  data-testid="profile-add"
                >
                  <UserPlus size={13} /> {L("Add player", "Thêm người chơi")}
                </button>
              ) : null}
              <button
                type="button"
                className="mc-chip px-2 py-2"
                aria-label={L("Rename", "Đổi tên")}
                onClick={() => {
                  setAdding(false);
                  setEditing(true);
                  setDraft(profile.name);
                }}
              >
                <Pencil size={13} />
              </button>
              {book.profiles.length > 1 ? (
                <button
                  type="button"
                  className="mc-chip px-2 py-2"
                  aria-label={L("Remove this player", "Xoá người chơi này")}
                  onClick={() => {
                    if (window.confirm(L(`Remove ${profile.name} and all their progress?`, `Xoá ${profile.name} cùng toàn bộ thành tích?`))) removeProfile(profile.id);
                  }}
                >
                  <Trash2 size={13} />
                </button>
              ) : null}
            </div>
            {editing ? (
              <form
                className="mt-2 flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  commitName();
                }}
              >
                <input
                  className="mc-input w-full px-3 py-2 text-sm"
                  autoFocus
                  maxLength={20}
                  value={draft}
                  placeholder={L("Player's name", "Tên người chơi")}
                  onChange={(event) => setDraft(event.target.value)}
                  data-testid="profile-name-input"
                />
                <button type="submit" className="mc-chip px-3" aria-label={L("Save", "Lưu")} data-testid="profile-name-save">
                  <Check size={14} />
                </button>
              </form>
            ) : null}
          </section>

          {/* Title and record */}
          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md border border-[#e2c98f]/25 bg-white/5 p-4" data-testid="rank-panel">
              <RankBar points={profile.points} dark />
              <ol className="mt-3 flex flex-wrap gap-1.5">
                {RANKS.map((entry) => (
                  <li
                    key={entry.id}
                    className="rounded px-2 py-0.5 text-[0.68rem]"
                    style={{
                      background: entry.id === rank.id ? "#c9983a" : profile.points >= entry.points ? "rgba(201,152,58,0.25)" : "rgba(255,255,255,0.06)",
                      color: entry.id === rank.id ? "#22160a" : profile.points >= entry.points ? "#f0d9a0" : "#8f8371",
                    }}
                  >
                    {pick(entry.title)}
                  </li>
                ))}
              </ol>
            </div>
            <div className="rounded-md border border-[#e2c98f]/25 bg-white/5 p-4 text-sm text-[#d8c8a4]">
              <dl className="grid grid-cols-3 gap-y-2 text-center">
                {[
                  [L("Won", "Thắng"), profile.wins],
                  [L("Drawn", "Hoà"), profile.draws],
                  [L("Lost", "Thua"), profile.losses],
                  [L("Best run", "Chuỗi thắng dài nhất"), profile.bestStreak],
                  [L("Badges", "Huy hiệu"), `${earned}/${ALL_BADGES.length}`],
                  [L("Lessons", "Bài học"), `${lessonsDone}/${LESSON_IDS.length}`],
                ].map(([label, value]) => (
                  <div key={String(label)}>
                    <dd className="mc-display text-xl text-[#f4e3bd]">{value}</dd>
                    <dt className="text-[0.68rem] text-[#9c8b6c]">{label}</dt>
                  </div>
                ))}
              </dl>
              <p className="mt-3 border-t border-white/10 pt-2 text-center text-[0.7rem] text-[#9c8b6c]">
                {L("Wins by level", "Số trận thắng theo cấp độ")}:{" "}
                {DIFFICULTIES.map((level) => `${t(`difficulty.${level}`)} ${profile.winsBy[level]}`).join(" · ")}
              </p>
            </div>
          </section>

          {/* Badges */}
          {GROUPS.map((group) => {
            const badges = ALL_BADGES.filter((badge) => badge.group === group);
            return (
              <section key={group}>
                <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em] text-[#a89268]">{pick(GROUP_TITLE[group]).toUpperCase()}</p>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {badges.map((badge) => {
                    const has = Boolean(profile.badges[badge.id]);
                    return (
                      <li
                        key={badge.id}
                        className="flex items-center gap-3 rounded-md border px-3 py-2"
                        style={{ borderColor: has ? "rgba(226,201,143,0.35)" : "rgba(255,255,255,0.08)", background: has ? "rgba(226,201,143,0.07)" : "transparent" }}
                        data-testid="badge"
                        data-earned={has}
                      >
                        <BadgeMedal badge={badge} earned={has} size={40} />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold" style={{ color: has ? "#f2e2bd" : "#a39579" }}>
                            {pick(badge.title)}
                          </span>
                          <span className="block text-xs italic text-[#9c8b6c]">{pick(badge.how)}</span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

import { ChevronsUp } from "lucide-react";
import { nextRank, rankFor, type Badge, type Reward } from "../core/progress";
import { getLang, pick, useT } from "../i18n";
import { GROUP_TINT, badgeIcon } from "./badgeIcons";
import { TrophyMedal } from "./TrophyArt";

const L = (en: string, vi: string): string => (getLang() === "vi" ? vi : en);

/** One badge as a medallion with its name; `earned` false draws it locked. */
export function BadgeMedal({ badge, earned, size = 44 }: { badge: Badge; earned: boolean; size?: number }) {
  if (badge.trophy) return <TrophyMedal icon={badge.icon} tier={badge.trophy.tier} kind={badge.trophy.kind} earned={earned} size={Math.round(size * 1.25)} />;
  const Icon = badgeIcon(badge.icon);
  const tint = GROUP_TINT[badge.group];
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full"
      style={{
        width: size,
        height: size,
        background: earned ? `radial-gradient(circle at 35% 30%, ${tint}, ${tint}55 70%)` : "rgba(120,110,95,0.18)",
        border: `1.5px solid ${earned ? tint : "rgba(150,140,120,0.35)"}`,
        boxShadow: earned ? `0 0 12px ${tint}66, inset 0 1px 2px rgba(255,255,255,0.45)` : "none",
        color: earned ? "#2a1c0b" : "rgba(170,160,140,0.55)",
      }}
    >
      <Icon size={Math.round(size * 0.5)} strokeWidth={2.1} />
    </span>
  );
}

/** Title + progress towards the next one. `dark` for slate panels, light for parchment. */
export function RankBar({ points, dark = false }: { points: number; dark?: boolean }) {
  const rank = rankFor(points);
  const next = nextRank(points);
  const ink = dark ? "#f2e2bd" : "#43301a";
  const soft = dark ? "#b7a88a" : "#6a5334";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="mc-display text-base font-bold tracking-[0.08em]" style={{ color: ink }}>
          {pick(rank.title)}
        </span>
        <span className="text-xs" style={{ color: soft }}>
          {points} {L("points", "điểm")}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full" style={{ background: dark ? "rgba(255,255,255,0.1)" : "rgba(67,48,26,0.16)" }}>
        <div
          className="h-full rounded-full transition-[width] duration-700"
          style={{ width: `${Math.round((next ? next.progress : 1) * 100)}%`, background: "linear-gradient(90deg,#c9983a,#f0d36a)" }}
        />
      </div>
      <p className="mt-1 text-[0.7rem] italic" style={{ color: soft }}>
        {next
          ? L(`${next.missing} more points to become ${pick(next.rank.title)}`, `Còn ${next.missing} điểm nữa để lên ${pick(next.rank.title)}`)
          : L("The highest title there is!", "Bạn đã đạt danh hiệu cao nhất!")}
      </p>
    </div>
  );
}

/** What a finished game or lesson just earned. */
export function RewardCard({ reward, dark = false }: { reward: Reward; dark?: boolean }) {
  useT();
  const ink = dark ? "#f2e2bd" : "#43301a";
  const soft = dark ? "#b7a88a" : "#6a5334";
  return (
    <div
      className="rounded-md px-4 py-3 text-left"
      style={{ background: dark ? "rgba(255,255,255,0.05)" : "rgba(67,48,26,0.07)", border: `1px solid ${dark ? "rgba(226,201,143,0.25)" : "rgba(67,48,26,0.2)"}` }}
      data-testid="reward-card"
    >
      {reward.promotedTo ? (
        <p className="mc-display mb-2 flex items-center justify-center gap-2 text-sm font-bold tracking-[0.1em]" style={{ color: "#b8791a" }} data-testid="reward-promotion">
          <ChevronsUp size={16} /> {L("New title", "Danh hiệu mới")}: {pick(reward.promotedTo.title)}
        </p>
      ) : null}
      <p className="mb-2 text-center text-xs" style={{ color: soft }} data-testid="reward-points">
        {reward.points > 0
          ? L(`+${reward.points} points for ${reward.profile.name}`, `${reward.profile.name} được +${reward.points} điểm`)
          : L("No new points this time", "Lần này chưa có thêm điểm")}
      </p>
      <RankBar points={reward.profile.points} dark={dark} />
      {reward.badges.length > 0 ? (
        <div className="mt-3">
          <p className="mc-display mb-2 text-[0.62rem] tracking-[0.3em]" style={{ color: soft }}>
            {L("NEW BADGES", "HUY HIỆU MỚI")}
          </p>
          <ul className="space-y-2">
            {reward.badges.map((badge) => (
              <li key={badge.id} className="flex items-center gap-3" data-testid="reward-badge">
                <BadgeMedal badge={badge} earned size={38} />
                <span>
                  <span className="block text-sm font-semibold" style={{ color: ink }}>
                    {pick(badge.title)}
                  </span>
                  <span className="block text-xs italic" style={{ color: soft }}>
                    {pick(badge.how)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

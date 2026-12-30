/** What a xiangqi player can earn that players of the other games cannot. */
import { atLeast, clean, matchBadges, SCHOOL_BADGES, won } from "../kit/core/badges";
import type { MatchBadge, MatchSummary, Words } from "../core/progress";
import type { GameSnapshot } from "../core/types";

export { SCHOOL_BADGES };

export const TOP_RANK: Words = { vi: "Kỳ vương", en: "King of Xiangqi" };

const mateWith = (kind: string, icon: string, vi: string, en: string, pieceVi: string, pieceEn: string): MatchBadge => ({
  id: `mate-${kind}`,
  group: "style",
  icon,
  title: { vi, en },
  how: { vi: `Chiếu hết mà nước cuối đi bằng ${pieceVi}`, en: `Deliver mate by moving a ${pieceEn}` },
  earned: (_, game) => won(game) && game.reason === "checkmate" && game.matePiece === kind,
});

const within = (n: number, icon: string, vi: string, en: string): MatchBadge => ({
  id: `swift-${n}`,
  group: "speed",
  icon,
  title: { vi, en },
  how: { vi: `Thắng trong vòng ${n} nước đi của bạn`, en: `Win within ${n} of your own moves` },
  earned: (_, game) => won(game) && game.playerMoves <= n,
});

const SPEED: readonly MatchBadge[] = [
  within(40, "Wind", "Nhanh như gió", "Swift as the Wind"),
  within(25, "Zap", "Tia chớp", "Lightning"),
  within(12, "Rocket", "Thần tốc", "Blitz"),
  {
    id: "quick-thinker",
    group: "speed",
    icon: "Timer",
    title: { vi: "Suy nghĩ nhanh", en: "Quick Thinker" },
    how: { vi: "Thắng cấp Dễ trở lên với tổng thời gian nghĩ dưới 3 phút", en: "Win at Easy or above using under 3 minutes of thinking time" },
    earned: (_, game) => won(game) && atLeast(game, "easy") && game.thinkSeconds <= 180,
  },
];

const STYLE: readonly MatchBadge[] = [
  mateWith("r", "Castle", "Xe phá thành", "Chariot Charge", "Xe", "chariot"),
  mateWith("c", "Flame", "Pháo nổ vang trời", "Cannon Thunder", "Pháo", "cannon"),
  mateWith("n", "Feather", "Mã đáo thành công", "Horse's Triumph", "Mã", "horse"),
  mateWith("p", "Star", "Tốt nhỏ lập công lớn", "The Mighty Soldier", "Tốt", "soldier"),
  {
    id: "smother",
    group: "style",
    icon: "Mountain",
    title: { vi: "Vây khốn thành trì", en: "Under Siege" },
    how: { vi: "Thắng vì đối phương hết nước đi", en: "Win by leaving the opponent without a move" },
    earned: (_, game) => won(game) && game.reason === "stalemate",
  },
  {
    id: "keep-chariots",
    group: "style",
    icon: "Heart",
    title: { vi: "Song Xe nguyên vẹn", en: "Both Chariots Home" },
    how: { vi: "Thắng mà không để mất quân Xe nào", en: "Win without losing a chariot" },
    earned: (_, game) => won(game) && !game.piecesLost.includes("r"),
  },
  {
    id: "full-guard",
    group: "style",
    icon: "Shield",
    title: { vi: "Sĩ Tượng bền", en: "The Guard Holds" },
    how: { vi: "Thắng mà còn đủ hai Sĩ, hai Tượng", en: "Win with both advisors and both elephants left" },
    earned: (_, game) => won(game) && !game.piecesLost.includes("a") && !game.piecesLost.includes("b"),
  },
  {
    id: "iron-army",
    group: "style",
    icon: "ShieldCheck",
    title: { vi: "Đội quân thép", en: "Iron Army" },
    how: { vi: "Thắng cấp Dễ trở lên mà mất không quá 3 quân", en: "Win at Easy or above losing at most 3 pieces" },
    earned: (_, game) => won(game) && atLeast(game, "easy") && game.piecesLost.length <= 3,
  },
  {
    id: "no-takeback",
    group: "style",
    icon: "BadgeCheck",
    title: { vi: "Hạ cờ không hối", en: "No Take-backs" },
    how: { vi: "Thắng cấp Trung bình trở lên, không đi lại nước nào", en: "Win at Medium or above without taking a move back" },
    earned: (_, game) => clean(game) && atLeast(game, "medium"),
  },
  {
    id: "black-win",
    group: "style",
    icon: "Moon",
    title: { vi: "Hậu phát chế nhân", en: "Second to Move, First to Win" },
    how: { vi: "Thắng khi cầm quân Đen (đi sau)", en: "Win playing Black, who moves second" },
    earned: (_, game) => won(game) && game.playerColor === "b",
  },
];

export const MATCH_BADGES = matchBadges({ speed: SPEED, style: STYLE });

/** The shared summary already says everything these badges need. */
export function matchFacts(_game: Pick<GameSnapshot, "moves" | "playerColor" | "result" | "setup">): MatchSummary["facts"] {
  return undefined;
}

/** What a Go player can earn that players of the other games cannot. */
import { atLeast, clean, matchBadges, SCHOOL_BADGES, won } from "../kit/core/badges";
import type { MatchBadge, MatchSummary, Words } from "../core/progress";
import type { GameSnapshot } from "../core/types";

export { SCHOOL_BADGES };

export const TOP_RANK: Words = { vi: "Kỳ thánh", en: "Go Sage" };

const fact = (game: MatchSummary, name: string): number => Number(game.facts?.[name] ?? 0);

const onBoard = (size: number, icon: string, vi: string, en: string): MatchBadge => ({
  id: `board-${size}`,
  group: "style",
  icon,
  title: { vi, en },
  how: { vi: `Thắng một ván trên bàn ${size}x${size}`, en: `Win a game on the ${size}x${size} board` },
  earned: (_, game) => won(game) && fact(game, "size") === size,
});

const seized = (n: number, icon: string, vi: string, en: string): MatchBadge => ({
  id: `seize-${n}`,
  group: "style",
  icon,
  title: { vi, en },
  how: { vi: `Bắt từ ${n} quân trở lên trong một nước rồi thắng ván đó`, en: `Capture ${n} or more stones in one move and win that game` },
  earned: (_, game) => won(game) && fact(game, "largestCapture") >= n,
});

const SPEED: readonly MatchBadge[] = [
  {
    id: "swift-30",
    group: "speed",
    icon: "Wind",
    title: { vi: "Nhanh như gió", en: "Swift as the Wind" },
    how: { vi: "Thắng bàn 9x9 trong vòng 30 nước đi của bạn", en: "Win on the 9x9 board within 30 of your own moves" },
    earned: (_, game) => won(game) && fact(game, "size") === 9 && game.playerMoves <= 30,
  },
  {
    id: "swift-20",
    group: "speed",
    icon: "Zap",
    title: { vi: "Tia chớp", en: "Lightning" },
    how: { vi: "Thắng bàn 9x9 trong vòng 20 nước đi của bạn", en: "Win on the 9x9 board within 20 of your own moves" },
    earned: (_, game) => won(game) && fact(game, "size") === 9 && game.playerMoves <= 20,
  },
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
  onBoard(13, "Leaf", "Bàn cờ rộng hơn", "A Wider Board"),
  onBoard(19, "Mountain", "Bàn cờ lớn", "The Full Board"),
  seized(5, "Sword", "Vây bắt gọn gàng", "Clean Capture"),
  seized(12, "Swords", "Tóm gọn đại long", "Dragon Slayer"),
  {
    id: "close-win",
    group: "style",
    icon: "Scale",
    title: { vi: "Hơn nhau nửa bước", en: "By a Whisker" },
    how: { vi: "Thắng tính điểm với cách biệt không quá 1,5 điểm", en: "Win on points by 1.5 or less" },
    earned: (_, game) => won(game) && game.reason === "score" && fact(game, "margin") <= 1.5,
  },
  {
    id: "landslide",
    group: "style",
    icon: "Gem",
    title: { vi: "Thắng cách biệt", en: "Landslide" },
    how: { vi: "Thắng tính điểm cách biệt từ 20 điểm, cấp Dễ trở lên", en: "Win on points by 20 or more at Easy or above" },
    earned: (_, game) => won(game) && atLeast(game, "easy") && game.reason === "score" && fact(game, "margin") >= 20,
  },
  {
    id: "iron-army",
    group: "style",
    icon: "ShieldCheck",
    title: { vi: "Đội quân thép", en: "Iron Army" },
    how: { vi: "Thắng cấp Dễ trở lên mà bị bắt không quá 3 quân", en: "Win at Easy or above losing at most 3 stones" },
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
    id: "white-win",
    group: "style",
    icon: "Moon",
    title: { vi: "Hậu phát chế nhân", en: "Second to Move, First to Win" },
    how: { vi: "Thắng khi cầm quân Trắng (đi sau)", en: "Win playing White, who moves second" },
    earned: (_, game) => won(game) && game.playerColor === "w",
  },
];

export const MATCH_BADGES = matchBadges({ speed: SPEED, style: STYLE });

export function matchFacts(game: Pick<GameSnapshot, "moves" | "playerColor" | "result" | "setup">): MatchSummary["facts"] {
  const mine = game.moves.filter((move) => move.color === game.playerColor);
  const score = game.result?.score;
  return {
    size: Number(game.setup ?? 9),
    margin: score ? Math.abs(score.b - score.w) : 0,
    largestCapture: Math.max(0, ...mine.map((move) => move.taken ?? 0)),
  };
}

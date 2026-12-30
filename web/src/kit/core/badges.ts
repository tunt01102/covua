/**
 * Badges every game on this interface shares: winning, beating each level,
 * winning runs and simply keeping at it. What a game adds of its own - how fast
 * is fast, and the feats only its rules allow - goes in between.
 */
import { SCHOOL_TITLE_EN } from "@game/messages";
import type { Badge, MatchBadge, MatchSummary } from "../../core/progress";
import type { Difficulty } from "../../core/types";

export const won = (game: MatchSummary): boolean => game.outcome === "win";
export const clean = (game: MatchSummary): boolean => won(game) && game.undoCount === 0;
const LEVEL: Record<Difficulty, number> = { beginner: 0, easy: 1, medium: 2, hard: 3, expert: 4 };
export const atLeast = (game: MatchSummary, level: Difficulty): boolean => LEVEL[game.difficulty] >= LEVEL[level];

const winCount = (n: number, icon: string, vi: string, en: string): MatchBadge => ({
  id: `wins-${n}`,
  group: "wins",
  icon,
  title: { vi, en },
  how: { vi: `Thắng máy ${n} trận`, en: `Win ${n} games against the computer` },
  earned: (profile) => profile.wins >= n,
});

const WINS: readonly MatchBadge[] = [
  // How many wins.
  {
    id: "wins-1",
    group: "wins",
    icon: "Sparkles",
    title: { vi: "Chiến thắng đầu tiên", en: "First Victory" },
    how: { vi: "Thắng máy trận đầu tiên", en: "Win your first game against the computer" },
    earned: (profile) => profile.wins >= 1,
  },
  winCount(5, "Medal", "Năm lần chiến thắng", "Five Wins"),
  winCount(10, "Award", "Mười trận thắng", "Ten Wins"),
  winCount(25, "Trophy", "Chiến tướng", "Champion"),
  winCount(50, "Crown", "Bách chiến", "Veteran"),
  winCount(100, "Gem", "Huyền thoại bàn cờ", "Legend of the Board"),

  // Who was beaten. The top two must be won without taking moves back.
  {
    id: "beat-beginner",
    group: "opponent",
    icon: "Sprout",
    title: { vi: "Vượt qua Mới bắt đầu", en: "Beat the Beginner" },
    how: { vi: "Thắng máy ở cấp Mới bắt đầu", en: "Win against the Beginner level" },
    earned: (_, game) => won(game) && game.difficulty === "beginner",
  },
  {
    id: "beat-easy",
    group: "opponent",
    icon: "Leaf",
    title: { vi: "Vượt qua cấp Dễ", en: "Beat Easy" },
    how: { vi: "Thắng máy ở cấp Dễ", en: "Win against the Easy level" },
    earned: (_, game) => won(game) && game.difficulty === "easy",
  },
  {
    id: "beat-medium",
    group: "opponent",
    icon: "Shield",
    title: { vi: "Hạ cấp Trung bình", en: "Beat Medium" },
    how: { vi: "Thắng máy ở cấp Trung bình", en: "Win against the Medium level" },
    earned: (_, game) => won(game) && game.difficulty === "medium",
  },
  {
    id: "beat-hard",
    group: "opponent",
    icon: "Swords",
    title: { vi: "Khắc tinh cấp Khó", en: "Hard Slayer" },
    how: { vi: "Thắng máy ở cấp Khó, không đi lại nước nào", en: "Win against Hard without taking a move back" },
    earned: (_, game) => clean(game) && game.difficulty === "hard",
  },
  {
    id: "beat-expert",
    group: "opponent",
    icon: "Flame",
    title: { vi: "Đánh bại Chuyên gia", en: "Expert Slayer" },
    how: { vi: "Thắng máy ở cấp Chuyên gia, không đi lại nước nào", en: "Win against Expert without taking a move back" },
    earned: (_, game) => clean(game) && game.difficulty === "expert",
  },
];

const LATER: readonly MatchBadge[] = [
  // Winning runs.
  {
    id: "streak-3",
    group: "streak",
    icon: "TrendingUp",
    title: { vi: "Ba trận liên tiếp", en: "Three in a Row" },
    how: { vi: "Thắng 3 trận liên tiếp", en: "Win 3 games in a row" },
    earned: (profile) => profile.streak >= 3,
  },
  {
    id: "streak-5",
    group: "streak",
    icon: "Flame",
    title: { vi: "Năm trận bất bại", en: "Five in a Row" },
    how: { vi: "Thắng 5 trận liên tiếp", en: "Win 5 games in a row" },
    earned: (profile) => profile.streak >= 5,
  },
  {
    id: "streak-10",
    group: "streak",
    icon: "Infinity",
    title: { vi: "Không thể cản phá", en: "Unstoppable" },
    how: { vi: "Thắng 10 trận liên tiếp", en: "Win 10 games in a row" },
    earned: (profile) => profile.streak >= 10,
  },

  // For trying, not only for winning.
  {
    id: "games-10",
    group: "spirit",
    icon: "Footprints",
    title: { vi: "Chăm chỉ", en: "Hard Worker" },
    how: { vi: "Chơi đủ 10 ván với máy, thắng hay thua đều tính", en: "Finish 10 games against the computer, win or lose" },
    earned: (profile) => profile.games >= 10,
  },
  {
    id: "games-50",
    group: "spirit",
    icon: "Mountain",
    title: { vi: "Bền bỉ", en: "Tireless" },
    how: { vi: "Chơi đủ 50 ván với máy", en: "Finish 50 games against the computer" },
    earned: (profile) => profile.games >= 50,
  },
  {
    id: "brave",
    group: "spirit",
    icon: "Sword",
    title: { vi: "Dũng cảm", en: "Brave Heart" },
    how: { vi: "Đấu hết một ván với cấp Chuyên gia", en: "Play a full game against Expert" },
    earned: (_, game) => game.difficulty === "expert" && game.reason !== "resignation",
  },
  {
    id: "hold-the-line",
    group: "spirit",
    icon: "Scale",
    title: { vi: "Bất phân thắng bại", en: "Hold the Line" },
    how: { vi: "Hoà với cấp Khó hoặc Chuyên gia", en: "Draw against Hard or Expert" },
    earned: (_, game) => game.outcome === "draw" && atLeast(game, "hard"),
  },
  {
    id: "never-give-up",
    group: "spirit",
    icon: "RefreshCw",
    title: { vi: "Không bỏ cuộc", en: "Never Give Up" },
    how: { vi: "Thắng một ván ngay sau khi thua", en: "Win a game right after losing one" },
    earned: (_, game, before) => won(game) && before.lastOutcome === "loss",
  },
];

/** The whole catalogue in the order it is shown. */
export function matchBadges(own: { speed: readonly MatchBadge[]; style: readonly MatchBadge[] }): readonly MatchBadge[] {
  return [...WINS, ...own.speed, ...own.style, ...LATER];
}

/** Badges earned in the school, awarded by completeLesson. */
export const SCHOOL_BADGES: readonly Badge[] = [
  {
    id: "school-first",
    group: "school",
    icon: "BookOpen",
    title: { vi: "Bài học đầu tiên", en: "First Lesson" },
    how: { vi: "Hoàn thành một bài học", en: "Complete one lesson" },
  },
  {
    id: "school-half",
    group: "school",
    icon: "GraduationCap",
    title: { vi: "Học trò chăm ngoan", en: "Good Student" },
    how: { vi: "Hoàn thành một nửa số bài học", en: "Complete half of the lessons" },
  },
  {
    id: "school-all",
    group: "school",
    icon: "ScrollText",
    title: { vi: "Tốt nghiệp trường cờ", en: `${SCHOOL_TITLE_EN} Graduate` },
    how: { vi: "Hoàn thành tất cả bài học", en: "Complete every lesson" },
  },
  {
    id: "school-stars",
    group: "school",
    icon: "Stars",
    title: { vi: "Toàn sao vàng", en: "All Gold Stars" },
    how: { vi: "Đạt 3 sao ở tất cả bài học", en: "Earn 3 stars in every lesson" },
  },
];

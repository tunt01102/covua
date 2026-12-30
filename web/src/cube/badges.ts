/**
 * What a learner of the cube can earn: badges for lessons, for solving each
 * size, for speed, for keeping at it, and for certificates.
 *
 * The first three exports are what the shared record-keeping asks of every game
 * (core/progress.ts); the cube has no matches, so it has no match badges.
 */
import type { Badge, MatchBadge, Profile, Words } from "../core/progress";
import { EXAMS } from "./exams";
import { lessonsOf, LEVELS } from "./lessons";
import { SIZES } from "./model";
import { sizeRecord, type CubeRecord } from "./store";

export const MATCH_BADGES: readonly MatchBadge[] = [];
export const TOP_RANK: Words = { vi: "Vua tốc độ", en: "Speed King" };

/** Given by core/progress.recordLesson, by these ids. */
export const SCHOOL_BADGES: readonly Badge[] = [
  { id: "school-first", group: "school", icon: "BookOpen", title: { vi: "Bài học đầu tiên", en: "First Lesson" }, how: { vi: "Hoàn thành một bài học", en: "Complete one lesson" } },
  { id: "school-half", group: "school", icon: "GraduationCap", title: { vi: "Học trò chăm ngoan", en: "Good Student" }, how: { vi: "Hoàn thành một nửa số bài học", en: "Complete half of the lessons" } },
  { id: "school-all", group: "school", icon: "ScrollText", title: { vi: "Tốt nghiệp Trường Rubik", en: "Cube School Graduate" }, how: { vi: "Hoàn thành tất cả bài học", en: "Complete every lesson" } },
  { id: "school-stars", group: "school", icon: "Stars", title: { vi: "Toàn sao vàng", en: "All Gold Stars" }, how: { vi: "Đạt 3 sao ở tất cả bài học", en: "Earn 3 stars in every lesson" } },
];

export interface CubeBadge extends Badge {
  earned: (profile: Profile, record: CubeRecord) => boolean;
}

const LEVEL_ICON: Record<string, string> = { meet: "Sprout", two: "Leaf", three: "Shield", four: "Castle", advanced: "Rocket", five: "Mountain", megaminx: "Gem", expert: "Crown" };
const levelBadges: CubeBadge[] = LEVELS.map((level) => ({
  id: `level-${level.id}`,
  group: "school",
  icon: LEVEL_ICON[level.id],
  title: { vi: `Xong phần ${level.title.vi}`, en: `Finished: ${level.title.en}` },
  how: { vi: `Hoàn thành mọi bài học của phần ${level.title.vi}`, en: `Complete every lesson of ${level.title.en}` },
  earned: (profile) => lessonsOf(level.id).every((lesson) => (profile.lessons[lesson.id] ?? 0) > 0),
}));

const solved = (size: number, icon: string, vi: string, en: string): CubeBadge => ({
  id: `solve-${size}`,
  group: "style",
  icon,
  title: { vi, en },
  how: { vi: `Giải xong một khối ${size}x${size} trong phòng luyện tập`, en: `Solve a ${size}x${size} cube in the practice room` },
  earned: (_, record) => sizeRecord(record, size).solves >= 1,
});

const clean = (size: number, icon: string, vi: string, en: string): CubeBadge => ({
  id: `clean-${size}`,
  group: "style",
  icon,
  title: { vi, en },
  how: { vi: `Giải khối ${size}x${size} mà không dùng gợi ý`, en: `Solve a ${size}x${size} cube without a hint` },
  earned: (_, record) => sizeRecord(record, size).clean >= 1,
});

const under = (size: number, seconds: number, icon: string, vi: string, en: string): CubeBadge => ({
  id: `fast-${size}-${seconds}`,
  group: "speed",
  icon,
  title: { vi, en },
  how: {
    vi: `Giải khối ${size}x${size} không gợi ý trong vòng ${seconds >= 120 ? `${seconds / 60} phút` : `${seconds} giây`}`,
    en: `Solve a ${size}x${size} cube without hints within ${seconds >= 120 ? `${seconds / 60} minutes` : `${seconds} seconds`}`,
  },
  earned: (_, record) => (sizeRecord(record, size).best ?? Infinity) <= seconds * 1000,
});

const total = (record: CubeRecord): number => SIZES.reduce((sum, size) => sum + sizeRecord(record, size).solves, 0);
const many = (count: number, icon: string, vi: string, en: string): CubeBadge => ({
  id: `solves-${count}`,
  group: "spirit",
  icon,
  title: { vi, en },
  how: { vi: `Giải xong ${count} khối, cỡ nào cũng được`, en: `Solve ${count} cubes of any size` },
  earned: (_, record) => total(record) >= count,
});

const certificates: CubeBadge[] = EXAMS.map((exam, index) => ({
  id: `cert-${exam.id}`,
  group: "tournament",
  icon: "ScrollText",
  trophy: { tier: index, kind: "ribbon" },
  title: exam.title,
  how: { vi: `Thi đỗ ${exam.title.vi}`, en: `Pass the ${exam.title.en}` },
  earned: (_, record) => Boolean(record.certificates[exam.id]),
}));

export const CUBE_BADGES: readonly CubeBadge[] = [
  ...levelBadges,
  solved(2, "Sparkles", "Khối 2x2 đầu tiên", "First 2x2"),
  solved(3, "Star", "Khối 3x3 đầu tiên", "First 3x3"),
  solved(4, "Gem", "Khối 4x4 đầu tiên", "First 4x4"),
  clean(2, "BadgeCheck", "Tự giải 2x2", "2x2 On My Own"),
  clean(3, "ShieldCheck", "Tự giải 3x3", "3x3 On My Own"),
  clean(4, "Crown", "Tự giải 4x4", "4x4 On My Own"),
  clean(5, "Mountain", "Tự giải 5x5", "5x5 On My Own"),
  clean(6, "Gem", "Tự giải 6x6", "6x6 On My Own"),
  clean(7, "Crown", "Tự giải 7x7", "7x7 On My Own"),
  under(2, 60, "Wind", "2x2 trong một phút", "2x2 in a Minute"),
  under(2, 30, "Zap", "2x2 chớp nhoáng", "2x2 in a Flash"),
  under(3, 300, "Timer", "3x3 trong năm phút", "3x3 in Five Minutes"),
  under(3, 120, "Wind", "3x3 trong hai phút", "3x3 in Two Minutes"),
  under(3, 60, "Zap", "3x3 trong một phút", "3x3 in a Minute"),
  under(4, 600, "Mountain", "4x4 trong mười phút", "4x4 in Ten Minutes"),
  many(10, "Footprints", "Mười khối", "Ten Cubes"),
  many(50, "Flame", "Năm mươi khối", "Fifty Cubes"),
  many(100, "Infinity", "Một trăm khối", "A Hundred Cubes"),
  {
    id: "all-sizes",
    group: "spirit",
    icon: "Trophy",
    title: { vi: "Đủ cả ba cỡ", en: "All Three Sizes" },
    how: { vi: "Tự giải cả khối 2x2, 3x3 và 4x4 không cần gợi ý", en: "Solve the 2x2, the 3x3 and the 4x4 without hints" },
    earned: (_, record) => [2, 3, 4].every((size) => sizeRecord(record, size).clean >= 1),
  },
  ...certificates,
  {
    id: "cert-gold",
    group: "tournament",
    icon: "Medal",
    trophy: { tier: 3, kind: "medal" },
    title: { vi: "Chứng chỉ vàng", en: "A Gold Certificate" },
    how: { vi: "Đạt hạng vàng ở một kỳ thi", en: "Earn gold in an examination" },
    earned: (_, record) => Object.values(record.certificates).some((certificate) => certificate.grade === "gold"),
  },
  {
    id: "cert-all",
    group: "tournament",
    icon: "Trophy",
    trophy: { tier: 5, kind: "cup" },
    title: { vi: "Đủ mọi chứng chỉ", en: "Every Certificate" },
    how: { vi: "Thi đỗ mọi kỳ thi của Trường Rubik", en: "Pass every examination of the Cube School" },
    earned: (_, record) => EXAMS.every((exam) => record.certificates[exam.id]),
  },
];

/** Every badge of the cube school, in the order the trophy room shows them. */
export const ALL_CUBE_BADGES: readonly Badge[] = [...SCHOOL_BADGES, ...CUBE_BADGES];

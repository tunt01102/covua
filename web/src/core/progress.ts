/**
 * Player progress: ranking points, titles and badges.
 *
 * Pure TypeScript - no DOM, no storage. A finished game against the computer
 * (or a finished lesson) goes in as a plain summary; the updated profile and
 * the list of newly earned rewards come out. Storage lives in profileStore.ts.
 *
 * RULES
 * -----
 * - Only games against the computer count. The shell is responsible for never
 *   summarising a hotseat, LAN, showcase or staged review game.
 * - A game is rewarded once: summaries carry an id and a repeat is a no-op.
 * - Rewards never go down. Losing still earns a little, so a child who keeps
 *   trying keeps moving; rank is derived from points, never stored.
 * - Taking moves back is allowed, but a win with take-backs earns half the
 *   points and cannot earn the "beat Hard / Expert" or the no-take-back badge.
 * - "Fast" is measured in the player's own moves and thinking time. Capture
 *   cutscenes and the computer's thinking do not count against the player.
 */

import { MATCH_BADGES, SCHOOL_BADGES, TOP_RANK } from "@game/badges";
import type { Difficulty, EndReason, Faction, TierId } from "./types";
import type { TournamentSummary } from "./tournament";

export const PROFILE_VERSION = 1;

/** Text in both interface languages. */
export interface Words {
  vi: string;
  en: string;
}

export type Outcome = "win" | "draw" | "loss";

/** Everything the reward rules need to know about one finished game. */
export interface MatchSummary {
  /** Unique per game, so a game can never be rewarded twice. */
  id: string;
  difficulty: Difficulty;
  outcome: Outcome;
  reason: EndReason;
  playerColor: Faction;
  /** Moves the player made. */
  playerMoves: number;
  /** Seconds the player spent thinking on their own turns. */
  thinkSeconds: number;
  /** How many times the player took a move back. */
  undoCount: number;
  /** The player's piece that delivered checkmate, if the game ended that way. */
  matePiece: string | null;
  /** Pawns the player promoted. */
  promotions: number;
  /** The player castled at some point. */
  castled: boolean;
  /** The player's pieces that were captured. */
  piecesLost: string[];
  /** Anything else this game's own badges look at (@game/badges). */
  facts?: Record<string, number | string | boolean>;
}

export interface Profile {
  version: number;
  id: string;
  name: string;
  points: number;
  games: number;
  wins: number;
  draws: number;
  losses: number;
  winsBy: Record<Difficulty, number>;
  /** Consecutive wins right now, and the best run ever. */
  streak: number;
  bestStreak: number;
  /** Badge id -> ISO date earned. */
  badges: Record<string, string>;
  /** Lesson id -> best stars (1..3). */
  lessons: Record<string, number>;
  /** Ids of the most recent rewarded games (duplicate guard). */
  recentGames: string[];
  /** How the previous rewarded game ended. */
  lastOutcome: Outcome | null;
  /** Tournaments won, per tier. Winning one opens the tier above. */
  trophies: Record<TierId, number>;
  /** Tournaments finished in the first three, per tier (champions included). */
  podiums: Record<TierId, number>;
  /** Tournaments played to the end. */
  events: number;
  /** Ids of rewarded tournaments (duplicate guard). */
  recentEvents: string[];
}

const NO_TROPHIES: Record<TierId, number> = { class: 0, school: 0, city: 0, national: 0, asia: 0, world: 0 };

export function createProfile(id: string, name: string): Profile {
  return {
    version: PROFILE_VERSION,
    id,
    name,
    points: 0,
    games: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    winsBy: { beginner: 0, easy: 0, medium: 0, hard: 0, expert: 0 },
    streak: 0,
    bestStreak: 0,
    badges: {},
    lessons: {},
    recentGames: [],
    lastOutcome: null,
    trophies: { ...NO_TROPHIES },
    podiums: { ...NO_TROPHIES },
    events: 0,
    recentEvents: [],
  };
}

// ------------------------------------------------------------------- points

/** Points for a clean win at each level. */
export const WIN_POINTS: Record<Difficulty, number> = {
  beginner: 10,
  easy: 20,
  medium: 40,
  hard: 70,
  expert: 120,
};

/** Showing up and finishing a game is worth something even when it is lost. */
export const LOSS_POINTS = 2;

/** Points per star earned in a lesson (first time each star is earned). */
export const LESSON_STAR_POINTS = 3;

export function pointsFor(summary: MatchSummary): number {
  const full = WIN_POINTS[summary.difficulty];
  if (summary.outcome === "loss") return LOSS_POINTS;
  if (summary.outcome === "draw") return Math.round(full * 0.3);
  return summary.undoCount > 0 ? Math.round(full / 2) : full;
}

// -------------------------------------------------------------------- ranks

export interface Rank {
  id: string;
  /** Points needed to hold this title. */
  points: number;
  title: Words;
}

/** Titles, lowest first. */
export const RANKS: readonly Rank[] = [
  { id: "recruit", points: 0, title: { vi: "Tân binh", en: "Recruit" } },
  { id: "squire", points: 30, title: { vi: "Lính tập sự", en: "Squire" } },
  { id: "soldier", points: 80, title: { vi: "Chiến binh", en: "Soldier" } },
  { id: "knight", points: 160, title: { vi: "Kỵ sĩ", en: "Knight" } },
  { id: "captain", points: 300, title: { vi: "Đội trưởng", en: "Captain" } },
  { id: "general", points: 500, title: { vi: "Tướng quân", en: "General" } },
  { id: "marshal", points: 800, title: { vi: "Nguyên soái", en: "Marshal" } },
  { id: "master", points: 1200, title: { vi: "Kiện tướng", en: "Master" } },
  { id: "grandmaster", points: 1800, title: { vi: "Đại kiện tướng", en: "Grandmaster" } },
  { id: "king", points: 2600, title: TOP_RANK },
];

export function rankFor(points: number): Rank {
  let rank = RANKS[0];
  for (const candidate of RANKS) if (points >= candidate.points) rank = candidate;
  return rank;
}

/** The next title up and how far along the player is, or null at the top. */
export function nextRank(points: number): { rank: Rank; progress: number; missing: number } | null {
  const current = rankFor(points);
  const next = RANKS[RANKS.indexOf(current) + 1];
  if (!next) return null;
  const span = next.points - current.points;
  return { rank: next, progress: (points - current.points) / span, missing: next.points - points };
}

// ------------------------------------------------------------------- badges

export type BadgeGroup = "wins" | "opponent" | "speed" | "style" | "streak" | "spirit" | "school" | "tournament";

export interface Badge {
  id: string;
  group: BadgeGroup;
  /** lucide icon name, resolved by the UI. */
  icon: string;
  title: Words;
  /** How it is earned, in words a child can act on. */
  how: Words;
  /** Tournament awards are drawn as a trophy or medal that grows grander with the tier (0-5). */
  trophy?: { tier: number; kind: "cup" | "medal" | "ribbon" };
}

export interface MatchBadge extends Badge {
  /** `profile` already includes this game; `before` is the profile going into it. */
  earned: (profile: Profile, game: MatchSummary, before: Profile) => boolean;
}

export { MATCH_BADGES, SCHOOL_BADGES };

// -------------------------------------------------------------- tournaments

interface TierAward {
  id: TierId;
  cup: Words;
  medal: Words;
  event: Words;
  /** Ranking points for the champion. */
  prize: number;
}

/** One cup and one medal per competition, lowest first. Prizes mirror core/tournament.ts. */
const TIER_AWARDS: readonly TierAward[] = [
  { id: "class", prize: 60, event: { vi: "giải lớp", en: "the class tournament" }, cup: { vi: "Cúp Vô địch lớp", en: "Class Champion's Cup" }, medal: { vi: "Huy chương giải lớp", en: "Class Medal" } },
  { id: "school", prize: 120, event: { vi: "giải trường", en: "the school tournament" }, cup: { vi: "Cúp Vô địch trường", en: "School Champion's Cup" }, medal: { vi: "Huy chương giải trường", en: "School Medal" } },
  { id: "city", prize: 220, event: { vi: "giải thành phố", en: "the city championship" }, cup: { vi: "Cúp Vô địch thành phố", en: "City Champion's Cup" }, medal: { vi: "Huy chương giải thành phố", en: "City Medal" } },
  { id: "national", prize: 400, event: { vi: "giải quốc gia", en: "the national championship" }, cup: { vi: "Cúp Vô địch quốc gia", en: "National Champion's Cup" }, medal: { vi: "Huy chương giải quốc gia", en: "National Medal" } },
  { id: "asia", prize: 700, event: { vi: "giải châu Á", en: "the Asian championship" }, cup: { vi: "Cúp Vô địch châu Á", en: "Asian Champion's Cup" }, medal: { vi: "Huy chương giải châu Á", en: "Asian Medal" } },
  { id: "world", prize: 1200, event: { vi: "giải thế giới", en: "the world championship" }, cup: { vi: "Vương miện Vô địch thế giới", en: "World Champion's Crown" }, medal: { vi: "Huy chương giải thế giới", en: "World Medal" } },
];

export const TIER_PRIZE: Record<TierId, number> = Object.fromEntries(TIER_AWARDS.map((award) => [award.id, award.prize])) as Record<TierId, number>;

/** Share of the champion's prize for each place on the podium. */
export const PODIUM_SHARE: Record<number, number> = { 1: 1, 2: 0.5, 3: 0.3 };
/** Points for playing an event to the end without reaching the podium. */
export const EVENT_POINTS = 10;

export const TOURNAMENT_BADGES: readonly Badge[] = [
  ...TIER_AWARDS.map((award, tier): Badge => ({
    id: `medal-${award.id}`,
    group: "tournament",
    icon: "Medal",
    title: award.medal,
    how: { vi: `Về trong ba hạng đầu ở ${award.event.vi}`, en: `Finish in the top three of ${award.event.en}` },
    trophy: { tier, kind: "medal" },
  })),
  ...TIER_AWARDS.map((award, tier): Badge => ({
    id: `cup-${award.id}`,
    group: "tournament",
    icon: tier === 5 ? "Crown" : "Trophy",
    title: award.cup,
    how: { vi: `Vô địch ${award.event.vi}`, en: `Win ${award.event.en}` },
    trophy: { tier, kind: "cup" },
  })),
  {
    id: "tour-first",
    group: "tournament",
    icon: "Flag",
    title: { vi: "Kỳ thủ thi đấu", en: "Tournament Player" },
    how: { vi: "Đấu hết một giải, không bỏ cuộc", en: "Play one tournament to the end" },
    trophy: { tier: 0, kind: "ribbon" },
  },
  {
    id: "tour-fairplay",
    group: "tournament",
    icon: "Handshake",
    title: { vi: "Fair-play", en: "Fair Play" },
    how: { vi: "Đấu hết một giải mà không phạm lỗi nào", en: "Play a whole tournament without a single rule breach" },
    trophy: { tier: 1, kind: "ribbon" },
  },
  {
    id: "tour-unbeaten",
    group: "tournament",
    icon: "ShieldCheck",
    title: { vi: "Nhà vô địch bất bại", en: "Unbeaten Champion" },
    how: { vi: "Vô địch một giải mà không thua ván nào", en: "Win a tournament without losing a game" },
    trophy: { tier: 3, kind: "ribbon" },
  },
  {
    id: "tour-sweep",
    group: "tournament",
    icon: "Stars",
    title: { vi: "Toàn thắng", en: "Clean Sweep" },
    how: { vi: "Thắng tất cả các ván của một giải", en: "Win every game of a tournament" },
    trophy: { tier: 4, kind: "ribbon" },
  },
];

export const ALL_BADGES: readonly Badge[] = [...MATCH_BADGES, ...SCHOOL_BADGES, ...TOURNAMENT_BADGES];

const TIER_ORDER: readonly TierId[] = TIER_AWARDS.map((award) => award.id);

/** The highest competition this player has won, or null. */
export function highestTrophy(profile: Profile): TierId | null {
  let best: TierId | null = null;
  for (const tier of TIER_ORDER) if ((profile.trophies[tier] ?? 0) > 0) best = tier;
  return best;
}

/**
 * Applies a finished tournament: prize points, trophies and badges. Idempotent
 * per tournament id. An abandoned event earns nothing and opens nothing.
 */
export function recordTournament(profile: Profile, event: TournamentSummary, today = new Date().toISOString()): Reward {
  if (profile.recentEvents.includes(event.id)) return { profile, points: 0, badges: [], promotedTo: null, counted: false };
  const recentEvents = [...profile.recentEvents, event.id].slice(-RECENT_GAMES_KEPT);
  if (event.abandoned) return { profile: { ...profile, recentEvents }, points: 0, badges: [], promotedTo: null, counted: true };
  const before = rankFor(profile.points);
  const champion = event.place === 1;
  const podium = event.place <= 3;
  const points = podium ? Math.round(TIER_PRIZE[event.tier] * PODIUM_SHARE[event.place]) : EVENT_POINTS;
  const next: Profile = {
    ...profile,
    points: profile.points + points,
    events: profile.events + 1,
    trophies: champion ? { ...profile.trophies, [event.tier]: profile.trophies[event.tier] + 1 } : profile.trophies,
    podiums: podium ? { ...profile.podiums, [event.tier]: profile.podiums[event.tier] + 1 } : profile.podiums,
    badges: { ...profile.badges },
    recentEvents,
  };
  const due: Record<string, boolean> = {
    [`medal-${event.tier}`]: podium,
    [`cup-${event.tier}`]: champion,
    "tour-first": true,
    "tour-fairplay": event.violations === 0,
    "tour-unbeaten": champion && event.losses === 0,
    "tour-sweep": event.losses === 0 && event.draws === 0 && event.wins > 0,
  };
  const badges: Badge[] = [];
  for (const badge of TOURNAMENT_BADGES) {
    if (next.badges[badge.id] || !due[badge.id]) continue;
    next.badges[badge.id] = today;
    badges.push(badge);
  }
  const after = rankFor(next.points);
  return { profile: next, points, badges, promotedTo: after.id !== before.id ? after : null, counted: true };
}

// ------------------------------------------------------------------ rewards

export interface Reward {
  profile: Profile;
  /** Points added by this game or lesson. */
  points: number;
  /** Badges earned just now, in catalogue order. */
  badges: Badge[];
  /** Set when the title changed. */
  promotedTo: Rank | null;
  /** False when the summary had already been rewarded. */
  counted: boolean;
}

const RECENT_GAMES_KEPT = 30;

/**
 * A game given up almost before it began is not a game: starting and resigning
 * (or letting the clock run out) over and over must not earn points or count
 * towards the games-played badges.
 */
export const MIN_MOVES_TO_COUNT_A_FORFEIT = 10;

export function isThrowaway(game: MatchSummary): boolean {
  const forfeited = game.reason === "resignation" || game.reason === "timeout";
  return game.outcome === "loss" && forfeited && game.playerMoves < MIN_MOVES_TO_COUNT_A_FORFEIT;
}

/** Applies one finished game against the computer. Idempotent per game id. */
export function recordMatch(profile: Profile, game: MatchSummary, today = new Date().toISOString()): Reward {
  if (profile.recentGames.includes(game.id) || isThrowaway(game)) {
    return { profile, points: 0, badges: [], promotedTo: null, counted: false };
  }
  const before = rankFor(profile.points);
  const points = pointsFor(game);
  const streak = game.outcome === "win" ? profile.streak + 1 : 0;
  const next: Profile = {
    ...profile,
    points: profile.points + points,
    games: profile.games + 1,
    wins: profile.wins + (game.outcome === "win" ? 1 : 0),
    draws: profile.draws + (game.outcome === "draw" ? 1 : 0),
    losses: profile.losses + (game.outcome === "loss" ? 1 : 0),
    winsBy:
      game.outcome === "win"
        ? { ...profile.winsBy, [game.difficulty]: profile.winsBy[game.difficulty] + 1 }
        : profile.winsBy,
    streak,
    bestStreak: Math.max(profile.bestStreak, streak),
    badges: { ...profile.badges },
    recentGames: [...profile.recentGames, game.id].slice(-RECENT_GAMES_KEPT),
    lastOutcome: game.outcome,
  };
  const badges: Badge[] = [];
  for (const badge of MATCH_BADGES) {
    if (next.badges[badge.id] || !badge.earned(next, game, profile)) continue;
    next.badges[badge.id] = today;
    badges.push(badge);
  }
  const after = rankFor(next.points);
  return { profile: next, points, badges, promotedTo: after.id !== before.id ? after : null, counted: true };
}

/** Stars for a lesson: 3 with no slips, 2 with a hint or one mistake, else 1. */
export function starsFor(mistakes: number, hints: number): number {
  const slips = mistakes + hints;
  return slips === 0 ? 3 : slips <= 2 ? 2 : 1;
}

/**
 * Applies a finished lesson. Only an improvement on the best stars earns
 * points, so replaying a lesson is free practice, not a points farm.
 */
export function recordLesson(
  profile: Profile,
  lessonId: string,
  stars: number,
  allLessonIds: readonly string[],
  today = new Date().toISOString(),
): Reward {
  const best = profile.lessons[lessonId] ?? 0;
  const earnedStars = Math.max(1, Math.min(3, Math.round(stars)));
  const gained = Math.max(0, earnedStars - best);
  const before = rankFor(profile.points);
  const next: Profile = {
    ...profile,
    points: profile.points + gained * LESSON_STAR_POINTS,
    lessons: { ...profile.lessons, [lessonId]: Math.max(best, earnedStars) },
    badges: { ...profile.badges },
  };
  const done = allLessonIds.filter((id) => (next.lessons[id] ?? 0) > 0).length;
  const perfect = allLessonIds.filter((id) => next.lessons[id] === 3).length;
  const total = allLessonIds.length;
  const due: Record<string, boolean> = {
    "school-first": done >= 1,
    "school-half": total > 0 && done >= Math.ceil(total / 2),
    "school-all": total > 0 && done >= total,
    "school-stars": total > 0 && perfect >= total,
  };
  const badges: Badge[] = [];
  for (const badge of SCHOOL_BADGES) {
    if (next.badges[badge.id] || !due[badge.id]) continue;
    next.badges[badge.id] = today;
    badges.push(badge);
  }
  const after = rankFor(next.points);
  return {
    profile: next,
    points: gained * LESSON_STAR_POINTS,
    badges,
    promotedTo: after.id !== before.id ? after : null,
    counted: true,
  };
}

/** Repairs a profile read from storage; anything unreadable becomes a fresh one. */
export function reviveProfile(raw: unknown, fallbackId: string, fallbackName: string): Profile {
  const fresh = createProfile(fallbackId, fallbackName);
  if (!raw || typeof raw !== "object") return fresh;
  const data = raw as Partial<Profile>;
  const number = (value: unknown, otherwise: number): number =>
    typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : otherwise;
  const tally = (value: unknown): Record<TierId, number> => {
    const out = { ...NO_TROPHIES };
    const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
    for (const key of Object.keys(out) as TierId[]) out[key] = number(source[key], 0);
    return out;
  };
  const winsBy = { ...fresh.winsBy };
  for (const key of Object.keys(winsBy) as Difficulty[]) winsBy[key] = number(data.winsBy?.[key], 0);
  return {
    version: PROFILE_VERSION,
    id: typeof data.id === "string" && data.id ? data.id : fallbackId,
    name: typeof data.name === "string" && data.name.trim() ? data.name.trim().slice(0, 20) : fallbackName,
    points: number(data.points, 0),
    games: number(data.games, 0),
    wins: number(data.wins, 0),
    draws: number(data.draws, 0),
    losses: number(data.losses, 0),
    winsBy,
    streak: number(data.streak, 0),
    bestStreak: number(data.bestStreak, 0),
    badges: data.badges && typeof data.badges === "object" ? { ...data.badges } : {},
    lessons: data.lessons && typeof data.lessons === "object" ? { ...data.lessons } : {},
    recentGames: Array.isArray(data.recentGames) ? data.recentGames.filter((id) => typeof id === "string") : [],
    lastOutcome: data.lastOutcome === "win" || data.lastOutcome === "draw" || data.lastOutcome === "loss" ? data.lastOutcome : null,
    trophies: tally(data.trophies),
    podiums: tally(data.podiums),
    events: number(data.events, 0),
    recentEvents: Array.isArray(data.recentEvents) ? data.recentEvents.filter((id) => typeof id === "string") : [],
  };
}
